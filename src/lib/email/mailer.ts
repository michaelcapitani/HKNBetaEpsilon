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

export type EmailProviderId = "apps_script" | "resend" | "none";

export interface SendEmailResult {
  sent: boolean;
  provider?: EmailProviderId;
  reason?: string;
  remainingDailyQuota?: number;
}

export interface MailerConfigSummary {
  configured: boolean;
  activeProvider: EmailProviderId;
  activeProviderLabel: string;
  dailyLimitLabel: string;
  hasAppsScript: boolean;
  hasResend: boolean;
  fallbackEnabled: boolean;
  batchSize: number;
}

const DEFAULT_REPLY_TO = "hkn-officers@umich.edu";
const DEFAULT_SENDER_NAME = "IEEE-HKN Beta Epsilon";
const RESEND_API_URL = "https://api.resend.com/emails";

function normalizeAddressList(input?: string | string[]): string[] {
  if (!input) return [];
  const raw = Array.isArray(input) ? input : [input];
  return raw.map((item) => item.trim()).filter(Boolean);
}

function formatFromAddress(fromEmail: string, senderName?: string): string {
  const trimmed = fromEmail.trim();
  if (trimmed.includes("<") && trimmed.includes(">")) {
    return trimmed;
  }
  const safeName = (senderName ?? DEFAULT_SENDER_NAME).replace(/[\r\n<>"]/g, "").trim();
  return safeName ? `${safeName} <${trimmed}>` : trimmed;
}

function getAppsScriptEndpoints(
  requireSecret = true
): Array<{ url: string; secret: string }> {
  const defaultSecret = (process.env.HKN_MAILER_WEBHOOK_SECRET ?? "").trim();
  const seen = new Set<string>();
  const endpoints: Array<{ url: string; secret: string }> = [];

  const addEntry = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const pipeIdx = trimmed.indexOf("|");
    const url = (pipeIdx !== -1 ? trimmed.slice(0, pipeIdx) : trimmed).trim();
    const secret = (pipeIdx !== -1 ? trimmed.slice(pipeIdx + 1) : defaultSecret).trim();
    if (!url || (requireSecret && !secret) || seen.has(url)) return;
    seen.add(url);
    endpoints.push({ url, secret });
  };

  if (process.env.HKN_MAILER_WEBHOOK_URL) {
    addEntry(process.env.HKN_MAILER_WEBHOOK_URL);
  }
  if (process.env.HKN_MAILER_WEBHOOK_URLS) {
    for (const part of process.env.HKN_MAILER_WEBHOOK_URLS.split(/[\n,]+/)) {
      addEntry(part);
    }
  }
  return endpoints;
}

function getProviderOrder(): Array<"apps_script" | "resend"> {
  const hasAppsScript = getAppsScriptEndpoints().length > 0;
  const hasResend = Boolean(
    process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL
  );
  const preference = (process.env.HKN_MAILER_PROVIDER ?? "auto")
    .trim()
    .toLowerCase();

  const order: Array<"apps_script" | "resend"> =
    preference === "apps_script"
      ? ["apps_script", "resend"]
      : ["resend", "apps_script"];

  return order.filter((provider) =>
    provider === "resend" ? hasResend : hasAppsScript
  );
}

export function getMailerConfig(): MailerConfigSummary {
  const appsScriptEndpoints = getAppsScriptEndpoints();
  const hasAppsScript = appsScriptEndpoints.length > 0;
  const hasResend = Boolean(
    process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL
  );
  const order = getProviderOrder();
  const activeProvider: EmailProviderId = order[0] ?? "none";
  const fallbackEnabled = order.length > 1 || appsScriptEndpoints.length > 1;

  if (activeProvider === "resend") {
    return {
      configured: true,
      activeProvider: "resend",
      activeProviderLabel: fallbackEnabled
        ? "Resend API (Apps Script fallback)"
        : "Resend API",
      dailyLimitLabel:
        "No 1,500/day Google Workspace cap (scales with Resend plan)",
      hasAppsScript,
      hasResend,
      fallbackEnabled,
      batchSize: 45,
    };
  }

  if (activeProvider === "apps_script") {
    const poolCount = appsScriptEndpoints.length;
    const estDaily = (poolCount * 1500).toLocaleString("en-US");
    return {
      configured: true,
      activeProvider: "apps_script",
      activeProviderLabel:
        poolCount > 1
          ? `Google Apps Script Pool (${poolCount} webhooks)`
          : fallbackEnabled
            ? "Google Apps Script (Resend overflow fallback)"
            : "Google Apps Script (MailApp)",
      dailyLimitLabel:
        poolCount > 1
          ? `~${estDaily} recipients/day (${poolCount} × 1,500 Google Workspace webhooks, auto-failover)`
          : fallbackEnabled
            ? "1,500 recipients/day on Google Workspace + automatic Resend spillover"
            : "1,500 recipients/day (Google Workspace MailApp quota)",
      hasAppsScript,
      hasResend,
      fallbackEnabled,
      batchSize: 40,
    };
  }

  return {
    configured: false,
    activeProvider: "none",
    activeProviderLabel: "Unconfigured",
    dailyLimitLabel: "Configure Apps Script webhook or Resend API",
    hasAppsScript,
    hasResend,
    fallbackEnabled: false,
    batchSize: 40,
  };
}

export function isMailerConfigured(): boolean {
  return getMailerConfig().configured;
}

/**
 * Fetches live remaining daily recipient quota from the Google Apps Script
 * webhook (`doGet()`). Returns `null` when Apps Script is unconfigured or
 * unreachable so admin pages never fail to render.
 */
export async function fetchAppsScriptQuota(): Promise<number | null> {
  const endpoints = getAppsScriptEndpoints(false);
  if (endpoints.length === 0) return null;

  const quotas = await Promise.all(
    endpoints.map(async ({ url }) => {
      try {
        const res = await fetch(url, {
          method: "GET",
          redirect: "follow",
          signal: AbortSignal.timeout(4000),
          cache: "no-store",
        });
        if (!res.ok) return null;
        const parsed = (await res.json()) as {
          ok?: boolean;
          remainingDailyQuota?: unknown;
        };
        if (
          typeof parsed.remainingDailyQuota === "number" &&
          Number.isFinite(parsed.remainingDailyQuota)
        ) {
          return parsed.remainingDailyQuota;
        }
        return null;
      } catch {
        return null;
      }
    })
  );

  const valid = quotas.filter((q): q is number => q !== null);
  if (valid.length === 0) return null;
  return valid.reduce((sum, q) => sum + q, 0);
}

async function sendViaSingleAppsScript(
  webhookUrl: string,
  webhookSecret: string,
  payload: EmailPayload
): Promise<SendEmailResult> {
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
        replyTo: payload.replyTo ?? DEFAULT_REPLY_TO,
        senderName: payload.senderName ?? DEFAULT_SENDER_NAME,
        subject: payload.subject,
        text: payload.text,
        html: payload.html ?? "",
      }),
    });

    const textBody = await res.text();
    if (!res.ok) {
      return {
        sent: false,
        provider: "apps_script",
        reason: `Apps Script webhook responded with HTTP ${res.status}`,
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
          provider: "apps_script",
          reason: parsed.error ?? "Mailer webhook returned ok: false",
        };
      }
      return {
        sent: true,
        provider: "apps_script",
        remainingDailyQuota: parsed.remainingDailyQuota,
      };
    } catch {
      return { sent: true, provider: "apps_script" };
    }
  } catch (err) {
    return {
      sent: false,
      provider: "apps_script",
      reason:
        err instanceof Error
          ? err.message
          : "Network error sending email via Apps Script",
    };
  }
}

