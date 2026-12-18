"use server";

import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canViewRoster, sanitizeExternalUrl } from "@/lib/auth/policy";
import { loadSemesters, loadTrackProgressMatrix } from "@/lib/progress/queries";
import { getMailerConfig, sendEmail } from "@/lib/email/mailer";
import {
  buildAnnouncementEmail,
  chunkRecipients,
} from "@/lib/email/templates";

export type AudienceKey =
  | "all_hkn"
  | "electees"
  | "actives"
  | "officers"
  | "alumni_optin"
  | "electees_incomplete"
  | "event_registrants";

const AUDIENCE_LABELS: Record<AudienceKey, string> = {
  all_hkn: "All HKN Members",
  electees: "All Electees",
  actives: "All Active Members",
  officers: "Officers & Advisors",
  alumni_optin: "Opted-In Alumni",
  electees_incomplete: "Electees Missing Requirements",
  event_registrants: "Event Registrants",
};

export interface AnnouncementActionResult {
  ok: boolean;
  message: string;
}

export async function sendTargetedAnnouncementAction(
  formData: FormData
): Promise<AnnouncementActionResult> {
  const caller = await getCurrentProfile();
  if (!caller || !canViewRoster(caller)) {
    return {
      ok: false,
      message: "Officer, Advisor, or Admin permissions are required to send announcements.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const audience = String(formData.get("audience") ?? "all_hkn") as AudienceKey;
  const eventId = String(formData.get("event_id") ?? "").trim();
  const subject = String(formData.get("subject") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const ctaLabel = String(formData.get("cta_label") ?? "").trim() || undefined;
  const ctaUrl =
    sanitizeExternalUrl(String(formData.get("cta_url") ?? "")) ?? undefined;
  const testOnly = formData.get("test_only") === "true";

  if (!subject || !body) {
    return { ok: false, message: "Subject and message body are required." };
  }

  const audienceLabel = AUDIENCE_LABELS[audience] ?? "Chapter Members";
  const emailContent = buildAnnouncementEmail({
    subject: testOnly ? `[TEST] ${subject}` : subject,
    body,
    audienceLabel,
    ctaLabel,
    ctaUrl,
  });

  if (testOnly) {
    const res = await sendEmail({
      to: caller.email,
      replyTo: caller.email,
      ...emailContent,
    });
    if (!res.sent) {
      return {
        ok: false,
        message: `Test send failed: ${res.reason ?? "Unknown error"}`,
      };
    }
    return {
      ok: true,
      message: `Branded HTML test preview sent to ${caller.email}!`,
    };
  }

  let recipientEmails: string[] = [];

  if (audience === "electees_incomplete") {
    const semesters = await loadSemesters();
    const active = semesters.find((s) => s.is_active) ?? semesters[0];
    if (active) {
      const [ug, grad] = await Promise.all([
        loadTrackProgressMatrix({
          semesterId: active.id,
          track: "electee_undergrad",
        }),
        loadTrackProgressMatrix({
          semesterId: active.id,
          track: "electee_grad",
        }),
      ]);
      recipientEmails = [...ug.rows, ...grad.rows]
        .filter((r) => !r.allComplete)
        .map((r) => r.profile.email);
    }
  } else if (audience === "event_registrants") {
    if (!eventId) {
      return { ok: false, message: "Select an event for Event Registrants." };
    }
    const { data } = await supabase
      .from("event_registrations")
      .select("profile:profiles!event_registrations_profile_id_fkey(email)")
      .eq("event_id", eventId)
      .eq("rsvp_status", "registered");

    recipientEmails = (
      (data ?? []) as unknown as Array<{
        profile: { email: string } | Array<{ email: string }>;
      }>
    )
      .map((r) => (Array.isArray(r.profile) ? r.profile[0]?.email : r.profile?.email))
      .filter((e): e is string => Boolean(e));
  } else {
    let query = supabase.from("profiles").select("email");
    if (audience === "all_hkn") {
      query = query.in("membership_status", [
        "electee",
        "active_member",
        "inactive_member",
      ]);
    } else if (audience === "electees") {
      query = query.eq("membership_status", "electee");
    } else if (audience === "actives") {
      query = query.eq("membership_status", "active_member");
    } else if (audience === "officers") {
      query = query.or("is_officer.eq.true,is_advisor.eq.true");
    } else if (audience === "alumni_optin") {
      query = query
        .eq("membership_status", "alumni")
        .eq("open_to_contact", true);
    }
    const { data } = await query;
    recipientEmails = (data ?? []).map((p) => String(p.email));
  }

  const mailerConfig = getMailerConfig();
  const batches = chunkRecipients(recipientEmails, mailerConfig.batchSize);
  if (batches.length === 0) {
    return {
      ok: false,
      message: `No recipients found for "${audienceLabel}".`,
    };
  }

  let totalSent = 0;
  let lastQuota: number | undefined;
  const providersUsed = new Set<string>();
  for (const batch of batches) {
    const res = await sendEmail({
      to: caller.email,
      bcc: batch,
      replyTo: "hkn-officers@umich.edu",
      ...emailContent,
    });
    if (!res.sent) {
      return {
        ok: false,
        message: `Broadcast stopped after ${totalSent} recipient(s): ${res.reason ?? "Mailer error"}`,
      };
    }
    totalSent += batch.length;
    if (res.provider) {
      providersUsed.add(
        res.provider === "resend" ? "Resend API" : "Google Apps Script"
      );
    }
    if (typeof res.remainingDailyQuota === "number") {
      lastQuota = res.remainingDailyQuota;
    }
  }

  const providerSummary =
    providersUsed.size > 0
      ? ` via ${Array.from(providersUsed).join(" + ")}`
      : "";

  const quotaNote =
    typeof lastQuota === "number"
      ? ` (${lastQuota.toLocaleString()} remaining in Google MailApp daily quota)`
      : "";

  return {
    ok: true,
    message: `Sent "${subject}" to ${totalSent} recipient(s) across ${batches.length} BCC batch(es)${providerSummary}!${quotaNote}`,
  };
}
