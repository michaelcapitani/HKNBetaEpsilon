"use server";

import { revalidatePath } from "next/cache";
import {
  createServerSupabaseClient,
  getCurrentProfile,
} from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { isHknMember } from "@/lib/auth/policy";
import {
  parseDollarsToCents,
  PAYMENT_METHOD_LABELS,
  REIMBURSEMENT_RECEIPTS_BUCKET,
  type PaymentMethod,
} from "@/lib/finance/types";

export interface ReimbursementActionResult {
  ok: boolean;
  message: string;
}

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_RECEIPT_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function submitReimbursementAction(
  _prevState: ReimbursementActionResult | null,
  formData: FormData
): Promise<ReimbursementActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !isHknMember(profile)) {
    return {
      ok: false,
      message: "IEEE-HKN member sign-in is required to submit reimbursements.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Database connection is not configured." };
  }

  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const amountRaw = String(formData.get("amount") ?? "").trim();
  const vendor = String(formData.get("vendor") ?? "").trim();
  const purchaseDateRaw = String(formData.get("purchase_date") ?? "").trim();
  const paymentMethodRaw = String(formData.get("payment_method") ?? "").trim();
  const paymentHandle = String(formData.get("payment_handle") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const eventIdRaw = String(formData.get("event_id") ?? "").trim();
  const semesterIdRaw = String(formData.get("semester_id") ?? "").trim();

  if (!title || title.length > 160) {
    return {
      ok: false,
      message: "Please provide a short title (1–160 characters).",
    };
  }
  if (!category || category.length > 80) {
    return { ok: false, message: "Please select a category." };
  }

  const amountCents = parseDollarsToCents(amountRaw);
  if (amountCents === null || amountCents <= 0) {
    return {
      ok: false,
      message: "Please enter a valid reimbursement amount greater than $0.00.",
    };
  }

  if (
    !(paymentMethodRaw in PAYMENT_METHOD_LABELS)
  ) {
    return { ok: false, message: "Please select a valid payment method." };
  }
  const paymentMethod = paymentMethodRaw as PaymentMethod;

  const purchaseDate = ISO_DATE_RE.test(purchaseDateRaw)
    ? purchaseDateRaw
    : new Date().toISOString().slice(0, 10);

  const eventId = eventIdRaw && UUID_RE.test(eventIdRaw) ? eventIdRaw : null;
  let semesterId =
    semesterIdRaw && UUID_RE.test(semesterIdRaw) ? semesterIdRaw : null;
  let expectedAmountCents: number | null = null;

  if (eventId) {
    const { data: evt } = await supabase
      .from("events")
      .select("semester_id, expected_cost_cents")
      .eq("id", eventId)
      .maybeSingle<{
        semester_id: string | null;
        expected_cost_cents: number | null;
      }>();
    if (evt) {
      if (evt.semester_id) semesterId = evt.semester_id;
      if (typeof evt.expected_cost_cents === "number" && evt.expected_cost_cents > 0) {
        expectedAmountCents = evt.expected_cost_cents;
      }
    }
  }

  // Optional receipt upload
  let receiptPath: string | null = null;
  const receiptEntry = formData.get("receipt");
  if (receiptEntry instanceof File && receiptEntry.size > 0) {
    if (receiptEntry.size > MAX_RECEIPT_BYTES) {
      return {
        ok: false,
        message: "Receipt file exceeds the 5 MB limit.",
      };
    }
    const ext = ALLOWED_RECEIPT_MIME[receiptEntry.type];
    if (!ext) {
      return {
        ok: false,
        message: "Receipt must be a PNG, JPEG, WebP image, or PDF.",
      };
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { ok: false, message: "Session expired. Please sign in again." };
    }

    const storagePath = `receipts/${user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const bytes = new Uint8Array(await receiptEntry.arrayBuffer());

    const { error: uploadErr } = await supabase.storage
      .from(REIMBURSEMENT_RECEIPTS_BUCKET)
      .upload(storagePath, bytes, {
        contentType: receiptEntry.type,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadErr) {
      return {
        ok: false,
        message: `Receipt upload failed: ${uploadErr.message}`,
      };
    }
    receiptPath = storagePath;
  }

  const { error: insertErr } = await supabase
    .from("reimbursement_requests")
    .insert({
      semester_id: semesterId,
      event_id: eventId,
      requester_id: profile.id,
      title,
      category,
      amount_cents: amountCents,
      expected_amount_cents: expectedAmountCents,
      vendor: vendor.slice(0, 120) || null,
      purchase_date: purchaseDate,
      payment_method: paymentMethod,
      payment_handle: paymentHandle.slice(0, 160) || null,
      notes: notes.slice(0, 1000) || null,
      receipt_path: receiptPath,
      status: "submitted",
      emailed_at: null,
    });

  if (insertErr) {
    return {
      ok: false,
      message: `Could not submit reimbursement: ${insertErr.message}`,
    };
  }

  revalidatePath("/reimbursements");
  revalidatePath("/admin/finance");
  return {
    ok: true,
    message: `Reimbursement "${title}" submitted for Treasurer review.`,
  };
}

export async function withdrawReimbursementAction(
  requestId: string
): Promise<ReimbursementActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !isHknMember(profile)) {
    return {
      ok: false,
      message: "IEEE-HKN member sign-in is required to withdraw reimbursements.",
    };
  }

  if (!requestId || !UUID_RE.test(requestId)) {
    return { ok: false, message: "Invalid reimbursement request ID." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Database connection is not configured." };
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("reimbursement_requests")
    .select("id, requester_id, status, title")
    .eq("id", requestId)
    .maybeSingle<{
      id: string;
      requester_id: string;
      status: string;
      title: string;
    }>();

  if (fetchErr || !existing) {
    return { ok: false, message: "Reimbursement request not found." };
  }

  if (existing.requester_id !== profile.id) {
    return {
      ok: false,
      message: "You can only withdraw your own reimbursement requests.",
    };
  }

  if (existing.status !== "submitted") {
    return {
      ok: false,
      message: "Only submitted requests that have not been reviewed can be withdrawn.",
    };
  }

  const { error: updateErr } = await supabase
    .from("reimbursement_requests")
    .update({
      status: "withdrawn",
      updated_at: new Date().toISOString(),
    })
    .eq("id", requestId)
    .eq("requester_id", profile.id)
    .eq("status", "submitted");

  if (updateErr) {
    return {
      ok: false,
      message: `Could not withdraw reimbursement: ${updateErr.message}`,
    };
  }

  revalidatePath("/reimbursements");
  revalidatePath("/admin/finance");
  return {
    ok: true,
    message: `Withdrew reimbursement request "${existing.title}".`,
  };
}

export async function confirmEventFinancialsAction(input: {
  eventId: string;
  actualRevenue: string;
  actualCost: string;
}): Promise<ReimbursementActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !(profile.is_officer || profile.is_admin || profile.is_advisor)) {
    return {
      ok: false,
      message: "Officer or Admin permission required to confirm event financials.",
    };
  }

  if (!input.eventId || !UUID_RE.test(input.eventId)) {
    return { ok: false, message: "Please select a valid event." };
  }

  const actualRevenueCents = parseDollarsToCents(input.actualRevenue || "0");
  const actualCostCents = parseDollarsToCents(input.actualCost || "0");

  if (actualRevenueCents === null || actualRevenueCents < 0) {
    return {
      ok: false,
      message: "Actual revenue must be $0.00 or greater.",
    };
  }
  if (actualCostCents === null || actualCostCents < 0) {
    return {
      ok: false,
      message: "Actual cost must be $0.00 or greater.",
    };
  }

  const client =
    createServiceRoleClient() ?? (await createServerSupabaseClient());
  if (!client) {
    return { ok: false, message: "Database connection is not configured." };
  }

  const { error } = await client
    .from("events")
    .update({
      actual_revenue_cents: actualRevenueCents,
      actual_cost_cents: actualCostCents,
      finance_confirmed_at: new Date().toISOString(),
      finance_confirmed_by: profile.id,
    })
    .eq("id", input.eventId);

  if (error) {
    return {
      ok: false,
      message: `Failed to confirm event financials: ${error.message}`,
    };
  }

  revalidatePath("/reimbursements");
  revalidatePath("/admin/finance");
  return {
    ok: true,
    message: "Event actual revenue and cost confirmed for Treasury.",
  };
}
