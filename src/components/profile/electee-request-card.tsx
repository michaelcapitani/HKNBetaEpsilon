"use client";

import * as React from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import type { UserProfile } from "@/lib/auth/policy";
import type { ElecteeRequestRow } from "@/lib/members/types";
import { StatusLabel } from "@/components/ui/status-label";
import { submitElecteeRequestAction } from "@/app/profile/actions";

interface ElecteeRequestCardProps {
  profile: UserProfile;
  latestRequest: ElecteeRequestRow | null;
}

export function ElecteeRequestCard({
  profile,
  latestRequest,
}: ElecteeRequestCardProps) {
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [submittedPending, setSubmittedPending] = React.useState(
    latestRequest?.status === "pending"
  );
  const [isPending, startTransition] = React.useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const res = await submitElecteeRequestAction(formData);
      setBanner(res);
      if (res.ok) setSubmittedPending(true);
    });
  }

  return (
    <div
      className="border p-6 space-y-4"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <div
            className="font-tech text-xs font-bold uppercase tracking-widest"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Invited to Elect?
          </div>
          <h2 className="font-editorial text-2xl">Request Electee Status</h2>
        </div>
        {submittedPending && <StatusLabel tone="pending" label="Pending Review" />}
        {latestRequest?.status === "rejected" && !submittedPending && (
          <StatusLabel tone="alert" label="Previous Request Declined" />
        )}
      </div>

      <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
        If you received an IEEE-HKN Beta Epsilon invitation email this semester
        but your <code className="font-tech">@umich.edu</code> account has not
        yet been pre-added, submit a quick verification request for the
        membership officers.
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

      {submittedPending ? (
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          Your electee verification request is in the officer queue. Once
          approved, you will be guided through Electee Onboarding on your next
          visit.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <label
                htmlFor="req-full-name"
                className="block font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Full Name *
              </label>
              <input
                id="req-full-name"
                name="full_name"
                type="text"
                required
                defaultValue={profile.full_name}
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="req-major"
                className="block font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Major
              </label>
              <input
                id="req-major"
                name="major"
                type="text"
                defaultValue={profile.major ?? ""}
                placeholder="e.g., EE / CE / CS"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="req-grad-term"
                className="block font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Graduation Term
              </label>
              <input
                id="req-grad-term"
                name="grad_term"
                type="text"
                defaultValue={profile.grad_term ?? ""}
                placeholder="e.g., Spring 2027"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="req-note"
              className="block font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Optional Note for Officers
            </label>
            <input
              id="req-note"
              name="note"
              type="text"
              placeholder="e.g., Attended Fall 2026 First General Meeting"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-[44px] items-center px-5 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
            style={{
              backgroundColor: "#002855",
              borderBottom: "3px solid #FFC72C",
            }}
          >
            {isPending ? "Submitting..." : "Submit Electee Status Request"}
          </button>
        </form>
      )}
    </div>
  );
}