async function sendViaAppsScript(
  payload: EmailPayload
): Promise<SendEmailResult> {
  const endpoints = getAppsScriptEndpoints();
  if (endpoints.length === 0) {
    return {
      sent: false,
      provider: "apps_script",
      reason: "HKN_MAILER_WEBHOOK_URL or HKN_MAILER_WEBHOOK_SECRET not configured",
    };
  }

  let lastResult: SendEmailResult = {
    sent: false,
    provider: "apps_script",
    reason: "All Apps Script webhooks failed",
  };
  for (const ep of endpoints) {
    const result = await sendViaSingleAppsScript(ep.url, ep.secret, payload);
    if (result.sent) return result;
    lastResult = result;
  }
  return lastResult;
}

async function sendViaResend(payload: EmailPayload): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !fromEmail) {
    return {
      sent: false,
      provider: "resend",
      reason: "RESEND_API_KEY or RESEND_FROM_EMAIL not configured",
    };
  }

  const to = normalizeAddressList(payload.to);
  const cc = normalizeAddressList(payload.cc);
  const bcc = normalizeAddressList(payload.bcc);

  if (to.length === 0) {
    return {
      sent: false,
      provider: "resend",
      reason: "At least one recipient is required",
    };
  }

  const body: Record<string, unknown> = {
    from: formatFromAddress(fromEmail, payload.senderName),
    to,
    subject: payload.subject,
    text: payload.text,
    reply_to: payload.replyTo ?? DEFAULT_REPLY_TO,
  };
  if (payload.html) body.html = payload.html;
  if (cc.length > 0) body.cc = cc;
  if (bcc.length > 0) body.bcc = bcc;

  try {
    const res = await fetch(RESEND_API_URL, {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      let detail = `Resend API responded with HTTP ${res.status}`;
      try {
        const parsed = (await res.json()) as { message?: string; name?: string };
        if (parsed.message) {
          detail = `Resend API (${res.status}): ${parsed.message}`;
        }
      } catch {
        // Keep HTTP status fallback
      }
      return {
        sent: false,
        provider: "resend",
        reason: detail,
      };
    }

    return {
      sent: true,
      provider: "resend",
    };
  } catch (err) {
    return {
      sent: false,
      provider: "resend",
      reason:
        err instanceof Error
          ? err.message
          : "Network error sending email via Resend",
    };
  }
}

