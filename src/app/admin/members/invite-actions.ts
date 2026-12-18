"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  createServerSupabaseClient,
  getCurrentProfile,
} from "@/lib/supabase/server";
import {
  canManageMembers,
  isUmichEmail,
  normalizeEmail,
} from "@/lib/auth/policy";
import { sendEmail } from "@/lib/email/mailer";
import {
  getPortalBaseUrl,
  renderHknEmailLayout,
} from "@/lib/email/templates";

export type InvitationStatus =
  | "invited"
  | "opened"
  | "account_created"
  | "requested"
  | "approved";

export interface ElecteeInvitationRow {
  id: string;
  semester_id: string | null;
  email: string;
  full_name: string | null;
  degree_track: "undergrad" | "grad";
  invite_token: string;
  status: InvitationStatus;
  invited_by: string | null;
  invited_at: string;
  opened_at: string | null;
  last_reminded_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface InviteActionResult {
  ok: boolean;
  message: string;
  missingTable?: boolean;
}

const STATUS_RANK: Record<InvitationStatus, number> = {
  invited: 0,
  opened: 1,
  account_created: 2,
  requested: 3,
  approved: 4,
};

function isMissingInvitationsTableError(error: {
  code?: string;
  message?: string;
} | null): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const msg = (error.message ?? "").toLowerCase();
  return (
    msg.includes("electee_invitations") &&
    (msg.includes("does not exist") || msg.includes("schema cache"))
  );
}

interface ParsedInviteEntry {
  email: string;
  full_name: string | null;
}

