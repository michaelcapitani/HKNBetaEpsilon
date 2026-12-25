"use client";

import * as React from "react";
import { CheckCircle2, Lock, Vote, XCircle } from "lucide-react";
import {
  POLL_ELIGIBILITY_LABELS,
  POLL_TYPE_LABELS,
  type PollOptionRow,
  type PollRow,
  type PollTallySummary,
} from "@/lib/elections/types";
import { StatusLabel } from "@/components/ui/status-label";
import { castPollBallotAction } from "@/app/elections/actions";

export interface PollViewItem {
  poll: PollRow;
  options: PollOptionRow[];
  hasVoted: boolean;
  isEligible: boolean;
  tally: PollTallySummary | null;
}

interface PollsBoardClientProps {
  items: PollViewItem[];
  emptyMessage?: string;
}

function PollResultsBlock({
  poll,
  tally,
}: {
  poll: PollRow;
  tally: PollTallySummary;
}) {
  const showCounts = poll.results_visibility === "percentages_and_counts";
  const winnerOnly = poll.results_visibility === "winner_only";

  if (tally.totalBallots === 0) {
    return (
      <div
        className="border p-3 font-tech text-xs"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
          color: "var(--text-muted)",
        }}
      >
        No votes were recorded for this poll.
      </div>
    );
  }

  if (winnerOnly) {
    const winner = tally.options.find((o) => o.option_id === tally.leadingOptionId);
    return (
      <div
        className="border-l-4 p-4 space-y-1"
        style={{
          borderColor: "var(--brand-gold)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="font-tech text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
          Outcome
        </div>
        <div className="font-editorial text-lg">
          {tally.isTie
            ? "Result tied between top options"
            : winner
              ? winner.label
              : "No non-abstain votes"}
        </div>
        {winner && (
          <div className="font-tech text-xs tabular-nums" style={{ color: "var(--text-secondary)" }}>
            {winner.percentOfNonAbstain}% of votes
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="border p-4 space-y-3"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-tech text-xs font-bold uppercase tracking-wider">
          {poll.status === "open" ? "Live Results" : "Final Results"}
        </span>
        {showCounts && (
          <span className="font-tech text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
            {tally.totalBallots} ballot{tally.totalBallots === 1 ? "" : "s"}
            {tally.abstainVotes > 0 ? ` · ${tally.abstainVotes} abstain` : ""}
          </span>
        )}
      </div>

      <div className="space-y-2.5">
        {tally.options.map((opt) => {
          const isLeader = tally.leadingOptionId === opt.option_id;
          return (
            <div key={opt.option_id} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className={isLeader ? "font-bold" : "font-medium"}>
                  {opt.label}
                  {isLeader && poll.status === "closed" ? " · Leading" : ""}
                </span>
                <span className="font-tech shrink-0 tabular-nums">
                  {opt.percentOfNonAbstain}%
                  {showCounts ? ` (${opt.votes})` : ""}
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={Math.round(Math.min(100, opt.percentOfNonAbstain))}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${opt.label}: ${opt.percentOfNonAbstain}%`}
                className="h-2 w-full overflow-hidden"
                style={{ backgroundColor: "var(--border-rule)" }}
              >
                <div
                  className={`h-full transition-all ${
                    isLeader
                      ? "bg-[#002855] dark:bg-[#44C8F5]"
                      : "bg-[#00629B] dark:bg-[#FFC72C]"
                  }`}
                  style={{
                    width: `${Math.min(100, opt.percentOfNonAbstain)}%`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PollsBoardClient({ items, emptyMessage }: PollsBoardClientProps) {
  const [banner, setBanner] = React.useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [isPending, startTransition] = React.useTransition();

  function handleVote(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await castPollBallotAction(fd);
      setBanner(res);
    });
  }

  if (items.length === 0) {
    return (
      <div
        className="border p-6 text-sm"
        style={{
          borderColor: "var(--border-rule)",
          color: "var(--text-secondary)",
        }}
      >
        {emptyMessage ?? "No chapter polls in this section."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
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
            className="inline-flex min-h-[44px] items-center px-2 font-tech text-xs font-bold uppercase underline"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-6">
        {items.map(({ poll, options, hasVoted, isEligible, tally }) => {
          const isOpen = poll.status === "open";
          const canShowResults =
            Boolean(tally) && (poll.status === "closed" || poll.show_results_while_open);

          return (
            <article
              key={poll.id}
              className="border p-5 space-y-4"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
                borderTop: isOpen ? "3px solid #FFC72C" : "3px solid #002855",
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="font-tech text-xs font-bold uppercase tracking-wider"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      {POLL_TYPE_LABELS[poll.poll_type]}
                    </span>
                    <span
                      className="font-tech text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      · Eligible: {POLL_ELIGIBILITY_LABELS[poll.eligibility]}
                    </span>
                  </div>
                  <h3 className="font-editorial text-xl sm:text-2xl">
                    {poll.title}
                  </h3>
                  {poll.description && (
                    <p
                      className="max-w-3xl text-sm leading-relaxed"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {poll.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {hasVoted && <StatusLabel tone="approved" label="Voted" />}
                  <StatusLabel
                    tone={isOpen ? "pending" : "neutral"}
                    label={isOpen ? "Open" : "Closed"}
                  />
                </div>
              </div>

              {isOpen && !hasVoted && isEligible && (
                <form onSubmit={handleVote} className="space-y-3">
                  <input type="hidden" name="poll_id" value={poll.id} />
                  <div className="grid gap-2">
                    {options.map((opt) => (
                      <label
                        key={opt.id}
                        className="flex min-h-[44px] cursor-pointer items-center gap-3 border px-3.5 py-2.5 text-sm transition-colors hover:bg-[var(--bg-surface)]"
                        style={{ borderColor: "var(--border-rule)" }}
                      >
                        <input
                          type="radio"
                          name="choice"
                          value={opt.id}
                          required
                          className="h-4 w-4 accent-[#002855] dark:accent-[#FFC72C]"
                        />
                        <span className="font-medium">{opt.label}</span>
                      </label>
                    ))}
                    {poll.allow_abstain && (
                      <label
                        className="flex min-h-[44px] cursor-pointer items-center gap-3 border px-3.5 py-2.5 text-sm transition-colors hover:bg-[var(--bg-surface)]"
                        style={{
                          borderColor: "var(--border-rule)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        <input
                          type="radio"
                          name="choice"
                          value="__abstain__"
                          required
                          className="h-4 w-4 accent-[#002855] dark:accent-[#FFC72C]"
                        />
                        <span>Abstain</span>
                      </label>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isPending}
                    className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                  >
                    <Vote className="h-4 w-4" aria-hidden="true" />
                    <span>Cast Anonymous Vote</span>
                  </button>
                </form>
              )}

              {isOpen && !hasVoted && !isEligible && (
                <div
                  className="flex items-center gap-2 border-l-4 px-3.5 py-2.5 text-xs"
                  style={{
                    borderColor: "var(--border-rule)",
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Voting on this poll is restricted to{" "}
                    <strong>{POLL_ELIGIBILITY_LABELS[poll.eligibility]}</strong>.
                  </span>
                </div>
              )}

              {isOpen && hasVoted && (
                <p
                  className="inline-flex items-center gap-1.5 font-tech text-xs"
                  style={{ color: "var(--status-approved)" }}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Your anonymous ballot has been recorded.
                    {!poll.show_results_while_open
                      ? " Final results will appear once the poll closes."
                      : ""}
                  </span>
                </p>
              )}

              {canShowResults && tally && (
                <PollResultsBlock poll={poll} tally={tally} />
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
