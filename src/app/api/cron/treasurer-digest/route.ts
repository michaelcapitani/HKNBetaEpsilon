import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/mailer";
import { escapeEmailHtml, getPortalBaseUrl } from "@/lib/email/templates";
import { isValidEmailFormat } from "@/lib/auth/policy";
import { getFinanceDashboardData } from "@/lib/finance/queries";
import {
  formatCents,
  PAYMENT_METHOD_LABELS,
  type EventFinanceRow,
  type ReimbursementRequestRow,
} from "@/lib/finance/types";

export const dynamic = "force-dynamic";

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function formatDateEt(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    timeZone: "America/Detroit",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function buildTreasurerDigestEmail(params: {
  semesterName: string;
  pendingReimbursements: ReimbursementRequestRow[];
  unconfirmedPastEvents: EventFinanceRow[];
  confirmedRevenueCents: number;
  confirmedExpenseCents: number;
  dbCafeRevenueCents: number;
}): { subject: string; text: string; html: string } {
  const {
    semesterName,
    pendingReimbursements,
    unconfirmedPastEvents,
    confirmedRevenueCents,
    confirmedExpenseCents,
    dbCafeRevenueCents,
  } = params;

  const netCents = confirmedRevenueCents - confirmedExpenseCents;
  const pendingTotalCents = pendingReimbursements.reduce(
    (sum, r) => sum + r.amount_cents,
    0
  );

  const subject = `[IEEE-HKN Treasury] Weekly Finance Digest — ${pendingReimbursements.length} pending reimbursement${
    pendingReimbursements.length === 1 ? "" : "s"
  }, ${unconfirmedPastEvents.length} unconfirmed event${
    unconfirmedPastEvents.length === 1 ? "" : "s"
  }`;

  const textLines: string[] = [
    "IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter",
    `Weekly Treasury & Finance Digest (${semesterName})`,
    "",
    "=== Semester P&L Snapshot ===",
    `Confirmed Revenue (incl. dB Cafe POS): ${formatCents(confirmedRevenueCents)}`,
    `  - dB Cafe POS Net Sales: ${formatCents(dbCafeRevenueCents)}`,
    `Confirmed Costs: ${formatCents(confirmedExpenseCents)}`,
    `Net Profit / Loss: ${formatCents(netCents)}`,
    "",
    `=== Pending Reimbursements (${pendingReimbursements.length} · ${formatCents(pendingTotalCents)}) ===`,
  ];

  if (pendingReimbursements.length === 0) {
    textLines.push("No new pending reimbursements.");
  } else {
    for (const [i, r] of pendingReimbursements.entries()) {
      const who = r.requester_name || r.requester_email || "HKN Member";
      textLines.push(
        `${i + 1}. ${r.title} — ${formatCents(r.amount_cents)} (${r.category})`
      );
      textLines.push(
        `   Requester: ${who} | Method: ${PAYMENT_METHOD_LABELS[r.payment_method]}${
          r.payment_handle ? ` (${r.payment_handle})` : ""
        } | Purchased: ${r.purchase_date}`
      );
      if (r.event_title) textLines.push(`   Event: ${r.event_title}`);
    }
  }

  textLines.push("");
  textLines.push(
    `=== Past Events Needing Financial Confirmation (${unconfirmedPastEvents.length}) ===`
  );
  if (unconfirmedPastEvents.length === 0) {
    textLines.push("All past events with expected financials are confirmed.");
  } else {
    for (const [i, e] of unconfirmedPastEvents.entries()) {
      textLines.push(
        `${i + 1}. ${e.title} (ended ${formatDateEt(e.latest_end_time)}) — Expected Rev ${formatCents(
          e.expected_revenue_cents
        )} / Cost ${formatCents(e.expected_cost_cents)}`
      );
    }
  }

  const financeUrl = `${getPortalBaseUrl()}/admin/finance`;
  textLines.push("");
  textLines.push(`Review and approve in the Admin Console: ${financeUrl}`);

  const reimbHtml =
    pendingReimbursements.length === 0
      ? `<p style="font-size:13px;color:#475569;">No pending reimbursement requests awaiting review.</p>`
      : pendingReimbursements
          .map(
            (r) => `
          <div style="border:1px solid #CBD5E1;padding:12px 14px;margin-bottom:10px;background:#FFFFFF;">
            <div style="font-size:14px;font-weight:700;color:#0F172A;">
              ${escapeEmailHtml(r.title)} — <span style="color:#002855;">${escapeEmailHtml(formatCents(r.amount_cents))}</span>
            </div>
            <div style="font-size:12px;color:#475569;margin-top:4px;">
              ${escapeEmailHtml(r.category)} · ${escapeEmailHtml(
                r.requester_name || r.requester_email || "HKN Member"
              )} · ${escapeEmailHtml(PAYMENT_METHOD_LABELS[r.payment_method])}${
                r.payment_handle ? ` (${escapeEmailHtml(r.payment_handle)})` : ""
              } · Purchased ${escapeEmailHtml(r.purchase_date)}
            </div>
            ${
              r.event_title
                ? `<div style="font-size:12px;color:#334155;margin-top:3px;">Event: ${escapeEmailHtml(
                    r.event_title
                  )}</div>`
                : ""
            }
          </div>`
          )
          .join("");

  const eventsHtml =
    unconfirmedPastEvents.length === 0
      ? `<p style="font-size:13px;color:#475569;">All past events with expected financials have been confirmed.</p>`
      : unconfirmedPastEvents
          .map(
            (e) => `
          <div style="border:1px solid #CBD5E1;padding:10px 14px;margin-bottom:8px;background:#FFFFFF;font-size:13px;">
            <strong>${escapeEmailHtml(e.title)}</strong>
            <span style="color:#475569;"> · Ended ${escapeEmailHtml(formatDateEt(e.latest_end_time))}</span><br/>
            Expected Revenue: ${escapeEmailHtml(
              formatCents(e.expected_revenue_cents)
            )} &nbsp;|&nbsp; Expected Cost: ${escapeEmailHtml(
              formatCents(e.expected_cost_cents)
            )}
          </div>`
          )
          .join("");

  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:680px;margin:0 auto;color:#0F172A;">
      <div style="background:#002855;color:#FFFFFF;padding:18px 20px;border-bottom:4px solid #FFC72C;">
        <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#FFC72C;font-weight:700;">
          IEEE-Eta Kappa Nu · Beta Epsilon Treasury
        </div>
        <h1 style="margin:6px 0 0;font-size:20px;font-weight:600;">
          Weekly Finance Digest (${escapeEmailHtml(semesterName)})
        </h1>
      </div>
      <div style="padding:18px 20px;background:#F8FAFC;">
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;background:#FFFFFF;border:1px solid #CBD5E1;">
          <tr>
            <td style="padding:10px 12px;border-right:1px solid #E2E8F0;">
              <div style="font-size:11px;text-transform:uppercase;color:#475569;">Confirmed Revenue</div>
              <div style="font-size:18px;font-weight:700;color:#002855;">${escapeEmailHtml(
                formatCents(confirmedRevenueCents)
              )}</div>
              <div style="font-size:11px;color:#64748B;">incl. dB Cafe ${escapeEmailHtml(
                formatCents(dbCafeRevenueCents)
              )}</div>
            </td>
            <td style="padding:10px 12px;border-right:1px solid #E2E8F0;">
              <div style="font-size:11px;text-transform:uppercase;color:#475569;">Confirmed Costs</div>
              <div style="font-size:18px;font-weight:700;color:#BA0C2F;">${escapeEmailHtml(
                formatCents(confirmedExpenseCents)
              )}</div>
            </td>
            <td style="padding:10px 12px;">
              <div style="font-size:11px;text-transform:uppercase;color:#475569;">Net P&amp;L</div>
              <div style="font-size:18px;font-weight:700;color:${
                netCents >= 0 ? "#00629B" : "#BA0C2F"
              };">${escapeEmailHtml(formatCents(netCents))}</div>
            </td>
          </tr>
        </table>

        <h2 style="font-size:15px;margin:0 0 10px;color:#002855;">
          Pending Reimbursements (${pendingReimbursements.length} · ${escapeEmailHtml(
            formatCents(pendingTotalCents)
          )})
        </h2>
        ${reimbHtml}

        <h2 style="font-size:15px;margin:18px 0 10px;color:#002855;">
          Past Events Awaiting Financial Confirmation (${unconfirmedPastEvents.length})
        </h2>
        ${eventsHtml}

        <div style="margin:24px 0 4px 0;">
          <a href="${escapeEmailHtml(
            financeUrl
          )}" style="display:inline-block;background-color:#002855;color:#FFFFFF;text-decoration:none;font-family:Arial,sans-serif;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;padding:12px 22px;border-bottom:3px solid #FFC72C;">
            Open Admin Finance Console
          </a>
        </div>
      </div>
    </div>
  `;

  return { subject, text: textLines.join("\n"), html };
}

/**
 * Weekly Vercel Cron Treasurer digest endpoint (`vercel.json`: Mondays at 14:00 UTC).
 * Emails Treasurers (`officer_title ilike '%treasurer%'`) and website admins (`is_admin = true`)
 * a summary of pending reimbursements, unconfirmed past events, and semester P&L,
 * then stamps `emailed_at` on the un-emailed pending reimbursements included in the digest.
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

  let dashboard;
  try {
    dashboard = await getFinanceDashboardData();
  } catch (err) {
    console.error("[treasurer-digest] failed to load finance dashboard:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load finance dashboard data" },
      { status: 500 }
    );
  }
  const nowMs = Date.now();

  const pendingReimbursements = dashboard.reimbursements.filter(
    (r) => r.status === "submitted"
  );
  const unemailedPendingIds = pendingReimbursements
    .filter((r) => !r.emailed_at)
    .map((r) => r.id);

  const unconfirmedPastEvents = dashboard.events.filter((e) => {
    if (e.finance_confirmed_at) return false;
    const hasExpected =
      e.expected_revenue_cents > 0 || e.expected_cost_cents > 0;
    if (!hasExpected) return false;
    if (!e.latest_end_time) return false;
    return new Date(e.latest_end_time).getTime() < nowMs;
  });

  const checkedAt = new Date().toISOString();

  // Only send the digest if there is actionable pending work (new un-emailed reimbursements or unconfirmed past events).
  if (unemailedPendingIds.length === 0 && unconfirmedPastEvents.length === 0) {
    return NextResponse.json({
      ok: true,
      emailed: false,
      pendingReimbursementsCount: pendingReimbursements.length,
      unconfirmedPastEventsCount: 0,
      checkedAt,
    });
  }

  const { data: recipients, error: recipientError } = await supabase
    .from("profiles")
    .select("email")
    .or("is_admin.eq.true,and(is_officer.eq.true,officer_title.ilike.%treasurer%)");

  if (recipientError) {
    return NextResponse.json(
      { ok: false, error: "Failed to query Treasurer/Admin recipients" },
      { status: 500 }
    );
  }

  const recipientEmails = Array.from(
    new Set(
      (recipients ?? [])
        .map((p) => (typeof p.email === "string" ? p.email.trim().toLowerCase() : ""))
        .filter((e) => e && isValidEmailFormat(e))
    )
  );

  if (recipientEmails.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: "No Treasurer or Admin email recipients found",
        checkedAt,
      },
      { status: 500 }
    );
  }

  const confirmedTx = dashboard.transactions.filter(
    (t) => t.status === "confirmed"
  );
  const manualConfirmedRevenue = confirmedTx
    .filter((t) => t.tx_type === "revenue" && t.source !== "db_cafe")
    .reduce((sum, t) => sum + t.amount_cents, 0);
  const confirmedRevenueCents =
    manualConfirmedRevenue + dashboard.dbCafeRollup.netRevenueCents;
  const confirmedExpenseCents = confirmedTx
    .filter((t) => t.tx_type === "expense")
    .reduce((sum, t) => sum + t.amount_cents, 0);

  const { subject, text, html } = buildTreasurerDigestEmail({
    semesterName: dashboard.activeSemester?.name ?? "Current Semester",
    pendingReimbursements,
    unconfirmedPastEvents,
    confirmedRevenueCents,
    confirmedExpenseCents,
    dbCafeRevenueCents: dashboard.dbCafeRollup.netRevenueCents,
  });

  const emailResult = await sendEmail({
    to: recipientEmails,
    subject,
    text,
    html,
  });

  if (!emailResult.sent) {
    return NextResponse.json(
      {
        ok: false,
        emailed: false,
        reason: emailResult.reason ?? "Failed to send Treasurer digest email",
        checkedAt,
      },
      { status: 502 }
    );
  }

  const emailedAt = new Date().toISOString();
  if (unemailedPendingIds.length > 0) {
    const { error: stampError } = await supabase
      .from("reimbursement_requests")
      .update({ emailed_at: emailedAt })
      .in("id", unemailedPendingIds);

    if (stampError) {
      return NextResponse.json(
        {
          ok: false,
          emailed: true,
          error: "Digest sent, but failed to stamp emailed_at on reimbursements",
          checkedAt,
        },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    ok: true,
    emailed: true,
    stampedReimbursementCount: unemailedPendingIds.length,
    pendingReimbursementsCount: pendingReimbursements.length,
    unconfirmedPastEventsCount: unconfirmedPastEvents.length,
    recipientCount: recipientEmails.length,
    emailedAt,
  });
}