function parseInviteInput(raw: string): {
  entries: ParsedInviteEntry[];
  skipped: string[];
} {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const byEmail = new Map<string, ParsedInviteEntry>();
  const skipped: string[] = [];

  for (const line of lines) {
    // Skip common CSV header rows
    const lower = line.toLowerCase();
    if (
      (lower.includes("email") && lower.includes("name")) ||
      lower === "email"
    ) {
      continue;
    }

    const parts = line
      .split(",")
      .map((part) => part.trim().replace(/^["']|["']$/g, ""));

    let email = "";
    let fullName: string | null = null;

    if (parts.length === 1) {
      // Support whitespace/semicolon separated emails on one line
      const tokens = parts[0].split(/[\s;]+/).filter(Boolean);
      if (tokens.length > 1 && tokens.every((t) => t.includes("@"))) {
        for (const token of tokens) {
          const normalized = normalizeEmail(token);
          if (isUmichEmail(normalized)) {
            if (!byEmail.has(normalized)) {
              byEmail.set(normalized, { email: normalized, full_name: null });
            }
          } else {
            skipped.push(token);
          }
        }
        continue;
      }
      email = normalizeEmail(parts[0]);
    } else {
      const emailIdx = parts.findIndex((p) => p.includes("@"));
      if (emailIdx === -1) {
        skipped.push(line);
        continue;
      }
      email = normalizeEmail(parts[emailIdx]);
      const nameParts = parts
        .filter((_, idx) => idx !== emailIdx)
        .filter((p) => p.length > 0);
      fullName = nameParts[0] || null;
    }

    if (!isUmichEmail(email)) {
      skipped.push(email || line);
      continue;
    }

    const existing = byEmail.get(email);
    if (!existing) {
      byEmail.set(email, { email, full_name: fullName });
    } else if (!existing.full_name && fullName) {
      existing.full_name = fullName;
    }
  }

  return { entries: Array.from(byEmail.values()), skipped };
}

async function assertCanInviteElectees() {
  const caller = await getCurrentProfile();
  if (!caller || !(canManageMembers(caller) || caller.is_officer || caller.is_admin)) {
    return {
      caller: null,
      supabase: null,
      error: "Officer or Member Manager permission required.",
    };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { caller: null, supabase: null, error: "Supabase is not configured." };
  }
  return { caller, supabase, error: null };
}

function buildInvitationEmailContent(params: {
  fullName: string | null;
  semesterName: string | null;
  degreeTrack: "undergrad" | "grad";
  inviteUrl: string;
  isReminder?: boolean;
}) {
  const greetingName = params.fullName?.trim() || "there";
  const termLabel = params.semesterName?.trim() || "the upcoming term";
  const trackLabel =
    params.degreeTrack === "grad" ? "Graduate Electee" : "Undergraduate Electee";

  const subject = params.isReminder
    ? `Reminder: You're Invited to Join IEEE-HKN Beta Epsilon (${termLabel})`
    : `You're Invited to Join IEEE-Eta Kappa Nu Beta Epsilon (${termLabel})`;

  const heading = params.isReminder
    ? "Reminder: Complete Your Electee Onboarding"
    : "Welcome to IEEE-Eta Kappa Nu";

  const bodyParagraphs = [
    `Hi ${greetingName},`,
    params.isReminder
      ? `This is a friendly reminder that you have been invited to elect IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter at the University of Michigan for ${termLabel} (${trackLabel} track).`
      : `Congratulations! You have been invited to elect IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter at the University of Michigan for ${termLabel} (${trackLabel} track).`,
    "Open your personal invitation link below to view the electee requirements and sign in with your @umich.edu Google account to begin onboarding.",
  ];

  const html = renderHknEmailLayout({
    eyebrow: params.isReminder
      ? "Electee Invitation Reminder"
      : "Official Electee Invitation",
    heading,
    bodyParagraphs,
    ctaLabel: "Open My Invitation",
    ctaUrl: params.inviteUrl,
    footerNote:
      "This invitation link is tied to your @umich.edu email address. Questions? Reply to hkn-officers@umich.edu.",
  });

  const text = `${bodyParagraphs.join("\n\n")}\n\nOpen your invitation: ${params.inviteUrl}\n`;

  return { subject, text, html };
}

export async function bulkInviteElecteesAction(input: {
  semesterId: string;
  rawCsvOrEmails: string;
  degreeTrack: "undergrad" | "grad";
  sendEmails: boolean;
}): Promise<InviteActionResult> {
  const check = await assertCanInviteElectees();
  if (check.error || !check.supabase || !check.caller) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const degreeTrack: "undergrad" | "grad" =
    input.degreeTrack === "grad" ? "grad" : "undergrad";
  const semesterId = input.semesterId.trim() || null;

  const { entries, skipped } = parseInviteInput(input.rawCsvOrEmails);
  if (entries.length === 0) {
    return {
      ok: false,
      message:
        skipped.length > 0
          ? `No valid @umich.edu emails found (skipped ${skipped.length} invalid entr${skipped.length === 1 ? "y" : "ies"}).`
          : "Enter at least one @umich.edu email address.",
    };
  }

  let semesterName: string | null = null;
  if (semesterId) {
    const { data: semRow } = await check.supabase
      .from("semesters")
      .select("name")
      .eq("id", semesterId)
      .maybeSingle();
    semesterName = (semRow?.name as string | undefined) ?? null;
  }

  const emails = entries.map((e) => e.email);
  let existingQuery = check.supabase
    .from("electee_invitations")
    .select("id, email, full_name, invite_token, status")
    .in("email", emails);

  if (semesterId) {
    existingQuery = existingQuery.eq("semester_id", semesterId);
  } else {
    existingQuery = existingQuery.is("semester_id", null);
  }

  const { data: existingRows, error: fetchError } = await existingQuery;
  if (fetchError) {
    if (isMissingInvitationsTableError(fetchError)) {
      return {
        ok: false,
        missingTable: true,
        message:
          "The electee_invitations table is not yet migrated. Run migration 202612180006 first.",
      };
    }
    return {
      ok: false,
      message: `Could not check existing invitations: ${fetchError.message}`,
    };
  }

  const existingByEmail = new Map(
    (existingRows ?? []).map((row) => [
      String(row.email).toLowerCase(),
      row as {
        id: string;
        email: string;
        full_name: string | null;
        invite_token: string;
        status: InvitationStatus;
      },
    ])
  );

  let inserted = 0;
  let updated = 0;
  const emailTargets: Array<{
    email: string;
    fullName: string | null;
    token: string;
  }> = [];

  for (const entry of entries) {
    const existing = existingByEmail.get(entry.email);
    if (existing) {
      const nextName = entry.full_name || existing.full_name || null;
      const { error: updateErr } = await check.supabase
        .from("electee_invitations")
        .update({
          full_name: nextName,
          degree_track: degreeTrack,
        })
        .eq("id", existing.id);

      if (updateErr) {
        return {
          ok: false,
          message: `Failed updating ${entry.email}: ${updateErr.message}`,
        };
      }
      updated += 1;
      emailTargets.push({
        email: entry.email,
        fullName: nextName,
        token: existing.invite_token,
      });
    } else {
      const token = crypto.randomUUID();
      const { error: insertErr } = await check.supabase
        .from("electee_invitations")
        .insert({
          semester_id: semesterId,
          email: entry.email,
          full_name: entry.full_name,
          degree_track: degreeTrack,
          invite_token: token,
          status: "invited",
          invited_by: check.caller.id,
          invited_at: new Date().toISOString(),
        });

      if (insertErr) {
        return {
          ok: false,
          message: `Failed inviting ${entry.email}: ${insertErr.message}`,
        };
      }
      inserted += 1;
      emailTargets.push({
        email: entry.email,
        fullName: entry.full_name,
        token,
      });
    }
  }

  let emailsSent = 0;
  let emailsFailed = 0;
  if (input.sendEmails && emailTargets.length > 0) {
    const baseUrl = getPortalBaseUrl();
    for (const target of emailTargets) {
      const inviteUrl = `${baseUrl}/invite/${target.token}`;
      const mail = buildInvitationEmailContent({
        fullName: target.fullName,
        semesterName,
        degreeTrack,
        inviteUrl,
      });
      const result = await sendEmail({
        to: target.email,
        ...mail,
      });
      if (result.sent) {
        emailsSent += 1;
      } else {
        emailsFailed += 1;
      }
    }
  }

  revalidatePath("/admin/members");

  const emailNote = input.sendEmails
    ? ` Sent ${emailsSent} email(s)${emailsFailed > 0 ? ` (${emailsFailed} skipped/not configured)` : ""}.`
    : " Emails not sent (saved as links only).";
  const skipNote =
    skipped.length > 0
      ? ` Skipped ${skipped.length} non-@umich.edu/invalid entr${skipped.length === 1 ? "y" : "ies"}.`
      : "";

  return {
    ok: true,
    message: `Saved ${inserted} new invitation(s) and updated ${updated} existing.${emailNote}${skipNote}`,
  };
}

export async function remindPendingInviteesAction(
  semesterId: string
): Promise<InviteActionResult> {
  const check = await assertCanInviteElectees();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const semId = semesterId.trim() || null;
  let semesterName: string | null = null;
  if (semId) {
    const { data: semRow } = await check.supabase
      .from("semesters")
      .select("name")
      .eq("id", semId)
      .maybeSingle();
    semesterName = (semRow?.name as string | undefined) ?? null;
  }

  let query = check.supabase
    .from("electee_invitations")
    .select("id, email, full_name, degree_track, invite_token, status")
    .in("status", ["invited", "opened"]);

  if (semId) {
    query = query.eq("semester_id", semId);
  }

  const { data: rows, error } = await query;
  if (error) {
    if (isMissingInvitationsTableError(error)) {
      return {
        ok: false,
        missingTable: true,
        message:
          "The electee_invitations table is not yet migrated. Run migration 202612180006 first.",
      };
    }
    return { ok: false, message: `Could not load pending invitees: ${error.message}` };
  }

  const pending = (rows ?? []) as Array<{
    id: string;
    email: string;
    full_name: string | null;
    degree_track: "undergrad" | "grad";
    invite_token: string;
    status: InvitationStatus;
  }>;

  if (pending.length === 0) {
    return {
      ok: true,
      message: "No pending (invited or opened) invitees to remind.",
    };
  }

  const baseUrl = getPortalBaseUrl();
  const nowIso = new Date().toISOString();
  let sentCount = 0;
  let failCount = 0;
  const remindedIds: string[] = [];

  for (const row of pending) {
    const inviteUrl = `${baseUrl}/invite/${row.invite_token}`;
    const mail = buildInvitationEmailContent({
      fullName: row.full_name,
      semesterName,
      degreeTrack: row.degree_track,
      inviteUrl,
      isReminder: true,
    });
    const result = await sendEmail({
      to: row.email,
      ...mail,
    });
    if (result.sent) {
      sentCount += 1;
      remindedIds.push(row.id);
    } else {
      failCount += 1;
    }
  }

  if (remindedIds.length > 0) {
    await check.supabase
      .from("electee_invitations")
      .update({ last_reminded_at: nowIso })
      .in("id", remindedIds);
  }

  revalidatePath("/admin/members");
  return {
    ok: sentCount > 0 || failCount === 0,
    message:
      sentCount > 0
        ? `Sent reminder emails to ${sentCount} pending invitee(s)${failCount > 0 ? ` (${failCount} failed)` : ""}.`
        : `Could not deliver reminders to ${failCount} pending invitee(s) (check mailer configuration).`,
  };
}

export async function syncInvitationFunnelStatusesAction(
  semesterId: string
): Promise<InviteActionResult> {
  const check = await assertCanInviteElectees();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const semId = semesterId.trim() || null;
  let query = check.supabase
    .from("electee_invitations")
    .select("id, email, status");

  if (semId) {
    query = query.eq("semester_id", semId);
  }

  const { data: inviteRows, error } = await query;
  if (error) {
    if (isMissingInvitationsTableError(error)) {
      return {
        ok: false,
        missingTable: true,
        message:
          "The electee_invitations table is not yet migrated. Run migration 202612180006 first.",
      };
    }
    return { ok: false, message: `Sync failed: ${error.message}` };
  }

  const invitations = (inviteRows ?? []) as Array<{
    id: string;
    email: string;
    status: InvitationStatus;
  }>;

  if (invitations.length === 0) {
    return { ok: true, message: "No invitations to sync." };
  }

  const emails = Array.from(
    new Set(invitations.map((inv) => inv.email.toLowerCase()))
  );

  const [{ data: profileRows }, { data: requestRows }] = await Promise.all([
    check.supabase
      .from("profiles")
      .select("email, membership_status, auth_user_id")
      .in("email", emails),
    check.supabase
      .from("electee_requests")
      .select("email, status")
      .in("email", emails),
  ]);

  const profileByEmail = new Map(
    (profileRows ?? []).map((row) => [
      String(row.email).toLowerCase(),
      row as {
        email: string;
        membership_status: string;
        auth_user_id: string | null;
      },
    ])
  );

  const requestByEmail = new Map<string, string[]>();
  for (const row of requestRows ?? []) {
    const key = String(row.email).toLowerCase();
    const list = requestByEmail.get(key) ?? [];
    list.push(String(row.status));
    requestByEmail.set(key, list);
  }

  let advancedCount = 0;

  for (const inv of invitations) {
    const key = inv.email.toLowerCase();
    const profile = profileByEmail.get(key);
    const reqStatuses = requestByEmail.get(key) ?? [];

    let candidate: InvitationStatus = inv.status;

    if (
      (profile &&
        ["electee", "active_member", "inactive_member", "alumni"].includes(
          profile.membership_status
        )) ||
      reqStatuses.includes("approved")
    ) {
      candidate = "approved";
    } else if (reqStatuses.includes("pending")) {
      candidate = "requested";
    } else if (profile?.auth_user_id) {
      candidate = "account_created";
    }

    if (STATUS_RANK[candidate] > STATUS_RANK[inv.status]) {
      const { error: updateErr } = await check.supabase
        .from("electee_invitations")
        .update({ status: candidate })
        .eq("id", inv.id);
      if (!updateErr) {
        advancedCount += 1;
      }
    }
  }

  revalidatePath("/admin/members");
  return {
    ok: true,
    message:
      advancedCount > 0
        ? `Synced funnel: advanced ${advancedCount} invitation(s) based on profile and request activity.`
        : "Funnel is already up to date.",
  };
}
