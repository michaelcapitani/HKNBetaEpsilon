import { createServiceRoleClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/mailer";
import { escapeEmailHtml } from "@/lib/email/templates";
import { isValidEmailFormat } from "@/lib/auth/policy";
import { getSiteUrl } from "@/lib/seo/site-url";

export type SiteFeedbackCategory = "bug" | "feedback" | "feature";

export interface SiteFeedbackNotificationInput {
  id?: string;
  category: SiteFeedbackCategory;
  message: string;
  pageUrl: string | null;
  submitterName: string | null;
  submitterEmail: string | null;
  createdAt?: string;
}

export function formatFeedbackCategoryLabel(
  category: SiteFeedbackCategory
): string {
  switch (category) {
    case "bug":
      return "Bug Report";
    case "feature":
      return "Feature Request";
    default:
      return "Website Feedback";
  }
}

function formatDetroitTimestamp(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    timeZone: "America/Detroit",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function buildInstantFeedbackEmail(
  item: SiteFeedbackNotificationInput
): {
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
} {
  const categoryLabel = formatFeedbackCategoryLabel(item.category);
  const createdAt = item.createdAt ?? new Date().toISOString();
  const timestamp = formatDetroitTimestamp(createdAt);
  const who =
    [item.submitterName, item.submitterEmail].filter(Boolean).join(" · ") ||
    "Anonymous";
  const adminUrl = `${getSiteUrl()}/admin/feedback`;

  const subject = `[IEEE-HKN] New ${categoryLabel}${
    item.pageUrl ? ` (${item.pageUrl})` : ""
  }`;

  const textLines: string[] = [
    "IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter",
    `New ${categoryLabel} Submitted`,
    "",
    `Submitted: ${timestamp} ET`,
    `From: ${who}`,
  ];
  if (item.pageUrl) {
    textLines.push(`Page: ${item.pageUrl}`);
  }
  textLines.push("", item.message, "", `Review in Officer Console: ${adminUrl}`);

  const badgeColor =
    item.category === "bug"
      ? "#BA0C2F"
      : item.category === "feature"
        ? "#00629B"
        : "#002855";

  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:680px;margin:0 auto;color:#0F172A;">
      <div style="background:#002855;color:#FFFFFF;padding:18px 20px;border-bottom:4px solid #FFC72C;">
        <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#FFC72C;font-weight:700;">
          IEEE-Eta Kappa Nu · Beta Epsilon Chapter
        </div>
        <h1 style="margin:6px 0 0;font-size:20px;font-weight:600;">
          New ${escapeEmailHtml(categoryLabel)}
        </h1>
      </div>
      <div style="padding:18px 20px;background:#F8FAFC;">
        <div style="border:1px solid #CBD5E1;padding:14px 16px;background:#FFFFFF;">
          <div style="font-size:12px;margin-bottom:8px;">
            <span style="display:inline-block;background:${badgeColor};color:#FFFFFF;padding:2px 8px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;">
              ${escapeEmailHtml(categoryLabel)}
            </span>
            <span style="color:#475569;margin-left:8px;">${escapeEmailHtml(timestamp)} ET</span>
          </div>
          <div style="font-size:13px;color:#334155;margin-bottom:10px;">
            <strong>From:</strong> ${escapeEmailHtml(who)}${
              item.pageUrl
                ? ` &nbsp;|&nbsp; <strong>Page:</strong> ${escapeEmailHtml(item.pageUrl)}`
                : ""
            }
          </div>
          <div style="font-size:14px;color:#0F172A;white-space:pre-wrap;line-height:1.5;">
            ${escapeEmailHtml(item.message)}
          </div>
        </div>
        <p style="margin:16px 0 0;font-size:13px;color:#475569;">
          <a href="${escapeEmailHtml(adminUrl)}" style="color:#00629B;font-weight:600;text-decoration:underline;">
            Open Feedback &amp; Issues in Officer Console
          </a>
        </p>
      </div>
    </div>
  `;

  const replyTo =
    item.submitterEmail && isValidEmailFormat(item.submitterEmail)
      ? item.submitterEmail
      : undefined;

  return {
    subject,
    text: textLines.join("\n"),
    html,
    replyTo,
  };
}

/**
 * Immediately emails all website administrators (`profiles.is_admin = true`)
 * whenever a new site_feedback item is submitted, and stamps `emailed_at`.
 * Never throws so user submissions still succeed if email delivery fails.
 */
export async function notifyAdminsOfNewFeedback(
  item: SiteFeedbackNotificationInput
): Promise<{ sent: boolean; reason?: string }> {
  try {
    const supabase = createServiceRoleClient();
    if (!supabase) {
      return { sent: false, reason: "Supabase service role not configured" };
    }

    const { data: admins, error: adminError } = await supabase
      .from("profiles")
      .select("email")
      .eq("is_admin", true);

    if (adminError) {
      console.error("[feedback-notification] failed to load admins:", adminError);
      return { sent: false, reason: "Failed to query admin recipients" };
    }

    const adminEmails = Array.from(
      new Set(
        (admins ?? [])
          .map((a) =>
            typeof a.email === "string" ? a.email.trim().toLowerCase() : ""
          )
          .filter((e) => e && isValidEmailFormat(e))
      )
    );

    if (adminEmails.length === 0) {
      return { sent: false, reason: "No admin email recipients found" };
    }

    const { subject, text, html, replyTo } = buildInstantFeedbackEmail(item);
    const emailResult = await sendEmail({
      to: adminEmails,
      subject,
      text,
      html,
      replyTo,
    });

    if (!emailResult.sent) {
      console.error(
        "[feedback-notification] email send failed:",
        emailResult.reason
      );
      return { sent: false, reason: emailResult.reason };
    }

    if (item.id) {
      const { error: stampError } = await supabase
        .from("site_feedback")
        .update({ emailed_at: new Date().toISOString() })
        .eq("id", item.id);

      if (stampError) {
        console.error(
          "[feedback-notification] failed to stamp emailed_at:",
          stampError
        );
      }
    }

    return { sent: true };
  } catch (err) {
    console.error("[feedback-notification] unexpected error:", err);
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Unexpected error",
    };
  }
}
