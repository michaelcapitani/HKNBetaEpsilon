"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, Mail, Send, XCircle } from "lucide-react";
import { StatusLabel } from "@/components/ui/status-label";
import type { MailerConfigSummary } from "@/lib/email/mailer";
import {
  sendTargetedAnnouncementAction,
  type AudienceKey,
} from "@/app/admin/announcements/actions";

interface EventOption {
  id: string;
  title: string;
  registeredCount: number;
}

interface AnnouncementsConsoleProps {
  mailerConfigured: boolean;
  mailerConfig: MailerConfigSummary;
  remainingDailyQuota: number | null;
  callerEmail: string;
  counts: Record<Exclude<AudienceKey, "event_registrants">, number>;
  events: EventOption[];
}

export function AnnouncementsConsole({
  mailerConfigured,
  mailerConfig,
  remainingDailyQuota,
  callerEmail,
  counts,
  events,
}: AnnouncementsConsoleProps) {
  const [audience, setAudience] = React.useState<AudienceKey>("all_hkn");
  const [eventId, setEventId] = React.useState(events[0]?.id ?? "");
  const [subject, setSubject] = React.useState("");
  const [body, setBody] = React.useState("");
  const [ctaLabel, setCtaLabel] = React.useState("");
  const [ctaUrl, setCtaUrl] = React.useState("");
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const estimatedRecipients =
    audience === "event_registrants"
      ? (events.find((e) => e.id === eventId)?.registeredCount ?? 0)
      : counts[audience];

  const estimatedBatches =
    estimatedRecipients > 0
      ? Math.ceil(estimatedRecipients / mailerConfig.batchSize)
      : 0;
  // Google Apps Script counts every recipient in `to` + `bcc` toward the 1,500/day Workspace quota.
  const estimatedQuotaCost = estimatedRecipients + estimatedBatches;
  const exceedsRemainingQuota =
    mailerConfig.activeProvider === "apps_script" &&
    !mailerConfig.fallbackEnabled &&
    typeof remainingDailyQuota === "number" &&
    estimatedQuotaCost > remainingDailyQuota;

  function submitEmail(testOnly: boolean) {
    if (!subject.trim() || !body.trim()) {
      setBanner({
        ok: false,
        message: "Enter both a subject and a message body.",
      });
      return;
    }

    if (
      !testOnly &&
      !window.confirm(
        `Send "${subject.trim()}" via BCC to ${estimatedRecipients} recipient(s)?`
      )
    ) {
      return;
    }

    const fd = new FormData();
    fd.set("audience", audience);
    fd.set("event_id", eventId);
    fd.set("subject", subject);
    fd.set("body", body);
    fd.set("cta_label", ctaLabel);
    fd.set("cta_url", ctaUrl);
    fd.set("test_only", testOnly ? "true" : "false");

    startTransition(async () => {
      const res = await sendTargetedAnnouncementAction(fd);
      setBanner(res);
    });
  }

  return (
    <div className="space-y-8">
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-l-4 p-4 text-xs"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: mailerConfigured
            ? "var(--status-approved)"
            : "var(--brand-gold)",
        }}
      >
        <div className="space-y-1">
          <div className="font-tech font-bold uppercase tracking-wider">
            Active Provider: {mailerConfig.activeProviderLabel} · Smart BCC
            Batching ({mailerConfig.batchSize}/batch)
          </div>
          <p style={{ color: "var(--text-secondary)" }}>
            {mailerConfig.dailyLimitLabel}.
            {typeof remainingDailyQuota === "number" && (
              <>
                {" "}
                <strong className="font-tech tabular-nums">
                  {remainingDailyQuota.toLocaleString()} recipients remaining
                  today
                </strong>
                .
              </>
            )}{" "}
            Recipients are placed in BCC so email addresses remain private.
          </p>
        </div>
        <StatusLabel
          tone={mailerConfigured ? "approved" : "pending"}
          label={
            !mailerConfigured
              ? "Mailer Unconfigured"
              : mailerConfig.activeProvider === "resend"
                ? "Resend Live"
                : "Apps Script Live"
          }
        />
      </div>

      {exceedsRemainingQuota && (
        <div
          role="alert"
          className="flex items-start gap-2.5 border-l-4 px-4 py-3 text-xs"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--brand-gold)",
          }}
        >
          <AlertTriangle
            className="h-4 w-4 shrink-0 mt-0.5"
            style={{ color: "var(--brand-gold)" }}
            aria-hidden="true"
          />
          <p style={{ color: "var(--text-secondary)" }}>
            <strong>Quota Warning:</strong> This audience (~
            {estimatedQuotaCost.toLocaleString()} Google MailApp recipient
            credits across {estimatedBatches} batch(es)) exceeds today&apos;s
            remaining Apps Script quota (
            {remainingDailyQuota?.toLocaleString()}). Configure{" "}
            <code className="font-tech">RESEND_API_KEY</code> and{" "}
            <code className="font-tech">RESEND_FROM_EMAIL</code> in Vercel to
            scale past Google Workspace&apos;s 1,500/day limit.
          </p>
        </div>
      )}

      {banner && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 border-l-4 px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: banner.ok
              ? "var(--status-approved)"
              : "var(--brand-scarlet)",
          }}
        >
          <div className="flex items-center gap-2">
            {banner.ok ? (
              <CheckCircle2
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--status-approved)" }}
                aria-hidden="true"
              />
            ) : (
              <XCircle
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--brand-scarlet)" }}
                aria-hidden="true"
              />
            )}
            <span>{banner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="font-tech text-xs font-bold uppercase underline"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-3">
        <div
          className="lg:col-span-2 border p-6 space-y-5"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="ann-audience"
                className="block font-tech text-xs font-bold uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                Target Audience
              </label>
              <div className="relative">
                <select
                  id="ann-audience"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as AudienceKey)}
                  className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="all_hkn">
                    All IEEE-HKN Members ({counts.all_hkn})
                  </option>
                  <option value="electees">
                    All Electees ({counts.electees})
                  </option>
                  <option value="electees_incomplete">
                    Electees Missing Requirements ({counts.electees_incomplete})
                  </option>
                  <option value="actives">
                    All Active Members ({counts.actives})
                  </option>
                  <option value="officers">
                    Officers &amp; Advisors ({counts.officers})
                  </option>
                  <option value="alumni_optin">
                    Opted-In Alumni ({counts.alumni_optin})
                  </option>
                  <option value="event_registrants">
                    Event Registrants (Pick Event)
                  </option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>
            </div>

            {audience === "event_registrants" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="ann-event"
                  className="block font-tech text-xs font-bold uppercase"
                  style={{ color: "var(--text-muted)" }}
                >
                  Select Event
                </label>
                <div className="relative">
                  <select
                    id="ann-event"
                    value={eventId}
                    onChange={(e) => setEventId(e.target.value)}
                    className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {events.map((evt) => (
                      <option key={evt.id} value={evt.id}>
                        {evt.title} ({evt.registeredCount} registered)
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: "var(--text-muted)" }}
                    aria-hidden="true"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ann-subject"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Email Subject *
            </label>
            <input
              id="ann-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Reminder: Fall 2026 Electee Service Hours Due Friday"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ann-body"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Message Body * (blank lines create paragraphs)
            </label>
            <textarea
              id="ann-body"
              rows={7}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={"Hi everyone,\n\nJust a quick reminder about this week's chapter events..."}
              className="w-full border p-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="ann-cta-label"
                className="block font-tech text-xs font-bold uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                Optional Button Label
              </label>
              <input
                id="ann-cta-label"
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="e.g., View Upcoming Shifts"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ann-cta-url"
                className="block font-tech text-xs font-bold uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                Optional Button URL
              </label>
              <input
                id="ann-cta-url"
                type="text"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="https://hkn.eecs.umich.edu/events"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={isPending || !mailerConfigured}
              onClick={() => submitEmail(true)}
              className="inline-flex min-h-[44px] items-center gap-2 border px-4 font-ui text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>Send Test to {callerEmail}</span>
            </button>

            <button
              type="button"
              disabled={isPending || !mailerConfigured || estimatedRecipients === 0}
              onClick={() => submitEmail(false)}
              className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-6 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] tabular-nums disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>
                {isPending
                  ? "Sending..."
                  : `Broadcast to ${estimatedRecipients} Recipient(s)`}
              </span>
            </button>
          </div>
        </div>

        {/* Automated Email Triggers Reference */}
        <aside
          className="border p-5 space-y-4 self-start"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div className="font-tech text-xs font-bold uppercase tracking-wider">
            Active Automated Portal Emails
          </div>
          <ul
            className="space-y-3 text-xs leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            <li>
              <strong>Event RSVP Confirmation:</strong> Sent automatically when
              a member registers or joins a waitlist on <code className="font-tech">/events</code>.
            </li>
            <li>
              <strong>Waitlist Auto-Promotion:</strong> Sent automatically when
              a cancellation frees a seat and promotes the next waitlisted
              member.
            </li>
            <li>
              <strong>Electee Approval Welcome:</strong> Sent automatically when
              an officer approves a student request in <code className="font-tech">/admin/members</code>.
            </li>
            <li>
              <strong>Election Nomination Alerts:</strong> Sent automatically
              when a member is nominated on <code className="font-tech">/elections</code>.
            </li>
          </ul>

          <div
            className="border-t pt-4 space-y-2"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div className="font-tech text-xs font-bold uppercase tracking-wider">
              Scaling Past 1,500 Emails / Day
            </div>
            <p
              className="text-xs leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Google Workspace Apps Script enforces a{" "}
              <strong>1,500 recipients/day</strong> quota across all{" "}
              <code className="font-tech">to</code>,{" "}
              <code className="font-tech">cc</code>, and{" "}
              <code className="font-tech">bcc</code> addresses (each BCC
              recipient counts as 1).
            </p>
            <p
              className="text-xs leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              To scale beyond 1,500/day without code changes, add{" "}
              <code className="font-tech">RESEND_API_KEY</code> and{" "}
              <code className="font-tech">RESEND_FROM_EMAIL</code> in Vercel
              Project Settings. Optionally set{" "}
              <code className="font-tech">HKN_MAILER_PROVIDER=apps_script</code>{" "}
              to keep Apps Script primary with automatic Resend spillover if
              quota runs out.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
