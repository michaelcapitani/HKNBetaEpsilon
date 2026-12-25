import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canManageElections, isHknMember } from "@/lib/auth/policy";
import type {
  ElectionNominationRow,
  ElectionPositionRow,
  ElectionRow,
  PollOptionRow,
  PollRow,
  RawPollTallyRow,
  RawTallyRow,
  TallySummary,
} from "@/lib/elections/types";
import {
  isProfileEligibleForPoll,
  summarizePollTally,
  summarizePositionTally,
} from "@/lib/elections/tally";
import { HairlineSection } from "@/components/ui/hairline-section";
import { StatusLabel } from "@/components/ui/status-label";
import { ElectionsBoardClient } from "@/components/elections/elections-board-client";
import {
  PollsBoardClient,
  type PollViewItem,
} from "@/components/elections/polls-board-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Voting & Elections",
  robots: { index: false, follow: false },
};

export default async function ElectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ election?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/elections");
  }

  const [{ election: requestedElectionId }, supabase] = await Promise.all([
    searchParams,
    createServerSupabaseClient(),
  ]);

  const memberIsHkn = isHknMember(profile);

  let allElections: ElectionRow[] = [];
  let selectedElection: ElectionRow | null = null;
  let positions: ElectionPositionRow[] = [];
  let nominations: ElectionNominationRow[] = [];
  let nomineeOptions: Array<{ id: string; full_name: string }> = [];
  let votedPositionIds: string[] = [];
  const closedTallies: Record<string, TallySummary> = {};

  const openPollItems: PollViewItem[] = [];
  const pastPollItems: PollViewItem[] = [];

  if (supabase) {
    // Load polls and officer elections in parallel (RLS scopes visibility)
    const loadPolls = async () => {
      const { data: pollRows } = await supabase
        .from("polls")
        .select("*")
        .neq("status", "draft")
        .order("created_at", { ascending: false });

      const polls = (pollRows ?? []) as PollRow[];
      if (polls.length === 0) return;

      const pollIds = polls.map((p) => p.id);
      const [{ data: optRows }, { data: receiptRows }] = await Promise.all([
        supabase
          .from("poll_options")
          .select("*")
          .in("poll_id", pollIds)
          .order("sort_order", { ascending: true }),
        supabase
          .from("poll_voter_receipts")
          .select("poll_id")
          .eq("voter_profile_id", profile.id)
          .in("poll_id", pollIds),
      ]);

      const optionsByPoll = new Map<string, PollOptionRow[]>();
      for (const opt of (optRows ?? []) as PollOptionRow[]) {
        const list = optionsByPoll.get(opt.poll_id) ?? [];
        list.push(opt);
        optionsByPoll.set(opt.poll_id, list);
      }

      const votedPollIds = new Set(
        (receiptRows ?? []).map((r) => r.poll_id as string)
      );

      await Promise.all(
        polls.map(async (poll) => {
          const options = optionsByPoll.get(poll.id) ?? [];
          let tally = null;
          if (poll.status === "closed" || poll.show_results_while_open) {
            const { data: tallyRows } = await supabase.rpc("get_poll_tally", {
              p_poll_id: poll.id,
            });
            tally = summarizePollTally(
              (tallyRows ?? []) as RawPollTallyRow[],
              options
            );
          }

          const item: PollViewItem = {
            poll,
            options,
            hasVoted: votedPollIds.has(poll.id),
            isEligible: isProfileEligibleForPoll(profile, poll.eligibility),
            tally,
          };

          if (poll.status === "open") {
            openPollItems.push(item);
          } else {
            pastPollItems.push(item);
          }
        })
      );
    };

    const loadElections = async (): Promise<{
      allElections: ElectionRow[];
      selectedElection: ElectionRow | null;
      positions: ElectionPositionRow[];
      nominations: ElectionNominationRow[];
      nomineeOptions: Array<{ id: string; full_name: string }>;
      votedPositionIds: string[];
      tallies: Record<string, TallySummary>;
    }> => {
      if (!memberIsHkn) {
        return {
          allElections: [],
          selectedElection: null,
          positions: [],
          nominations: [],
          nomineeOptions: [],
          votedPositionIds: [],
          tallies: {},
        };
      }
      const { data: elections } = await supabase
        .from("elections")
        .select("*")
        .neq("status", "draft")
        .order("created_at", { ascending: false });

      const loadedElections = (elections ?? []) as ElectionRow[];

      const openElectionsList = loadedElections.filter(
        (e) => e.status !== "closed"
      );
      const chosen =
        loadedElections.find((e) => e.id === requestedElectionId) ??
        openElectionsList[0] ??
        loadedElections[0] ??
        null;

      if (!chosen) {
        return {
          allElections: loadedElections,
          selectedElection: null,
          positions: [],
          nominations: [],
          nomineeOptions: [],
          votedPositionIds: [],
          tallies: {},
        };
      }

      const [{ data: posRows }, { data: nomRows }, { data: dirRows }] =
        await Promise.all([
          supabase
            .from("election_positions")
            .select("*")
            .eq("election_id", chosen.id)
            .order("sort_order", { ascending: true }),
          supabase
            .from("election_nominations")
            .select(
              "id, election_id, position_id, nominee_profile_id, nominated_by_profile_id, status, statement, notified_at, responded_at"
            )
            .eq("election_id", chosen.id),
          supabase.rpc("get_directory_members"),
        ]);

      const loadedPositions = (posRows ?? []) as ElectionPositionRow[];
      const loadedNomineeOptions = (
        (dirRows ?? []) as Array<{ id: string; full_name: string }>
      ).map((m) => ({ id: m.id, full_name: m.full_name }));

      const dirNameMap = new Map(
        loadedNomineeOptions.map((m) => [m.id, m.full_name])
      );
      const loadedNominations = (
        (nomRows ?? []) as Omit<ElectionNominationRow, "nominee">[]
      ).map((n) => ({
        ...n,
        nominee: {
          id: n.nominee_profile_id,
          full_name: dirNameMap.get(n.nominee_profile_id) ?? "IEEE-HKN Member",
          email: "",
          uniqname: null,
        },
      }));

      let loadedVotedIds: string[] = [];
      const loadedTallies: Record<string, TallySummary> = {};

      if (loadedPositions.length > 0) {
        const closedPositions = loadedPositions.filter(
          (p) => p.voting_status === "closed"
        );
        const [{ data: receipts }] = await Promise.all([
          supabase
            .from("election_voter_receipts")
            .select("position_id")
            .eq("voter_profile_id", profile.id)
            .in(
              "position_id",
              loadedPositions.map((p) => p.id)
            ),
          ...closedPositions.map(async (p) => {
            const { data: tallyRows } = await supabase.rpc(
              "get_position_tally",
              {
                p_position_id: p.id,
              }
            );
            loadedTallies[p.id] = summarizePositionTally(
              (tallyRows ?? []) as RawTallyRow[]
            );
          }),
        ]);
        loadedVotedIds = (receipts ?? []).map(
          (r) => r.position_id as string
        );
      }

      return {
        allElections: loadedElections,
        selectedElection: chosen,
        positions: loadedPositions,
        nominations: loadedNominations,
        nomineeOptions: loadedNomineeOptions,
        votedPositionIds: loadedVotedIds,
        tallies: loadedTallies,
      };
    };

    const [, electionResult] = await Promise.all([loadPolls(), loadElections()]);
    allElections = electionResult.allElections;
    selectedElection = electionResult.selectedElection;
    positions = electionResult.positions;
    nominations = electionResult.nominations;
    nomineeOptions = electionResult.nomineeOptions;
    votedPositionIds = electionResult.votedPositionIds;
    Object.assign(closedTallies, electionResult.tallies);
  }

  const openElections = allElections.filter((e) => e.status !== "closed");
  const pastElections = allElections.filter((e) => e.status === "closed");

  if (!memberIsHkn && openPollItems.length === 0 && pastPollItems.length === 0) {
    return (
      <HairlineSection
        eyebrow="IEEE-HKN Members Only"
        eyebrowTone="blue"
        title="Chapter Voting & Elections"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          Officer nominations, chapter polls, and secret ballot voting are
          restricted to signed-in IEEE-HKN Beta Epsilon members.
        </p>
      </HairlineSection>
    );
  }

  const isViewingOpenElection =
    selectedElection && selectedElection.status !== "closed";

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
              Chapter Governance · Secret Ballot
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
              Voting &amp; Elections
            </h1>
            <p className="max-w-2xl text-sm text-slate-200">
              Participate in open chapter polls, bylaws votes, and officer
              elections, or review past results. All ballots are recorded
              anonymously.
            </p>
          </div>
          {canManageElections(profile) && (
            <Link
              href="/admin/elections"
              className="inline-flex min-h-[44px] items-center border border-[#FFC72C] px-4 font-ui text-xs font-bold uppercase tracking-wider text-[#FFC72C] hover:bg-white/10"
            >
              Manage Polls &amp; Elections →
            </Link>
          )}
        </div>
      </section>

      {/* Current Open Votes & Elections */}
      <HairlineSection
        eyebrow="Active Ballots"
        eyebrowTone="gold"
        title="Current Open Votes & Elections"
      >
        <div className="space-y-10">
          {openPollItems.length > 0 && (
            <div className="space-y-4">
              <div className="font-tech text-xs font-bold uppercase tracking-widest tabular-nums" style={{ color: "var(--brand-ieee-blue)" }}>
                Open Chapter Polls ({openPollItems.length})
              </div>
              <PollsBoardClient items={openPollItems} />
            </div>
          )}

          {openElections.length > 0 && selectedElection && isViewingOpenElection && (
            <div className="space-y-4">
              {openElections.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  {openElections.map((el) => (
                    <Link
                      key={el.id}
                      href={`/elections?election=${el.id}`}
                      className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-semibold"
                      style={{
                        borderColor:
                          selectedElection.id === el.id
                            ? "var(--brand-gold)"
                            : "var(--border-rule)",
                        backgroundColor:
                          selectedElection.id === el.id
                            ? "#002855"
                            : "var(--bg-canvas)",
                        color:
                          selectedElection.id === el.id
                            ? "#FFFFFF"
                            : "var(--text-primary)",
                      }}
                    >
                      {el.title}
                    </Link>
                  ))}
                </div>
              )}

              <ElectionsBoardClient
                election={selectedElection}
                positions={positions}
                nominations={nominations}
                nomineeOptions={nomineeOptions}
                currentProfileId={profile.id}
                votedPositionIds={votedPositionIds}
                closedTallies={closedTallies}
              />
            </div>
          )}

          {openPollItems.length === 0 && openElections.length === 0 && (
            <div
              className="border p-6 text-sm"
              style={{
                borderColor: "var(--border-rule)",
                color: "var(--text-secondary)",
              }}
            >
              There are no open chapter votes or officer elections right now.
            </div>
          )}
        </div>
      </HairlineSection>

      {/* Past Votes & Elections */}
      {(pastPollItems.length > 0 || pastElections.length > 0) && (
        <HairlineSection
          eyebrow="Archive & Results"
          eyebrowTone="blue"
          title="Past Votes & Elections"
        >
          <div className="space-y-10">
            {pastPollItems.length > 0 && (
              <div className="space-y-4">
                <div
                  className="font-tech text-xs font-bold uppercase tracking-widest tabular-nums"
                  style={{ color: "var(--text-muted)" }}
                >
                  Past Chapter Polls ({pastPollItems.length})
                </div>
                <PollsBoardClient items={pastPollItems} />
              </div>
            )}

            {pastElections.length > 0 && (
              <div className="space-y-4">
                <div
                  className="font-tech text-xs font-bold uppercase tracking-widest tabular-nums"
                  style={{ color: "var(--text-muted)" }}
                >
                  Past Officer Elections ({pastElections.length})
                </div>

                <div
                  className="divide-y border"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  {pastElections.map((el) => {
                    const isSelected = selectedElection?.id === el.id;
                    return (
                      <div
                        key={el.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4"
                        style={{
                          backgroundColor: isSelected
                            ? "var(--bg-surface)"
                            : "var(--bg-canvas)",
                        }}
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-editorial text-lg">
                              {el.title}
                            </span>
                            <StatusLabel tone="neutral" label="Closed" />
                          </div>
                          {el.description && (
                            <p
                              className="text-xs"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {el.description}
                            </p>
                          )}
                        </div>
                        <Link
                          href={`/elections?election=${el.id}`}
                          className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-semibold uppercase"
                          style={{
                            borderColor: isSelected
                              ? "var(--brand-gold)"
                              : "var(--border-rule)",
                            color: "var(--brand-ieee-blue)",
                          }}
                        >
                          {isSelected ? "Viewing Results" : "View Results →"}
                        </Link>
                      </div>
                    );
                  })}
                </div>

                {selectedElection && selectedElection.status === "closed" && (
                  <div className="pt-4">
                    <ElectionsBoardClient
                      election={selectedElection}
                      positions={positions}
                      nominations={nominations}
                      nomineeOptions={nomineeOptions}
                      currentProfileId={profile.id}
                      votedPositionIds={votedPositionIds}
                      closedTallies={closedTallies}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </HairlineSection>
      )}
    </div>
  );
}