/**
 * General-purpose, multi-provider chapter email helper.
 *
 * Supported transports (configured via server-only environment variables):
 *  - Resend API: `RESEND_API_KEY` + `RESEND_FROM_EMAIL` (scales past Google's 1,500/day quota)
 *  - Google Apps Script Web App (`docs/HKN_MAILER_APPS_SCRIPT.gs`):
 *    `HKN_MAILER_WEBHOOK_URL` + `HKN_MAILER_WEBHOOK_SECRET` (1,500 recipients/day on Google Workspace)
 *
 * Optional `HKN_MAILER_PROVIDER` (`auto` | `resend` | `apps_script`):
 *  - `auto` (default): prefers Resend when configured, otherwise Apps Script.
 *  - When both are configured, automatically falls back to the secondary transport
 *    if the primary transport fails (e.g., Google MailApp daily quota exceeded).
 */
export async function sendEmail(payload: EmailPayload): Promise<SendEmailResult> {
  const providers = getProviderOrder();

  if (providers.length === 0) {
    return {
      sent: false,
      provider: "none",
      reason:
        "No email provider configured. Set HKN_MAILER_WEBHOOK_URL & HKN_MAILER_WEBHOOK_SECRET (Apps Script) or RESEND_API_KEY & RESEND_FROM_EMAIL (Resend).",
    };
  }

  let lastResult: SendEmailResult | null = null;
  for (const provider of providers) {
    const result =
      provider === "resend"
        ? await sendViaResend(payload)
        : await sendViaAppsScript(payload);

    if (result.sent) {
      return result;
    }
    lastResult = result;
  }

  return (
    lastResult ?? {
      sent: false,
      provider: "none",
      reason: "Email delivery failed across configured providers",
    }
  );
}
