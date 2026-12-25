"use client";

import * as React from "react";
import Link from "next/link";
import { Bug, CheckCircle2, Lightbulb, MessageSquare } from "lucide-react";
import {
  submitSiteFeedbackAction,
  type FeedbackCategory,
  type SubmitFeedbackResult,
} from "@/app/feedback/actions";

interface FeedbackFormClientProps {
  initialCategory?: FeedbackCategory;
  initialPageUrl?: string;
  initialName?: string;
  initialEmail?: string;
  isSignedIn: boolean;
}

const CATEGORY_OPTIONS: ReadonlyArray<{
  value: FeedbackCategory;
  label: string;
  description: string;
  Icon: typeof Bug;
}> = [
  {
    value: "bug",
    label: "Bug Report",
    description: "Something is broken, displaying incorrectly, or erroring.",
    Icon: Bug,
  },
  {
    value: "feedback",
    label: "General Feedback",
    description: "Comments on site usability, content, or clarity.",
    Icon: MessageSquare,
  },
  {
    value: "feature",
    label: "Feature Request",
    description: "Ideas for new tools, pages, or workflow improvements.",
    Icon: Lightbulb,
  },
];

export function FeedbackFormClient({
  initialCategory = "bug",
  initialPageUrl = "",
  initialName = "",
  initialEmail = "",
  isSignedIn,
}: FeedbackFormClientProps) {
  const [state, formAction, isPending] = React.useActionState<
    SubmitFeedbackResult | null,
    FormData
  >(submitSiteFeedbackAction, null);

  const [category, setCategory] = React.useState<FeedbackCategory>(initialCategory);
  const [message, setMessage] = React.useState("");
  const [pageUrl, setPageUrl] = React.useState(initialPageUrl);
  const [submitterName, setSubmitterName] = React.useState(initialName);
  const [submitterEmail, setSubmitterEmail] = React.useState(initialEmail);
  const [dismissedSuccess, setDismissedSuccess] = React.useState(false);

  // If no explicit ?from= was passed, gently pre-fill from same-origin referrer.
  React.useEffect(() => {
    if (initialPageUrl || typeof window === "undefined") return;
    try {
      if (document.referrer) {
        const ref = new URL(document.referrer);
        if (ref.origin === window.location.origin && ref.pathname !== "/feedback") {
          setPageUrl(`${ref.pathname}${ref.search}`);
        }
      }
    } catch {
      // Ignore invalid referrer
    }
  }, [initialPageUrl]);

  React.useEffect(() => {
    if (state?.ok) {
      setDismissedSuccess(false);
    }
  }, [state]);

  const showSuccess = Boolean(state?.ok && !dismissedSuccess);

  if (showSuccess) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="border p-6 sm:p-8 space-y-5"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-0.5 h-6 w-6 shrink-0 text-[#00629B] dark:text-[#44C8F5]"
            aria-hidden="true"
          />
          <div className="space-y-1.5">
            <h2 className="font-editorial text-2xl font-normal">
              Feedback Received
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
              {state?.message}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setMessage("");
              setDismissedSuccess(true);
            }}
            className="inline-flex min-h-[44px] items-center border px-4 py-2 font-tech text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[#002855] hover:text-white"
            style={{ borderColor: "var(--border-rule)" }}
          >
            Submit Another Item
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 py-2 font-tech text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
          >
            Return to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      noValidate
      className="border p-6 sm:p-8 space-y-6"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
      }}
    >
      {/* Honeypot field hidden from assistive tech and visual users */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="company_website">Website</label>
        <input
          id="company_website"
          name="company_website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      {state && !state.ok && (
        <div
          role="alert"
          className="border-l-4 border-[#BA0C2F] bg-[#BA0C2F]/10 px-4 py-3 text-sm text-[#BA0C2F] dark:border-[#F06A78] dark:text-[#F06A78]"
        >
          {state.message}
        </div>
      )}

      <fieldset className="space-y-3">
        <legend className="font-tech text-xs font-bold uppercase tracking-wider">
          Category <span className="text-[#BA0C2F] dark:text-[#F06A78]">*</span>
        </legend>
        <input type="hidden" name="category" value={category} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {CATEGORY_OPTIONS.map(({ value, label, description, Icon }) => {
            const selected = category === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setCategory(value)}
                className={`flex min-h-[44px] flex-col items-start gap-1.5 border p-4 text-left transition-colors ${
                  selected
                    ? "border-[#002855] bg-[#002855] text-white dark:border-[#FFC72C] dark:bg-[#002855]"
                    : "hover:border-[#00629B]"
                }`}
                style={
                  selected
                    ? undefined
                    : {
                        borderColor: "var(--border-rule)",
                        backgroundColor: "var(--bg-canvas)",
                      }
                }
              >
                <div className="flex items-center gap-2 font-ui text-sm font-semibold">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      selected ? "text-[#FFC72C]" : "text-[#00629B] dark:text-[#44C8F5]"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    selected ? "text-slate-200" : ""
                  }`}
                  style={selected ? undefined : { color: "var(--text-muted)" }}
                >
                  {description}
                </p>
              </button>
            );
          })}
        </div>
        {state?.fieldErrors?.category && (
          <p className="text-xs text-[#BA0C2F] dark:text-[#F06A78]">
            {state.fieldErrors.category}
          </p>
        )}
      </fieldset>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="feedback-message"
            className="font-tech text-xs font-bold uppercase tracking-wider"
          >
            Details <span className="text-[#BA0C2F] dark:text-[#F06A78]">*</span>
          </label>
          <span
            className="font-tech text-xs tabular-nums"
            style={{ color: "var(--text-muted)" }}
          >
            {message.length} / 3000
          </span>
        </div>
        <textarea
          id="feedback-message"
          name="message"
          required
          rows={6}
          maxLength={3000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={Boolean(state?.fieldErrors?.message)}
          aria-describedby={
            state?.fieldErrors?.message ? "feedback-message-error" : "feedback-message-help"
          }
          placeholder={
            category === "bug"
              ? "What happened, what did you expect to happen, and what device/browser were you using?"
              : category === "feature"
                ? "Describe the improvement or feature you would like to see."
                : "Share your thoughts or suggestions for the Beta Epsilon website."
          }
          className="w-full border px-3.5 py-3 text-sm leading-relaxed"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-canvas)",
            color: "var(--text-primary)",
          }}
        />
        {state?.fieldErrors?.message ? (
          <p
            id="feedback-message-error"
            className="text-xs text-[#BA0C2F] dark:text-[#F06A78]"
          >
            {state.fieldErrors.message}
          </p>
        ) : (
          <p
            id="feedback-message-help"
            className="text-xs"
            style={{ color: "var(--text-muted)" }}
          >
            Please do not include passwords or sensitive personal information.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="feedback-page-url"
          className="block font-tech text-xs font-bold uppercase tracking-wider"
        >
          Page URL <span className="font-normal opacity-75">(Optional)</span>
        </label>
        <input
          id="feedback-page-url"
          name="page_url"
          type="text"
          maxLength={500}
          value={pageUrl}
          onChange={(e) => setPageUrl(e.target.value)}
          aria-invalid={Boolean(state?.fieldErrors?.page_url)}
          placeholder="/tutoring or https://hkn.eecs.umich.edu/events"
          className="min-h-[44px] w-full border px-3.5 py-2 text-sm"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-canvas)",
            color: "var(--text-primary)",
          }}
        />
        {state?.fieldErrors?.page_url && (
          <p className="text-xs text-[#BA0C2F] dark:text-[#F06A78]">
            {state.fieldErrors.page_url}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label
            htmlFor="feedback-name"
            className="block font-tech text-xs font-bold uppercase tracking-wider"
          >
            Your Name <span className="font-normal opacity-75">(Optional)</span>
          </label>
          <input
            id="feedback-name"
            name="submitter_name"
            type="text"
            maxLength={120}
            autoComplete="name"
            value={submitterName}
            onChange={(e) => setSubmitterName(e.target.value)}
            placeholder="Alex Rivera"
            className="min-h-[44px] w-full border px-3.5 py-2 text-sm"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
              color: "var(--text-primary)",
            }}
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="feedback-email"
            className="block font-tech text-xs font-bold uppercase tracking-wider"
          >
            Email <span className="font-normal opacity-75">(Optional, for follow-up)</span>
          </label>
          <input
            id="feedback-email"
            name="submitter_email"
            type="email"
            maxLength={254}
            autoComplete="email"
            value={submitterEmail}
            onChange={(e) => setSubmitterEmail(e.target.value)}
            aria-invalid={Boolean(state?.fieldErrors?.submitter_email)}
            placeholder="uniqname@umich.edu"
            className="min-h-[44px] w-full border px-3.5 py-2 text-sm"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
              color: "var(--text-primary)",
            }}
          />
          {state?.fieldErrors?.submitter_email && (
            <p className="text-xs text-[#BA0C2F] dark:text-[#F06A78]">
              {state.fieldErrors.submitter_email}
            </p>
          )}
        </div>
      </div>

      {isSignedIn && (
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          Pre-filled from your signed-in IEEE-HKN profile. You may edit or clear your
          name and email if you prefer.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-5" style={{ borderColor: "var(--border-rule)" }}>
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          Sent immediately to IEEE-HKN Beta Epsilon website administrators.
        </p>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] items-center justify-center bg-[#002855] px-6 py-2.5 font-tech text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-60"
        >
          {isPending ? "Submitting…" : "Submit Feedback"}
        </button>
      </div>
    </form>
  );
}
