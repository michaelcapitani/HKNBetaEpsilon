"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/mailer";
import { getPortalBaseUrl, renderHknEmailLayout } from "@/lib/email/templates";
import { createUserNotification } from "@/lib/notifications/server";
import {
  formatCents,
  parseDollarsToCents,
  REIMBURSEMENT_STATUS_LABELS,
  type FinanceTxStatus,
  type FinanceTxType,
} from "@/lib/finance/types";

export interface FinanceActionResult {
  ok: boolean;
  message: string;
}

async function requireFinanceOfficer() {
  const caller = await getCurrentProfile();
  if (!caller || (!caller.is_admin && !caller.is_officer)) {
    return {
      error: "Officer or Admin permissions required for Treasury & Finance.",
      caller: null,
      supabase: null,
    };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: "Supabase is not configured.", caller: null, supabase: null };
  }
  return { error: null, caller, supabase };
}

function revalidateFinancePaths() {
  revalidatePath("/admin/finance");
  revalidatePath("/reimbursements");
  revalidatePath("/admin/events");
}

export async function reviewReimbursementAction(input: {
  id: string;
  nextStatus: "approved" | "paid" | "rejected";
  reviewerNotes?: string;
}): Promise<FinanceActionResult> {
  const auth = await requireFinanceOfficer();
  if (auth.error || !auth.supabase || !auth.caller) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const { data: existing, error: fetchErr } = await auth.supabase
    .from("reimbursement_requests")
    .select(
      "id, semester_id, event_id, requester_id, title, category, amount_cents, vendor, purchase_date, status"
    )
    .eq("id", input.id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { ok: false, message: "Reimbursement request not found." };
  }

  const now = new Date().toISOString();
  const trimmedNotes = input.reviewerNotes?.trim() || null;

  const updatePayload: Record<string, unknown> = {
    status: input.nextStatus,
    reviewer_id: auth.caller.id,
    reviewed_at: now,
    updated_at: now,
  };
  if (trimmedNotes !== null) {
    updatePayload.reviewer_notes = trimmedNotes;
  }
  if (input.nextStatus === "paid") {
    updatePayload.paid_at = now;
  }

  const { error: updateErr } = await auth.supabase
    .from("reimbursement_requests")
    .update(updatePayload)
    .eq("id", input.id);

  if (updateErr) {
    return {
      ok: false,
      message: `Could not update reimbursement: ${updateErr.message}`,
    };
  }

  if (input.nextStatus === "paid") {
    const { data: linkedTx } = await auth.supabase
      .from("finance_transactions")
      .select("id")
      .eq("reimbursement_id", input.id)
      .neq("status", "void")
      .limit(1)
      .maybeSingle();

    if (!linkedTx) {
      const desc = existing.vendor
        ? `${existing.title} (${existing.vendor})`
        : existing.title;
      const { error: txErr } = await auth.supabase
        .from("finance_transactions")
        .insert({
          semester_id: existing.semester_id,
          event_id: existing.event_id,
          reimbursement_id: existing.id,
          tx_type: "expense",
          status: "confirmed",
          category: existing.category,
          description: desc,
          amount_cents: existing.amount_cents,
          occurred_on: existing.purchase_date,
          source: "reimbursement",
          created_by: auth.caller.id,
          confirmed_by: auth.caller.id,
          confirmed_at: now,
        });

      if (txErr) {
        revalidateFinancePaths();
        return {
          ok: false,
          message: `Marked paid, but failed to log ledger expense: ${txErr.message}`,
        };
      }
    }
  }

  // Best-effort in-app notification + status email to the requester
  if (existing.requester_id) {
    try {
      const statusLabel = REIMBURSEMENT_STATUS_LABELS[input.nextStatus];
      const amountFormatted = formatCents(existing.amount_cents);
      const notifBody = trimmedNotes
        ? `${amountFormatted} · ${statusLabel}. Treasurer note: ${trimmedNotes}`
        : `${amountFormatted} · Status updated to ${statusLabel}.`;

      await createUserNotification({
        userId: existing.requester_id,
        kind: "reimbursement_status",
        title: `Reimbursement ${statusLabel}: ${existing.title}`,
        body: notifBody,
        href: "/reimbursements",
      });

      const reader = createServiceRoleClient() ?? auth.supabase;
      const { data: requester } = await reader
        .from("profiles")
        .select("email, full_name, email_prefs")
        .eq("id", existing.requester_id)
        .maybeSingle<{
          email: string | null;
          full_name: string | null;
          email_prefs: Record<string, boolean> | null;
        }>();

      const wantsEmails = requester?.email_prefs?.reimbursements !== false;
      if (requester?.email && wantsEmails) {
        const portalUrl = `${getPortalBaseUrl()}/reimbursements`;
        const greeting = requester.full_name
          ? `Hi ${requester.full_name},`
          : "Hi,";
        const statusSentence =
          input.nextStatus === "paid"
            ? `Your IEEE-HKN reimbursement request "${existing.title}" for ${amountFormatted} has been marked as Paid.`
            : input.nextStatus === "approved"
              ? `Your IEEE-HKN reimbursement request "${existing.title}" for ${amountFormatted} has been Approved and is queued for payout.`
              : `Your IEEE-HKN reimbursement request "${existing.title}" for ${amountFormatted} was Rejected.`;

        const paragraphs = [greeting, statusSentence];
        if (trimmedNotes) {
          paragraphs.push(`Treasurer note: ${trimmedNotes}`);
        }
        paragraphs.push(
          "You can review the full status and history in the member portal."
        );

        const subject = `IEEE-HKN Reimbursement ${statusLabel}: ${existing.title}`;
        const html = renderHknEmailLayout({
          eyebrow: "IEEE-HKN Beta Epsilon · Chapter Treasury",
          heading: `Reimbursement ${statusLabel}`,
          bodyParagraphs: paragraphs,
          ctaLabel: "View My Reimbursements",
          ctaUrl: portalUrl,
          footerNote:
            "You can manage reimbursement email preferences in your IEEE-HKN profile settings.",
        });

        await sendEmail({
          to: requester.email,
          subject,
          text: `${paragraphs.join("\n\n")}\n\n${portalUrl}`,
          html,
        });
      }
    } catch (notifyErr) {
      console.error(
        "[admin/finance] Failed to notify requester:",
        notifyErr instanceof Error ? notifyErr.message : String(notifyErr)
      );
    }
  }

  revalidateFinancePaths();
  const verb =
    input.nextStatus === "paid"
      ? "Marked as Paid & logged to ledger"
      : input.nextStatus === "approved"
        ? "Approved"
        : "Rejected";
  return { ok: true, message: `${verb}: "${existing.title}".` };
}

