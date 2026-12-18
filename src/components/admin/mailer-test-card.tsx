"use client";

import * as React from "react";
import { CheckCircle2, Mail, XCircle } from "lucide-react";
import { StatusLabel } from "@/components/ui/status-label";
import { sendTestEmailAction } from "@/app/admin/email-actions";

interface MailerTestCardProps {
  configured: boolean;
  defaultRecipient: string;
  providerLabel?: string;
  dailyLimitLabel?: string;
}

export function MailerTestCard({
  configured,
  defaultRecipient,
  providerLabel,
  dailyLimitLabel,
}: MailerTestCardProps) {
  const [recipient, setRecipient] = React.useState(defaultRecipient);
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  function handleSend(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await sendTestEmailAction(recipient);
      setBanner(res);
    });
  }

  return (
    <div
      className="border p-5 space-y-4"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
          <Mail className="h-4 w-4" aria-hidden="true" />
          <span>
            Chapter Emailer ({providerLabel ?? "Apps Script / Resend"})
          </span>
        </div>
        <StatusLabel
          tone={configured ? "approved" : "pending"}
          label={configured ? "Configured" : "Env Vars Missing"}
        />
      </div>

      <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
        Powers election nomination alerts, electee onboarding emails,
        announcements, and chapter notifications via{" "}
        <code className="font-tech">HKN_MAILER_WEBHOOK_URL</code> &amp;{" "}
        <code className="font-tech">HKN_MAILER_WEBHOOK_SECRET</code> (Google
        Workspace: 1,500 recipients/day) or{" "}
        <code className="font-tech">RESEND_API_KEY</code> &amp;{" "}
        <code className="font-tech">RESEND_FROM_EMAIL</code> (scales past
        1,500/day).{dailyLimitLabel ? ` ${dailyLimitLabel}.` : ""}
      </p>

      {banner && (
        <div
          role="status"
          className="flex items-center gap-2 border-l-4 px-3 py-2 text-xs"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: banner.ok
              ? "var(--status-approved)"
              : "var(--brand-scarlet)",
          }}
        >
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
      )}

      <form
        onSubmit={handleSend}
        className="flex flex-col gap-3 sm:flex-row sm:items-center"
      >
        <input
          type="email"
          required
          value={recipient}
          onChange={(e) => setRecipient(e.target.value)}
          aria-label="Test email recipient"
          placeholder="recipient@umich.edu"
          className="min-h-[44px] flex-1 max-w-sm border px-3 text-sm"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-rule)",
          }}
        />
        <button
          type="submit"
          disabled={isPending || !configured}
          className="inline-flex min-h-[44px] items-center px-5 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
          style={{
            backgroundColor: "#002855",
            borderBottom: "3px solid #FFC72C",
          }}
        >
          {isPending ? "Sending..." : "Send Test Email"}
        </button>
      </form>
    </div>
  );
}
