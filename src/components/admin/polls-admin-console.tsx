"use client";

import * as React from "react";
import { CheckCircle2, ChevronDown, Plus, Trash2, XCircle } from "lucide-react";
import {
  POLL_ELIGIBILITY_LABELS,
  POLL_RESULTS_VISIBILITY_LABELS,
  POLL_TYPE_LABELS,
  type PollEligibility,
  type PollOptionRow,
  type PollResultsVisibility,
  type PollRow,
  type PollStatus,
  type PollTallySummary,
  type PollType,
} from "@/lib/elections/types";
import { StatusLabel } from "@/components/ui/status-label";
import {
  createPollAction,
  deletePollAction,
  updatePollDisplayAction,
  updatePollStatusAction,
} from "@/app/admin/elections/actions";

interface PollsAdminConsoleProps {
  polls: PollRow[];
  optionsByPoll: Record<string, PollOptionRow[]>;
  talliesByPoll: Record<string, PollTallySummary>;
}

export function PollsAdminConsole({
  polls,
  optionsByPoll,
  talliesByPoll,
}: PollsAdminConsoleProps) {
  const [banner, setBanner] = React.useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [isPending, startTransition] = React.useTransition();

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      const res = await createPollAction(fd);
      setBanner(res);
      if (res.ok) form.reset();
    });
  }

  function handleStatus(pollId: string, status: PollStatus) {
    startTransition(async () => {
      const res = await updatePollStatusAction(pollId, status);
      setBanner(res);
    });
  }

  function handleDisplayChange(
    pollId: string,
    visibility: PollResultsVisibility,
    showWhileOpen: boolean
  ) {
    startTransition(async () => {
      const res = await updatePollDisplayAction(pollId, visibility, showWhileOpen);
      setBanner(res);
    });
  }

  function handleDelete(poll: PollRow) {
    const ok = window.confirm(
      `Permanently delete poll "${poll.title}" and all its ballots? This cannot be undone.`
    );
    if (!ok) return;
    startTransition(async () => {
      const res = await deletePollAction(poll.id);
      setBanner(res);
    });
  }

  return (
    <div className="space-y-8">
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
            className="inline-flex min-h-[44px] items-center px-2 font-tech text-xs font-bold uppercase underline shrink-0"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Create New Chapter Poll */}
      <form
        onSubmit={handleCreate}
        className="border p-5 space-y-4"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="font-tech text-xs font-bold uppercase tracking-wider tabular-nums">
          Create New Chapter Poll / Bylaws Vote ({polls.length} total)
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1 sm:col-span-2">
            <span className="font-tech text-xs font-bold uppercase">
              Question / Motion Title
            </span>
            <input
              name="title"
              type="text"
              required
              placeholder="e.g., Approve Fall 2026 Bylaws Amendment (Article IV)"
              className="min-h-[44px] w-full min-w-0 border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-input)",
                color: "var(--text-primary)",
              }}
            />
          </label>

          <label className="block space-y-1 sm:col-span-2">
            <span className="font-tech text-xs font-bold uppercase">
              Context / Description
            </span>
            <textarea
              name="description"
              rows={2}
              placeholder="Summary of the motion, link to proposed bylaws text, or threshold required to pass..."
              className="w-full min-w-0 border p-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-input)",
                color: "var(--text-primary)",
              }}
            />
          </label>

          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">Category</span>
            <div className="relative">
              <select
                name="poll_type"
                defaultValue="bylaws"
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-input)",
                  color: "var(--text-primary)",
                }}
              >
                {(Object.keys(POLL_TYPE_LABELS) as PollType[]).map((key) => (
                  <option key={key} value={key}>
                    {POLL_TYPE_LABELS[key]}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>
          </label>

          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">
              Eligible Voters
            </span>
            <div className="relative">
              <select
                name="eligibility"
                defaultValue="active_members"
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-input)",
                  color: "var(--text-primary)",
                }}
              >
                {(Object.keys(POLL_ELIGIBILITY_LABELS) as PollEligibility[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {POLL_ELIGIBILITY_LABELS[key]}
                    </option>
                  )
                )}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>
          </label>

          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">
              Results Display Mode
            </span>
            <div className="relative">
              <select
                name="results_visibility"
                defaultValue="percentages_and_counts"
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-input)",
                  color: "var(--text-primary)",
                }}
              >
                {(
                  Object.keys(
                    POLL_RESULTS_VISIBILITY_LABELS
                  ) as PollResultsVisibility[]
                ).map((key) => (
                  <option key={key} value={key}>
                    {POLL_RESULTS_VISIBILITY_LABELS[key]}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>
          </label>

          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">
              Initial Status
            </span>
            <div className="relative">
              <select
                name="status"
                defaultValue="open"
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-input)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="open">Open Immediately</option>
                <option value="draft">Save as Draft</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>
          </label>

          <label className="block space-y-1 sm:col-span-2">
            <span className="font-tech text-xs font-bold uppercase">
              Voting Options (one per line)
            </span>
            <textarea
              name="options_text"
              rows={3}
              required
              defaultValue={"Approve\nReject"}
              placeholder={"Approve\nReject"}
              className="w-full min-w-0 border p-3 font-tech text-xs"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-input)",
                color: "var(--text-primary)",
              }}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5">
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                name="allow_abstain"
                defaultChecked
                className="h-4 w-4 shrink-0"
              />
              <span>Allow &ldquo;Abstain&rdquo;</span>
            </label>
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                name="show_results_while_open"
                className="h-4 w-4 shrink-0"
              />
              <span>Show live results to members while poll is open</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create Poll</span>
          </button>
        </div>
      </form>

      {/* Existing Polls */}
      {polls.length > 0 && (
        <div
          className="divide-y border"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {polls.map((poll) => {
            const options = optionsByPoll[poll.id] ?? [];
            const tally = talliesByPoll[poll.id];
            return (
              <div key={poll.id} className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusLabel
                        tone={
                          poll.status === "open"
                            ? "pending"
                            : poll.status === "closed"
                              ? "approved"
                              : "neutral"
                        }
                        label={poll.status}
                      />
                      <span
                        className="font-tech text-xs uppercase"
                        style={{ color: "var(--brand-ieee-blue)" }}
                      >
                        {POLL_TYPE_LABELS[poll.poll_type]}
                      </span>
                      <span
                        className="font-tech text-xs"
                        style={{ color: "var(--text-muted)" }}
                      >
                        · {POLL_ELIGIBILITY_LABELS[poll.eligibility]}
                      </span>
                    </div>
                    <h3 className="font-editorial text-xl">{poll.title}</h3>
                    {poll.description && (
                      <p
                        className="text-xs"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {poll.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(["draft", "open", "closed"] as PollStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={isPending || poll.status === st}
                        onClick={() => handleStatus(poll.id, st)}
                        className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-bold uppercase tracking-wider"
                        style={{
                          borderColor:
                            poll.status === st
                              ? "#002855"
                              : "var(--border-rule)",
                          backgroundColor:
                            poll.status === st ? "#002855" : "transparent",
                          color:
                            poll.status === st
                              ? "#FFFFFF"
                              : "var(--text-primary)",
                        }}
                      >
                        {st}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(poll)}
                      aria-label={`Delete poll ${poll.title}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--brand-scarlet)",
                      }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Display config + live anonymized tally */}
                <div className="grid gap-4 lg:grid-cols-12">
                  <div
                    className="lg:col-span-5 border p-3.5 space-y-2.5"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    <div className="font-tech text-xs font-bold uppercase tracking-wider">
                      Member Result Display
                    </div>
                    <div className="relative">
                      <select
                        aria-label="Results display mode"
                        disabled={isPending}
                        value={poll.results_visibility}
                        onChange={(e) =>
                          handleDisplayChange(
                            poll.id,
                            e.target.value as PollResultsVisibility,
                            poll.show_results_while_open
                          )
                        }
                        className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-xs"
                        style={{
                          backgroundColor: "var(--bg-canvas)",
                          borderColor: "var(--border-input)",
                          color: "var(--text-primary)",
                        }}
                      >
                        {(
                          Object.keys(
                            POLL_RESULTS_VISIBILITY_LABELS
                          ) as PollResultsVisibility[]
                        ).map((key) => (
                          <option key={key} value={key}>
                            {POLL_RESULTS_VISIBILITY_LABELS[key]}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                        style={{ color: "var(--text-muted)" }}
                        aria-hidden="true"
                      />
                    </div>
                    <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        disabled={isPending}
                        checked={poll.show_results_while_open}
                        onChange={(e) =>
                          handleDisplayChange(
                            poll.id,
                            poll.results_visibility,
                            e.target.checked
                          )
                        }
                        className="h-4 w-4 shrink-0"
                      />
                      <span>Visible while open</span>
                    </label>
                  </div>

                  <div
                    className="lg:col-span-7 border p-3.5 space-y-2"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-tech text-xs font-bold uppercase tracking-wider tabular-nums">
                      <span>Anonymized Tally ({options.length} options)</span>
                      <span style={{ color: "var(--text-muted)" }}>
                        {tally?.totalBallots ?? 0} total · {tally?.abstainVotes ?? 0} abstain
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {(tally?.options ?? []).map((opt) => (
                        <div
                          key={opt.option_id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="min-w-0">{opt.label}</span>
                          <span className="shrink-0 font-tech tabular-nums">
                            {opt.percentOfNonAbstain}% ({opt.votes})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
