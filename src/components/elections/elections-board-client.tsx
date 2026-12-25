"use client";

import * as React from "react";
import { CheckCircle2, ChevronDown, Lock, UserPlus, Vote, XCircle } from "lucide-react";
import type {
  ElectionNominationRow,
  ElectionPositionRow,
  ElectionRow,
  TallySummary,
} from "@/lib/elections/types";
import { StatusLabel } from "@/components/ui/status-label";
import {
  castSecretBallotAction,
  nominateMemberAction,
  respondToNominationAction,
} from "@/app/elections/actions";

interface NomineeOption {
  id: string;
  full_name: string;
}

interface ElectionsBoardClientProps {
  election: ElectionRow;
  positions: ElectionPositionRow[];
  nominations: ElectionNominationRow[];
  nomineeOptions: NomineeOption[];
  currentProfileId: string;
  votedPositionIds: string[];
  closedTallies: Record<string, TallySummary>;
}

export function ElectionsBoardClient({
  election,
  positions,
  nominations,
  nomineeOptions,
  currentProfileId,
  votedPositionIds,
  closedTallies,
}: ElectionsBoardClientProps) {
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const votedSet = React.useMemo(
    () => new Set(votedPositionIds),
    [votedPositionIds]
  );

  const myPendingNominations = React.useMemo(
    () =>
      nominations.filter(
        (n) =>
          n.nominee_profile_id === currentProfileId && n.status === "pending"
      ),
    [nominations, currentProfileId]
  );

  const openVotingPositions = positions.filter(
    (p) => election.status === "voting_open" && p.voting_status === "open"
  );

  const nameById = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const opt of nomineeOptions) map.set(opt.id, opt.full_name);
    for (const nom of nominations) {
      if (nom.nominee?.full_name) map.set(nom.nominee.id, nom.nominee.full_name);
    }
    return map;
  }, [nomineeOptions, nominations]);

  function handleRespond(e: React.FormEvent<HTMLFormElement>, decision: "accepted" | "declined") {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.set("decision", decision);
    startTransition(async () => {
      const res = await respondToNominationAction(formData);
      setBanner(res);
    });
  }

  function handleNominate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await nominateMemberAction(formData);
      setBanner(res);
      if (res.ok) form.reset();
    });
  }

  function handleVote(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await castSecretBallotAction(formData);
      setBanner(res);
    });
  }

  return (
    <div className="space-y-10">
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

      {/* Action Required: My Pending Nominations */}
      {myPendingNominations.length > 0 && (
        <section
          className="border-l-4 p-6 space-y-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--brand-gold)",
          }}
        >
          <div className="space-y-1">
            <div className="font-tech text-xs font-bold uppercase tracking-widest">
              Action Required · You Have Been Nominated
            </div>
            <h2 className="font-editorial text-2xl">
              Accept or Decline Your Nomination(s)
            </h2>
          </div>

          <div className="space-y-4">
            {myPendingNominations.map((nom) => {
              const pos = positions.find((p) => p.id === nom.position_id);
              return (
                <form
                  key={nom.id}
                  onSubmit={(e) => handleRespond(e, "accepted")}
                  className="border p-4 space-y-3"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                >
                  <input type="hidden" name="nomination_id" value={nom.id} />
                  <div className="font-semibold text-base">
                    {pos?.title ?? "Officer Position"}
                  </div>
                  <input
                    type="text"
                    name="statement"
                    aria-label={`Candidate statement for ${pos?.title ?? "position"}`}
                    placeholder="Optional short candidate statement / platform..."
                    className="min-h-[44px] w-full border px-3 text-sm"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-canvas)",
                      color: "var(--text-primary)",
                    }}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={isPending}
                      className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                    >
                      Accept Nomination
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={(e) => {
                        const form = e.currentTarget.form;
                        if (!form) return;
                        const fd = new FormData(form);
                        fd.set("decision", "declined");
                        startTransition(async () => {
                          const res = await respondToNominationAction(fd);
                          setBanner(res);
                        });
                      }}
                      className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                      style={{
                        borderColor: "var(--brand-scarlet)",
                        color: "var(--brand-scarlet)",
                      }}
                    >
                      Decline
                    </button>
                  </div>
                </form>
              );
            })}
          </div>
        </section>
      )}

      {/* Live Secret Ballot Voting Section */}
      {openVotingPositions.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <div
                className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-widest"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                <Vote className="h-4 w-4" aria-hidden="true" />
                <span>Live In-Person Secret Ballot</span>
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-normal">
                Open Ballots
              </h2>
            </div>
            <div
              className="flex items-center gap-1.5 font-tech text-xs"
              style={{ color: "var(--text-muted)" }}
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Strictly unlinked — votes cannot be traced to your account</span>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {openVotingPositions.map((pos) => {
              const hasVoted = votedSet.has(pos.id);
              const ballotCandidates = nominations.filter(
                (n) =>
                  n.position_id === pos.id &&
                  (n.status === "accepted" || n.status === "dropped_down")
              );

              return (
                <div
                  key={pos.id}
                  className="border-2 p-6 space-y-4"
                  style={{
                    borderColor: "var(--brand-gold)",
                    backgroundColor: "var(--bg-surface)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-editorial text-2xl">{pos.title}</h3>
                    <StatusLabel
                      tone={hasVoted ? "approved" : "pending"}
                      label={hasVoted ? "Ballot Recorded" : "Voting Open"}
                    />
                  </div>

                  {hasVoted ? (
                    <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                      Your secret ballot for <strong>{pos.title}</strong> has
                      been recorded anonymously.
                    </p>
                  ) : (
                    <form onSubmit={handleVote} className="space-y-3">
                      <input type="hidden" name="position_id" value={pos.id} />

                      <div className="space-y-2">
                        {ballotCandidates.map((cand) => (
                          <label
                            key={cand.id}
                            className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 border px-4 py-2"
                            style={{
                              backgroundColor: "var(--bg-canvas)",
                              borderColor: "var(--border-rule)",
                            }}
                          >
                            <span className="flex items-center gap-3">
                              <input
                                type="radio"
                                name="choice"
                                value={cand.nominee_profile_id}
                                required
                                className="h-4 w-4 accent-[#002855] dark:accent-[#FFC72C]"
                              />
                              <span className="font-semibold text-sm">
                                {cand.nominee?.full_name ||
                                  nameById.get(cand.nominee_profile_id) ||
                                  "Candidate"}
                              </span>
                            </span>
                            {cand.status === "dropped_down" && (
                              <StatusLabel tone="info" label="Drop-Down" />
                            )}
                          </label>
                        ))}

                        <label
                          className="flex min-h-[48px] cursor-pointer items-center gap-3 border px-4 py-2"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-rule)",
                          }}
                        >
                          <input
                            type="radio"
                            name="choice"
                            value="__abstain__"
                            required
                            className="h-4 w-4 accent-[#002855] dark:accent-[#FFC72C]"
                          />
                          <span
                            className="font-tech text-xs font-bold uppercase"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Abstain
                          </span>
                        </label>
                      </div>

                      <button
                        type="submit"
                        disabled={isPending}
                        className="inline-flex min-h-[44px] w-full items-center justify-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                      >
                        Cast Secret Ballot
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Nominations Board & Position Ledger */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl sm:text-3xl font-normal">
              Officer Slate & Nominations Board
            </h2>
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              Positions are listed in official election order to support live
              candidate drop-downs.
            </p>
          </div>

          {election.status === "nominations_open" && nomineeOptions.length > 0 && (
            <form
              onSubmit={handleNominate}
              className="flex flex-wrap items-end gap-2 border p-3"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <input type="hidden" name="election_id" value={election.id} />
              <div className="relative">
                <select
                  name="position_id"
                  required
                  aria-label="Position to nominate for"
                  className="min-h-[44px] appearance-none border pl-3 pr-10 text-xs"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="">Select Position...</option>
                  {positions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>

              <div className="relative">
                <select
                  name="nominee_profile_id"
                  required
                  aria-label="Member to nominate"
                  className="min-h-[44px] appearance-none border pl-3 pr-10 text-xs"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="">Select Member...</option>
                  {nomineeOptions.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nominate</span>
              </button>
            </form>
          )}
        </div>

        <div
          className="divide-y border-t border-b"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {positions.map((pos, idx) => {
            const posNoms = nominations.filter((n) => n.position_id === pos.id);
            const tally = closedTallies[pos.id];

            return (
              <div key={pos.id} className="py-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="font-tech text-xs tabular-nums"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <h3 className="font-editorial text-xl">{pos.title}</h3>
                    </div>
                    {pos.description && (
                      <p
                        className="text-xs mt-0.5"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {pos.description}
                      </p>
                    )}
                  </div>

                  {pos.winner_profile_id ? (
                    <StatusLabel
                      tone="approved"
                      label={`Elected: ${nameById.get(pos.winner_profile_id) ?? "Winner"}`}
                    />
                  ) : (
                    <StatusLabel
                      tone={
                        pos.voting_status === "open"
                          ? "pending"
                          : pos.voting_status === "closed"
                            ? "info"
                            : "neutral"
                      }
                      label={
                        pos.voting_status === "open"
                          ? "Voting Open"
                          : pos.voting_status === "closed"
                            ? "Closed"
                            : "Nominations"
                      }
                    />
                  )}
                </div>

                {posNoms.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {posNoms.map((nom) => (
                      <div
                        key={nom.id}
                        className="border px-3 py-2 text-xs space-y-0.5"
                        style={{
                          borderColor:
                            nom.status === "accepted" ||
                            nom.status === "dropped_down"
                              ? "var(--brand-ieee-blue)"
                              : "var(--border-rule)",
                          backgroundColor: "var(--bg-surface)",
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">
                            {nom.nominee?.full_name ||
                              nameById.get(nom.nominee_profile_id) ||
                              "Member"}
                          </span>
                          <StatusLabel
                            tone={
                              nom.status === "accepted"
                                ? "approved"
                                : nom.status === "dropped_down"
                                  ? "info"
                                  : nom.status === "declined"
                                    ? "alert"
                                    : "pending"
                            }
                            label={nom.status.replace("_", " ")}
                          />
                        </div>
                        {nom.statement && (
                          <p
                            className="max-w-xs text-xs leading-relaxed"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            &ldquo;{nom.statement}&rdquo;
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    No nominations yet.
                  </p>
                )}

                {pos.voting_status === "closed" && tally && tally.totalBallots > 0 && (
                  <div
                    className="border-l-2 pl-3 font-tech text-xs tabular-nums space-y-1"
                    style={{
                      borderColor: "var(--brand-gold)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <div>
                      Official Tally: {tally.totalBallots} ballot(s) (
                      {tally.abstainVotes} abstain)
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {tally.candidates.map((c) => (
                        <span key={c.candidate_profile_id}>
                          <strong>
                            {nameById.get(c.candidate_profile_id) ?? "Candidate"}
                          </strong>
                          : {c.votes} ({c.percentOfNonAbstain}%)
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
