"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  CheckCircle2,
  Trash2,
  Vote,
  XCircle,
} from "lucide-react";
import {
  STANDARD_OFFICER_SLATE,
  type ElectionNominationRow,
  type ElectionPositionRow,
  type ElectionRow,
  type ElectionStatus,
  type TallySummary,
} from "@/lib/elections/types";
import { StatusLabel } from "@/components/ui/status-label";
import {
  createElectionAction,
  deleteElectionAction,
  dropDownCandidateAction,
  updateElectionStatusAction,
  updatePositionVotingAction,
} from "@/app/admin/elections/actions";
import { useConfirmDialog } from "@/components/ui/confirm-dialog";

interface ElectionsAdminConsoleProps {
  elections: ElectionRow[];
  activeElection: ElectionRow | null;
  positions: ElectionPositionRow[];
  nominations: ElectionNominationRow[];
  tallies: Record<string, TallySummary>;
  nameMap: Record<string, string>;
}

const PHASES: ReadonlyArray<{ key: ElectionStatus; label: string }> = [
  { key: "draft", label: "Draft" },
  { key: "nominations_open", label: "Nominations Open" },
  { key: "voting_open", label: "Voting Open" },
  { key: "closed", label: "Closed" },
];

export function ElectionsAdminConsole({
  elections,
  activeElection,
  positions,
  nominations,
  tallies,
  nameMap,
}: ElectionsAdminConsoleProps) {
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();
  const { confirm, dialog: confirmDialog } = useConfirmDialog();

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      const res = await createElectionAction(fd);
      setBanner(res);
      if (res.ok) form.reset();
    });
  }

  function handlePhaseChange(electionId: string, status: ElectionStatus) {
    startTransition(async () => {
      const res = await updateElectionStatusAction(electionId, status);
      setBanner(res);
    });
  }

  async function handleDeleteElection(election: ElectionRow) {
    const confirmed = await confirm({
      title: "Delete Election Permanently?",
      description: `Permanently delete election "${election.title}" and all its positions, nominations, and ballots? This cannot be undone.`,
      confirmLabel: "Delete Election",
      tone: "danger",
    });
    if (!confirmed) return;
    startTransition(async () => {
      const res = await deleteElectionAction(election.id);
      setBanner(res);
    });
  }

  function handlePositionVoting(
    positionId: string,
    votingStatus: "pending" | "open" | "closed",
    winnerId?: string | null
  ) {
    startTransition(async () => {
      const res = await updatePositionVotingAction(
        positionId,
        votingStatus,
        winnerId
      );
      setBanner(res);
    });
  }

  function handleDropDown(
    electionId: string,
    targetPositionId: string,
    nomineeProfileId: string
  ) {
    if (!targetPositionId) return;
    startTransition(async () => {
      const res = await dropDownCandidateAction(
        electionId,
        targetPositionId,
        nomineeProfileId
      );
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
            className="inline-flex min-h-[44px] items-center px-2 font-tech text-xs font-bold uppercase underline shrink-0"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Create New Election Instance */}
      <form
        onSubmit={handleCreate}
        className="border p-5 space-y-4"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="font-tech text-xs font-bold uppercase tracking-wider tabular-nums">
          New Election Instance ({elections.length} total)
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <input
            name="title"
            type="text"
            required
            aria-label="Election title"
            placeholder="e.g., Winter 2027 Officer Elections"
            className="min-h-[44px] w-full min-w-0 border px-3 text-sm"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          />
          <input
            name="description"
            type="text"
            aria-label="Election description"
            placeholder="Short schedule or eligibility note (optional)"
            className="min-h-[44px] w-full min-w-0 border px-3 text-sm"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              name="seed_standard"
              defaultChecked
              className="h-4 w-4 shrink-0"
            />
            <span>
              Seed Standard{" "}
              <span className="tabular-nums">
                {STANDARD_OFFICER_SLATE.length}
              </span>
              -Position Beta Epsilon Leadership Slate
            </span>
          </label>
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
          >
            Create Election
          </button>
        </div>
      </form>

      {/* Switch between elections if more than one exists */}
      {elections.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Select Election:
          </span>
          {elections.map((el) => {
            const isSelected = activeElection?.id === el.id;
            return (
              <Link
                key={el.id}
                href={`/admin/elections?election=${el.id}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-semibold transition-colors"
                style={{
                  borderColor: isSelected
                    ? "#002855"
                    : "var(--border-rule)",
                  backgroundColor: isSelected ? "#002855" : "var(--bg-canvas)",
                  color: isSelected ? "#FFFFFF" : "var(--text-primary)",
                }}
              >
                <span>{el.title}</span>
                <span className="opacity-75">({el.status.replace("_", " ")})</span>
              </Link>
            );
          })}
        </div>
      )}

      {/* Active Election Control Panel */}
      {activeElection && (
        <section className="space-y-6">
          <div
            className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center sm:justify-between"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div>
              <div
                className="font-tech text-xs font-bold uppercase tracking-widest"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                Managing Election
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl">
                {activeElection.title}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {PHASES.map((phase) => {
                const isCurrent = activeElection.status === phase.key;
                return (
                  <button
                    key={phase.key}
                    type="button"
                    disabled={isPending || isCurrent}
                    onClick={() =>
                      handlePhaseChange(activeElection.id, phase.key)
                    }
                    className="inline-flex min-h-[44px] items-center border px-3 font-ui text-xs font-bold uppercase tracking-wider disabled:opacity-100"
                    style={{
                      borderColor: isCurrent
                        ? "var(--brand-gold)"
                        : "var(--border-rule)",
                      backgroundColor: isCurrent ? "#002855" : "transparent",
                      color: isCurrent ? "#FFFFFF" : "var(--text-primary)",
                    }}
                  >
                    {phase.label}
                  </button>
                );
              })}
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleDeleteElection(activeElection)}
                className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase tracking-wider"
                style={{
                  borderColor: "var(--brand-scarlet)",
                  color: "var(--brand-scarlet)",
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          </div>

          {/* Per-Position Live Ballot & Drop-Down Cards */}
          <div
            className="divide-y border"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {positions.map((pos, idx) => {
              const posNoms = nominations.filter((n) => n.position_id === pos.id);
              const ballotCands = posNoms.filter(
                (n) => n.status === "accepted" || n.status === "dropped_down"
              );
              const tally = tallies[pos.id];
              const upcomingPositions = positions.slice(idx + 1);

              return (
                <div key={pos.id} className="p-5 space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="font-tech text-xs tabular-nums"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <h3 className="font-editorial text-xl">{pos.title}</h3>
                        <StatusLabel
                          tone={
                            pos.voting_status === "open"
                              ? "pending"
                              : pos.voting_status === "closed"
                                ? "approved"
                                : "neutral"
                          }
                          label={pos.voting_status}
                        />
                        {pos.winner_profile_id && (
                          <StatusLabel
                            tone="info"
                            label={`Winner: ${nameMap[pos.winner_profile_id] ?? "Selected"}`}
                          />
                        )}
                      </div>
                      <div
                        className="font-tech text-xs tabular-nums"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {ballotCands.length} on ballot · {posNoms.length} total
                        nomination(s)
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {pos.voting_status !== "pending" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handlePositionVoting(pos.id, "pending", null)}
                          className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                          style={{
                            borderColor: "var(--border-rule)",
                            color: "var(--text-primary)",
                          }}
                        >
                          Reopen Nominations
                        </button>
                      )}

                      {pos.voting_status !== "open" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handlePositionVoting(pos.id, "open")}
                          className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                        >
                          <Vote className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Open Ballot</span>
                        </button>
                      )}

                      {pos.voting_status === "open" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            handlePositionVoting(
                              pos.id,
                              "closed",
                              tally?.majorityWinnerId ?? null
                            )
                          }
                          className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                          style={{
                            borderColor: "var(--brand-scarlet)",
                            color: "var(--brand-scarlet)",
                          }}
                        >
                          Close Ballot
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Live Anonymized Tally */}
                  {tally && tally.totalBallots > 0 && (
                    <div
                      className="border p-4 space-y-2 text-xs"
                      style={{
                        borderColor: "var(--border-rule)",
                        backgroundColor: "var(--bg-surface)",
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-tech uppercase tabular-nums">
                        <span>
                          Ballots Cast: <strong>{tally.totalBallots}</strong> (
                          {tally.abstainVotes} abstain)
                        </span>
                        {tally.majorityWinnerId && (
                          <StatusLabel
                            tone="approved"
                            label={`Majority: ${nameMap[tally.majorityWinnerId] ?? "Leader"}`}
                          />
                        )}
                        {tally.needsRunoff && (
                          <StatusLabel tone="pending" label="No Majority · Runoff Needed" />
                        )}
                      </div>

                      <div className="space-y-1.5">
                        {tally.candidates.map((cand) => (
                          <div
                            key={cand.candidate_profile_id}
                            className="flex flex-wrap items-center justify-between gap-2"
                          >
                            <span className="tabular-nums">
                              <strong>
                                {nameMap[cand.candidate_profile_id] ??
                                  "Candidate"}
                              </strong>{" "}
                              — {cand.votes} vote(s) ({cand.percentOfNonAbstain}%)
                            </span>
                            <div className="flex items-center gap-2">
                              {pos.winner_profile_id !== cand.candidate_profile_id && (
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() =>
                                    handlePositionVoting(
                                      pos.id,
                                      "closed",
                                      cand.candidate_profile_id
                                    )
                                  }
                                  className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-bold uppercase"
                                  style={{ borderColor: "var(--border-rule)" }}
                                >
                                  Record Winner
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Candidate Drop-Down Support */}
                  {ballotCands.length > 0 && upcomingPositions.length > 0 && (
                    <div className="space-y-2">
                      <div
                        className="flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-wider"
                        style={{ color: "var(--text-muted)" }}
                      >
                        <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Live Candidate Drop-Down</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {ballotCands.map((cand) => (
                          <DropDownPicker
                            key={cand.id}
                            candidateName={
                              nameMap[cand.nominee_profile_id] ?? "Candidate"
                            }
                            upcomingPositions={upcomingPositions}
                            disabled={isPending}
                            onDrop={(targetPosId) =>
                              handleDropDown(
                                activeElection.id,
                                targetPosId,
                                cand.nominee_profile_id
                              )
                            }
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
      {confirmDialog}
    </div>
  );
}

function DropDownPicker({
  candidateName,
  upcomingPositions,
  disabled,
  onDrop,
}: {
  candidateName: string;
  upcomingPositions: ElectionPositionRow[];
  disabled: boolean;
  onDrop: (targetPositionId: string) => void;
}) {
  const [targetId, setTargetId] = React.useState(upcomingPositions[0]?.id ?? "");

  return (
    <div
      className="flex max-w-full flex-wrap items-center gap-2 border px-3 py-1.5 text-xs"
      style={{ borderColor: "var(--border-rule)" }}
    >
      <span className="font-semibold">{candidateName}</span>
      <span style={{ color: "var(--text-muted)" }}>→</span>
      <select
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
          aria-label={`Drop down ${candidateName} to position`}
          className="min-h-[44px] select-clean border pl-3 pr-10 text-xs min-w-0 max-w-full"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-rule)",
            color: "var(--text-primary)",
          }}
        >
          {upcomingPositions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onDrop(targetId)}
        className="inline-flex min-h-[44px] items-center bg-[#002855] px-3 font-ui text-xs font-bold uppercase text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
      >
        Drop Down
      </button>
    </div>
  );
}
