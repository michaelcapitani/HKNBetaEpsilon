"use server";

import { getCurrentProfile } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email/mailer";

export interface TestEmailResult {
  ok: boolean;
  message: string;
}

export async function sendTestEmailAction(
  recipient?: string
): Promise<TestEmailResult> {
  const caller = await getCurrentProfile();
  if (!caller || !caller.is_admin) {
    return { ok: false, message: "Admin permission required to send test emails." };
  }

  const target = (recipient ?? "").trim() || caller.email;
  const result = await sendEmail({
    to: target,
    subject: "IEEE-HKN Beta Epsilon Portal — Mailer Webhook Test",
    text: `Hi ${caller.full_name || caller.uniqname || "Admin"},\n\nYour IEEE-HKN Beta Epsilon Google Apps Script mailer webhook is configured and working!\n\nThis webhook powers election nomination alerts, electee onboarding emails, and future chapter notifications.\n\n— IEEE-HKN Beta Epsilon Portal`,
  });

  if (!result.sent) {
    return {
      ok: false,
      message: `Test email not sent: ${result.reason ?? "Unknown error"}`,
    };
  }

  const quotaNote =
    typeof result.remainingDailyQuota === "number"
      ? ` (${result.remainingDailyQuota} remaining in today's Google MailApp quota)`
      : "";

  return {
    ok: true,
    message: `Test email sent to ${target}!${quotaNote}`,
  };
}
