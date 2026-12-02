"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import {
  canManageAdminFlags,
  canManageMembers,
  extractUniqname,
  isUmichEmail,
  isValidEmailFormat,
  normalizeEmail,
  type MembershipStatus,
} from "@/lib/auth/policy";
import { parseMemberRosterCsv } from "@/lib/members/csv";
import { sendEmail } from "@/lib/email/mailer";

export interface MemberActionResult {
  ok: boolean;
  message: string;
}

const VALID_STATUSES: ReadonlySet<MembershipStatus> = new Set([
  "umich_user",
  "electee",
  "active_member",
  "inactive_member",
  "alumni",
]);

function readBool(formData: FormData, key: string): boolean {
  return formData.get(key) === "on" || formData.get(key) === "true";
}

export async function updateMemberRolesAction(
  formData: FormData
): Promise<MemberActionResult> {
  const caller = await getCurrentProfile();
  if (!canManageMembers(caller)) {
    return { ok: false, message: "Member management permission required." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const profileId = String(formData.get("profile_id") ?? "").trim();
  const membershipStatus = String(
    formData.get("membership_status") ?? ""
  ).trim() as MembershipStatus;

  if (!profileId || !VALID_STATUSES.has(membershipStatus)) {
    return { ok: false, message: "Invalid member ID or membership status." };
  }

  const isOfficer = readBool(formData, "is_officer");
  const officerTitle = String(formData.get("officer_title") ?? "").trim() || null;
  const officerDescription =
    String(formData.get("officer_description") ?? "").trim() || null;

  const payload: Record<string, unknown> = {
    membership_status: membershipStatus,
    is_officer: isOfficer,
    officer_title: isOfficer ? officerTitle : null,
    officer_description: isOfficer ? officerDescription : null,
  };

  if (canManageAdminFlags(caller)) {
    payload.is_advisor = readBool(formData, "is_advisor");
    payload.is_admin = readBool(formData, "is_admin");
    payload.can_create_events = readBool(formData, "can_create_events");
    payload.can_approve_any_attendance = readBool(
      formData,
      "can_approve_any_attendance"
    );
    payload.can_edit_content = readBool(formData, "can_edit_content");
    payload.can_manage_members = readBool(formData, "can_manage_members");
    payload.can_manage_elections = readBool(formData, "can_manage_elections");
    payload.can_manage_resumes = readBool(formData, "can_manage_resumes");
  }

  const { error } = await supabase
    .from("profiles")
    .update(payload)
    .eq("id", profileId);

  if (error) {
    return { ok: false, message: `Update failed: ${error.message}` };
  }

  revalidatePath("/admin/members");
  revalidatePath("/members");
  return { ok: true, message: "Member roles and permissions saved." };
}

export async function importMembersCsvAction(
  csvText: string
): Promise<MemberActionResult> {
  const caller = await getCurrentProfile();
  if (!canManageMembers(caller)) {
    return { ok: false, message: "Member management permission required." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const parsed = parseMemberRosterCsv(csvText);
  if (parsed.rows.length === 0) {
    return {
      ok: false,
      message: parsed.errors[0]?.message ?? "No valid rows found in CSV.",
    };
  }

  const emails = parsed.rows.map((r) => r.email);
  const { data: existingRows, error: fetchError } = await supabase
    .from("profiles")
    .select("id, email, auth_user_id")
    .in("email", emails);

  if (fetchError) {
    return { ok: false, message: `Could not check existing profiles: ${fetchError.message}` };
  }

  const existingByEmail = new Map(
    (existingRows ?? []).map((row) => [String(row.email).toLowerCase(), row])
  );

  let inserted = 0;
  let updated = 0;
  const nonUmichAllowlist: Array<{
    email: string;
    default_status: MembershipStatus;
    notes: string;
  }> = [];

  for (const row of parsed.rows) {
    if (!isUmichEmail(row.email)) {
      nonUmichAllowlist.push({
        email: row.email,
        default_status: row.membership_status,
        notes: "Imported via CSV roster",
      });
    }

    const existing = existingByEmail.get(row.email);
    if (existing) {
      const updatePayload: Record<string, unknown> = {
        membership_status: row.membership_status,
      };
      if (row.full_name) updatePayload.full_name = row.full_name;
      if (row.major) updatePayload.major = row.major;
      if (row.grad_term) updatePayload.grad_term = row.grad_term;
      if (row.initiation_term) updatePayload.initiation_term = row.initiation_term;

      const { error } = await supabase
        .from("profiles")
        .update(updatePayload)
        .eq("id", existing.id);
      if (error) {
        return {
          ok: false,
          message: `Error updating ${row.email}: ${error.message}`,
        };
      }
      updated += 1;
    } else {
      const { error } = await supabase.from("profiles").insert({
        email: row.email,
        uniqname: row.uniqname,
        full_name: row.full_name,
        membership_status: row.membership_status,
        major: row.major,
        grad_term: row.grad_term,
        initiation_term: row.initiation_term,
        open_to_contact: false,
        profile_completed: false,
      });
      if (error) {
        return {
          ok: false,
          message: `Error importing ${row.email}: ${error.message}`,
        };
      }
      inserted += 1;
    }
  }

  if (nonUmichAllowlist.length > 0) {
    await supabase
      .from("allowed_emails")
      .upsert(nonUmichAllowlist, { onConflict: "email", ignoreDuplicates: true });
  }

  revalidatePath("/admin/members");
  revalidatePath("/members");

  const skippedNote =
    parsed.errors.length > 0 ? ` (${parsed.errors.length} invalid row(s) skipped)` : "";
  return {
    ok: true,
    message: `Imported ${inserted} new profile(s) (defaulting to Private / Do Not Contact) and updated ${updated} existing profile(s)${skippedNote}.`,
  };
}

export async function preApproveEmailsAction(
  formData: FormData
): Promise<MemberActionResult> {
  const caller = await getCurrentProfile();
  if (!canManageMembers(caller)) {
    return { ok: false, message: "Member management permission required." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const rawEmails = String(formData.get("emails") ?? "");
  const status = String(
    formData.get("membership_status") ?? "electee"
  ).trim() as MembershipStatus;
  const initiationTerm =
    String(formData.get("initiation_term") ?? "").trim() || null;

  if (!VALID_STATUSES.has(status)) {
    return { ok: false, message: "Invalid membership status." };
  }

  const tokens = rawEmails
    .split(/[\s,;]+/)
    .map(normalizeEmail)
    .filter((t) => t.length > 0);

  const uniqueEmails = Array.from(new Set(tokens));
  if (uniqueEmails.length === 0) {
    return { ok: false, message: "Enter at least one email address." };
  }

  const invalid = uniqueEmails.filter((e) => !isValidEmailFormat(e));
  if (invalid.length > 0) {
    return {
      ok: false,
      message: `Invalid email format: ${invalid.slice(0, 3).join(", ")}`,
    };
  }

  const { data: existingRows } = await supabase
    .from("profiles")
    .select("id, email")
    .in("email", uniqueEmails);

  const existingMap = new Map(
    (existingRows ?? []).map((r) => [String(r.email).toLowerCase(), r.id as string])
  );

  let created = 0;
  let upgraded = 0;

  for (const email of uniqueEmails) {
    const existingId = existingMap.get(email);
    if (existingId) {
      const { error } = await supabase
        .from("profiles")
        .update({
          membership_status: status,
          ...(initiationTerm ? { initiation_term: initiationTerm } : {}),
        })
        .eq("id", existingId);
      if (error) {
        return { ok: false, message: `Failed updating ${email}: ${error.message}` };
      }
      upgraded += 1;
    } else {
      const { error } = await supabase.from("profiles").insert({
        email,
        uniqname: extractUniqname(email),
        full_name: "",
        membership_status: status,
        initiation_term: initiationTerm,
        open_to_contact: false,
        profile_completed: false,
      });
      if (error) {
        return { ok: false, message: `Failed pre-approving ${email}: ${error.message}` };
      }
      created += 1;
    }

    if (!isUmichEmail(email)) {
      await supabase
        .from("allowed_emails")
        .upsert(
          {
            email,
            default_status: status,
            notes: "Pre-approved via Admin Members console",
          },
          { onConflict: "email", ignoreDuplicates: true }
        );
    }
  }

  revalidatePath("/admin/members");
  revalidatePath("/members");
  return {
    ok: true,
    message: `Pre-approved ${created} new email(s) and updated ${upgraded} existing profile(s) as ${status.replace("_", " ")}.`,
  };
}

export async function reviewElecteeRequestAction(
  requestId: string,
  decision: "approved" | "rejected"
): Promise<MemberActionResult> {
  const caller = await getCurrentProfile();
  if (!caller || !canManageMembers(caller)) {
    return { ok: false, message: "Member management permission required." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const { data: reqRow, error: fetchError } = await supabase
    .from("electee_requests")
    .select("id, profile_id, email, major, grad_term, full_name, status")
    .eq("id", requestId)
    .maybeSingle();

  if (fetchError || !reqRow) {
    return { ok: false, message: "Electee request not found." };
  }

  const { error: updateReqError } = await supabase
    .from("electee_requests")
    .update({
      status: decision,
      reviewed_by: caller.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", requestId);

  if (updateReqError) {
    return { ok: false, message: `Could not update request: ${updateReqError.message}` };
  }

  if (decision === "approved") {
    const profileUpdates: Record<string, unknown> = {
      membership_status: "electee",
    };
    if (reqRow.major) profileUpdates.major = reqRow.major;
    if (reqRow.grad_term) profileUpdates.grad_term = reqRow.grad_term;
    if (reqRow.full_name) profileUpdates.full_name = reqRow.full_name;

    const { error: promoteError } = await supabase
      .from("profiles")
      .update(profileUpdates)
      .eq("id", reqRow.profile_id);

    if (promoteError) {
      return {
        ok: false,
        message: `Request marked approved, but profile upgrade failed: ${promoteError.message}`,
      };
    }

    if (reqRow.email) {
      const siteUrl =
        process.env.NEXT_PUBLIC_SITE_URL ?? "https://hkn.eecs.umich.edu";
      await sendEmail({
        to: reqRow.email,
        subject: "IEEE-HKN Beta Epsilon — Electee Status Approved!",
        text: `Hi ${reqRow.full_name || "there"},\n\nWelcome to IEEE-Eta Kappa Nu (Beta Epsilon Chapter)! Your Electee status has been approved.\n\nComplete your quick Electee Onboarding profile here: ${siteUrl}/onboarding\n\n— IEEE-HKN Beta Epsilon Chapter`,
      });
    }
  }

  revalidatePath("/admin/members");
  revalidatePath("/members");
  revalidatePath("/profile");
  return {
    ok: true,
    message:
      decision === "approved"
        ? "Student approved as Electee and routed to guided onboarding."
        : "Electee request rejected.",
  };
}
