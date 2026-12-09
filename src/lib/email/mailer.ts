export interface EmailPayload {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  cc?: string | string[];
  bcc?: string | string[];
  replyTo?: string;
  senderName?: string;
}

export interface SendEmailResult {
  sent: boolean;
  reason?: string;
  remainingDailyQuota?: number;
}

export function isMailerConfigured(): boolean {
  return Boolean(
    process.env.HKN_MAILER_WEBHOOK_URL && process.env.HKN_MAILER_WEBHOOK_SECRET
  );
}

/**
 * General-purpose, swappable chapter email helper.
 * Default transport: HKN Google Apps Script Web App (`docs/HKN_MAILER_APPS_SCRIPT.gs`)
 * configured via HKN_MAILER_WEBHOOK_URL and HKN_MAILER_WEBHOOK_SECRET.
 * Easily swappable to Resend, Postmark, or SES without touching callers.
 */
export async function sendEmail(payload: EmailPayload): Promise<SendEmailResult> {
  const webhookUrl = process.env.HKN_MAILER_WEBHOOK_URL;
  const webhookSecret = process.env.HKN_MAILER_WEBHOOK_SECRET;

  if (!webhookUrl || !webhookSecret) {
    return {
      sent: false,
      reason: "HKN_MAILER_WEBHOOK_URL or HKN_MAILER_WEBHOOK_SECRET not configured",
    };
  }

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: webhookSecret,
        to: payload.to,
        cc: payload.cc,
        bcc: payload.bcc,
        replyTo: payload.replyTo ?? "hkn-officers@umich.edu",
        senderName: payload.senderName ?? "IEEE-HKN Beta Epsilon",
        subject: payload.subject,
        text: payload.text,
        html: payload.html ?? "",
      }),
    });

    const textBody = await res.text();
    if (!res.ok) {
      return {
        sent: false,
        reason: `Webhook responded with HTTP ${res.status}`,
      };
    }

    try {
      const parsed = JSON.parse(textBody) as {
        ok?: boolean;
        error?: string;
        remainingDailyQuota?: number;
      };
      if (parsed.ok === false) {
        return {
          sent: false,
          reason: parsed.error ?? "Mailer webhook returned ok: false",
        };
      }
      return {
        sent: true,
        remainingDailyQuota: parsed.remainingDailyQuota,
      };
    } catch {
      return { sent: true };
    }
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Network error sending email",
    };
  }
}