export async function createManualTransactionAction(input: {
  semesterId: string | null;
  txType: FinanceTxType;
  status: "projected" | "confirmed";
  category: string;
  description: string;
  amount: string;
  occurredOn: string;
}): Promise<FinanceActionResult> {
  const auth = await requireFinanceOfficer();
  if (auth.error || !auth.supabase || !auth.caller) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const description = input.description.trim();
  const category = input.category.trim();
  if (!description || !category) {
    return { ok: false, message: "Category and description are required." };
  }

  const cents = parseDollarsToCents(input.amount);
  if (cents === null || cents < 0) {
    return { ok: false, message: "Enter a valid non-negative dollar amount." };
  }

  const occurredOn = /^\d{4}-\d{2}-\d{2}$/.test(input.occurredOn.trim())
    ? input.occurredOn.trim()
    : new Date().toISOString().slice(0, 10);

  const now = new Date().toISOString();
  const isConfirmed = input.status === "confirmed";

  const { error } = await auth.supabase.from("finance_transactions").insert({
    semester_id: input.semesterId || null,
    tx_type: input.txType,
    status: input.status,
    category,
    description,
    amount_cents: cents,
    occurred_on: occurredOn,
    source: "manual",
    created_by: auth.caller.id,
    confirmed_by: isConfirmed ? auth.caller.id : null,
    confirmed_at: isConfirmed ? now : null,
  });

  if (error) {
    return {
      ok: false,
      message: `Could not add transaction: ${error.message}`,
    };
  }

revalidateFinancePaths();
  return { ok: true, message: `Added ${input.status} ${input.txType}: "${description}".` };
}

