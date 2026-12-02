export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface SendEmailResult {
  sent: boolean;
  reason?: string;
}

/**
 * Swappable chapter email helper.
 * Default transport: HKN Google Apps Script Web App (`docs/HKN_ELECTIONS_APPS_SCRIPT.gs`)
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
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: webhookSecret,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html ?? "",
      }),
    });

    if (!res.ok) {
      return { sent: false, reason: `Webhook responded with HTTP ${res.status}` };
    }

    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Network error sending email",
    };
  }
}
