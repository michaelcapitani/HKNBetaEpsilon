import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/mailer";
import { isValidEmailFormat } from "@/lib/auth/policy";

export const dynamic = "force-dynamic";

interface FeedbackRow {
  id: string;
  category: "bug" | "feedback" | "feature";
  message: string;
  page_url: string | null;
  submitter_name: string | null;
  submitter_email: string | null;
  status: string;
  created_at: string;
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatCategoryLabel(category: FeedbackRow["category"]): string {
  switch (category) {
    case "bug":
      return "Bug Report";
    case "feature":
      return "Feature Request";
    default:
      return "General Feedback";
  }
}

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    timeZone: "America/Detroit",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function buildDigestContent(rows: FeedbackRow[]): {
  subject: string;
  text: string;
  html: string;
} {
  const count = rows.length;
  const bugCount = rows.filter((r) => r.category === "bug").length;
  const featureCount = rows.filter((r) => r.category === "feature").length;
  const feedbackCount = rows.filter((r) => r.category === "feedback").length;

  const subject = `[IEEE-HKN] Weekly Website Feedback Digest (${count} new ${
    count === 1 ? "item" : "items"
  })`;

  const textLines: string[] = [
    "IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter",
    "Weekly Website Feedback & Issue Digest",
    "",
    `Summary: ${count} new submission${count === 1 ? "" : "s"} (${bugCount} bug, ${feedbackCount} feedback, ${featureCount} feature).`,
    "",
  ];

  for (const [idx, row] of rows.entries()) {
    const who =
      [row.submitter_name, row.submitter_email].filter(Boolean).join(" · ") ||
      "Anonymous";
    textLines.push(
      `--- #${idx + 1} [${formatCategoryLabel(row.category)}] (${formatTimestamp(row.created_at)} ET) ---`
    );
    textLines.push(`From: ${who}`);
    if (row.page_url) {
      textLines.push(`Page: ${row.page_url}`);
    }
    textLines.push("");
    textLines.push(row.message);
    textLines.push("");
  }

  const htmlItems = rows
    .map((row, idx) => {
      const who =
        [row.submitter_name, row.submitter_email].filter(Boolean).join(" · ") ||
        "Anonymous";
      const badgeColor =
        row.category === "bug"
          ? "#BA0C2F"
          : row.category === "feature"
            ? "#00629B"
            : "#002855";

      return `
        <div style="border:1px solid #CBD5E1;padding:14px 16px;margin-bottom:14px;background:#FFFFFF;">
          <div style="font-size:12px;margin-bottom:6px;">
            <span style="display:inline-block;background:${badgeColor};color:#FFFFFF;padding:2px 8px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;">
              ${escapeHtml(formatCategoryLabel(row.category))}
            </span>
            <span style="color:#475569;margin-left:8px;">#${idx + 1} · ${escapeHtml(
              formatTimestamp(row.created_at)
            )} ET</span>
          </div>
          <div style="font-size:13px;color:#334155;margin-bottom:6px;">
            <strong>From:</strong> ${escapeHtml(who)}${
              row.page_url
                ? ` &nbsp;|&nbsp; <strong>Page:</strong> ${escapeHtml(row.page_url)}`
                : ""
            }
          </div>
          <div style="font-size:14px;color:#0F172A;white-space:pre-wrap;line-height:1.5;">
            ${escapeHtml(row.message)}
          </div>
        </div>
      `;
    })
    .join("");

  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:680px;margin:0 auto;color:#0F172A;">
      <div style="background:#002855;color:#FFFFFF;padding:18px 20px;border-bottom:4px solid #FFC72C;">
        <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#FFC72C;font-weight:700;">
          IEEE-Eta Kappa Nu · Beta Epsilon Chapter
        </div>
        <h1 style="margin:6px 0 0;font-size:20px;font-weight:600;">
          Weekly Website Feedback Digest
        </h1>
      </div>
      <div style="padding:18px 20px;background:#F8FAFC;">
        <p style="margin:0 0 16px;font-size:14px;color:#334155;">
          <strong>${count}</strong> new submission${count === 1 ? "" : "s"} since the last digest
          (${bugCount} bug${bugCount === 1 ? "" : "s"}, ${feedbackCount} general feedback, ${featureCount} feature request${featureCount === 1 ? "" : "s"}).
        </p>
        ${htmlItems}
      </div>
    </div>
  `;

  return { subject, text: textLines.join("\n"), html };
}

/**
 * Weekly Vercel Cron feedback digest endpoint (`vercel.json`: Mondays at 13:00 UTC).
 * Queries un-emailed `public.site_feedback` rows, emails all website admins
 * (`profiles.is_admin = true`), and stamps `emailed_at = now()`.
 * Fails closed in production if CRON_SECRET is unset.
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret && process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Cron not configured" }, { status: 503 });
  }
  if (cronSecret) {
    const authHeader = request.headers.get("authorization") ?? "";
    if (!constantTimeEquals(authHeader, `Bearer ${cronSecret}`)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const supabase = createServiceRoleClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "Supabase service role not configured" },
      { status: 503 }
    );
  }

  const { data: rows, error: fetchError } = await supabase
    .from("site_feedback")
    .select(
      "id, category, message, page_url, submitter_name, submitter_email, status, created_at"
    )
    .is("emailed_at", null)
    .order("created_at", { ascending: true });

  if (fetchError) {
    return NextResponse.json(
      { ok: false, error: "Failed to query site_feedback" },
      { status: 500 }
    );
  }

  const pending = (rows ?? []) as FeedbackRow[];
  const checkedAt = new Date().toISOString();

  if (pending.length === 0) {
    return NextResponse.json({
      ok: true,
      pendingCount: 0,
      emailed: false,
      checkedAt,
    });
  }

  const { data: admins, error: adminError } = await supabase
    .from("profiles")
    .select("email")
    .eq("is_admin", true);

  if (adminError) {
    return NextResponse.json(
      { ok: false, error: "Failed to query admin recipients" },
      { status: 500 }
    );
  }

  const adminEmails = Array.from(
    new Set(
      (admins ?? [])
        .map((a) => (typeof a.email === "string" ? a.email.trim().toLowerCase() : ""))
        .filter((e) => e && isValidEmailFormat(e))
    )
  );

  if (adminEmails.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: "No admin email recipients found",
        pendingCount: pending.length,
        checkedAt,
      },
      { status: 500 }
    );
  }

  const { subject, text, html } = buildDigestContent(pending);
  const emailResult = await sendEmail({
    to: adminEmails,
    subject,
    text,
    html,
  });

  if (!emailResult.sent) {
    return NextResponse.json(
      {
        ok: false,
        emailed: false,
        pendingCount: pending.length,
        reason: emailResult.reason ?? "Failed to send digest email",
        checkedAt,
      },
      { status: 502 }
    );
  }

  const emailedAt = new Date().toISOString();
  const rowIds = pending.map((r) => r.id);
  const { error: updateError } = await supabase
    .from("site_feedback")
    .update({ emailed_at: emailedAt })
    .in("id", rowIds);

  if (updateError) {
    return NextResponse.json(
      {
        ok: false,
        emailed: true,
        pendingCount: pending.length,
        error: "Digest sent, but failed to stamp emailed_at",
        checkedAt,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    emailed: true,
    emailedCount: rowIds.length,
    recipientCount: adminEmails.length,
    emailedAt,
  });
}