export async function updateTransactionStatusAction(input: {
  id: string;
  status: FinanceTxStatus;
}): Promise<FinanceActionResult> {
  const auth = await requireFinanceOfficer();
  if (auth.error || !auth.supabase || !auth.caller) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const now = new Date().toISOString();
  const payload: Record<string, unknown> = {
    status: input.status,
    updated_at: now,
  };
  if (input.status === "confirmed") {
    payload.confirmed_by = auth.caller.id;
    payload.confirmed_at = now;
  }

  const { error } = await auth.supabase
    .from("finance_transactions")
    .update(payload)
    .eq("id", input.id);

  if (error) {
    return {
      ok: false,
      message: `Could not update transaction: ${error.message}`,
    };
  }

revalidateFinancePaths();
  return {
    ok: true,
    message:
      input.status === "confirmed"
        ? "Transaction confirmed."
        : input.status === "void"
          ? "Transaction voided."
          : "Transaction set to projected.",
  };
}

export async function upsertCategoryBudgetAction(input: {
  semesterId: string;
  category: string;
  allocated: string;
  notes?: string;
}): Promise<FinanceActionResult> {
  const auth = await requireFinanceOfficer();
  if (auth.error || !auth.supabase || !auth.caller) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const category = input.category.trim();
  if (!input.semesterId || !category) {
    return { ok: false, message: "Semester and category are required." };
  }

  const allocatedCents = parseDollarsToCents(input.allocated);
  if (allocatedCents === null || allocatedCents < 0) {
    return { ok: false, message: "Enter a valid non-negative budget amount." };
  }

  const { error } = await auth.supabase.from("finance_budgets").upsert(
    {
      semester_id: input.semesterId,
      category,
      allocated_cents: allocatedCents,
      notes: input.notes?.trim() || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "semester_id,category" }
  );

  if (error) {
    return { ok: false, message: `Could not save budget: ${error.message}` };
  }

revalidateFinancePaths();
  return { ok: true, message: `Saved budget for "${category}".` };
}

export async function confirmEventFinancialsAction(input: {
  eventId: string;
  actualRevenue: string;
  actualCost: string;
}): Promise<FinanceActionResult> {
  const auth = await requireFinanceOfficer();
  if (auth.error || !auth.supabase || !auth.caller) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const revenueCents =
    input.actualRevenue.trim() === ""
      ? 0
      : parseDollarsToCents(input.actualRevenue);
  const costCents =
    input.actualCost.trim() === "" ? 0 : parseDollarsToCents(input.actualCost);

  if (
    revenueCents === null ||
    revenueCents < 0 ||
    costCents === null ||
    costCents < 0
  ) {
    return {
      ok: false,
      message: "Enter valid non-negative dollar amounts for revenue and cost.",
    };
  }

  const { error } = await auth.supabase
    .from("events")
    .update({
      actual_revenue_cents: revenueCents,
      actual_cost_cents: costCents,
      finance_confirmed_at: new Date().toISOString(),
      finance_confirmed_by: auth.caller.id,
    })
    .eq("id", input.eventId);

  if (error) {
    return {
      ok: false,
      message: `Could not confirm event financials: ${error.message}`,
    };
  }

revalidateFinancePaths();
  return { ok: true, message: "Event actual financials confirmed." };
}
