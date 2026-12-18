import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canManageElections } from "@/lib/auth/policy";
import type {
  ElectionNominationRow,
  ElectionPositionRow,
  ElectionRow,
  PollOptionRow,
  PollRow,
  PollTallySummary,
  RawPollTallyRow,
  RawTallyRow,
  TallySummary,
} from "@/lib/elections/types";
import { summarizePollTally, summarizePositionTally } from "@/lib/elections/tally";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { ElectionsAdminConsole } from "@/components/admin/elections-admin-console";
import { PollsAdminConsole } from "@/components/admin/polls-admin-console";

export const dynamic = "force-dynamic";

export default async function AdminElectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ election?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/admin/elections");
  }

  if (!canManageElections(profile)) {
    return (
      <HairlineSection
        eyebrow="Access Restricted"
        eyebrowTone="scarlet"
        title="Election Manager Permissions Required"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          Admin or <code className="font-tech">can_manage_elections</code>{" "}
          permissions are required to run chapter polls and elections.
        </p>
      </HairlineSection>
    );
  }

  const [{ election: requestedElectionId }, supabase] = await Promise.all([
    searchParams,
    createServerSupabaseClient(),
  ]);

  let elections: ElectionRow[] = [];
  let activeElection: ElectionRow | null = null;
  let positions: ElectionPositionRow[] = [];
  let nominations: ElectionNominationRow[] = [];
  const tallies: Record<string, TallySummary> = {};
  const nameMap: Record<string, string> = {};

  let polls: PollRow[] = [];
  const optionsByPoll: Record<string, PollOptionRow[]> = {};
  const talliesByPoll: Record<string, PollTallySummary> = {};

  if (supabase) {
    const [{ data: electionRows }, { data: pollRows }] = await Promise.all([
      supabase
        .from("elections")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("polls")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    elections = (electionRows ?? []) as ElectionRow[];
    polls = (pollRows ?? []) as PollRow[];

    if (polls.length > 0) {
      const pollIds = polls.map((p) => p.id);
      const { data: optRows } = await supabase
        .from("poll_options")
        .select("*")
        .in("poll_id", pollIds)
        .order("sort_order", { ascending: true });

      for (const opt of (optRows ?? []) as PollOptionRow[]) {
        if (!optionsByPoll[opt.poll_id]) optionsByPoll[opt.poll_id] = [];
        optionsByPoll[opt.poll_id].push(opt);
      }

      await Promise.all(
        polls.map(async (poll) => {
          const { data: tallyRows } = await supabase.rpc("get_poll_tally", {
            p_poll_id: poll.id,
          });
          talliesByPoll[poll.id] = summarizePollTally(
            (tallyRows ?? []) as RawPollTallyRow[],
            optionsByPoll[poll.id] ?? []
          );
        })
      );
    }

    activeElection =
      elections.find((e) => e.id === requestedElectionId) ??
      elections[0] ??
      null;

    if (activeElection) {
      const [{ data: posRows }, { data: nomRows }] = await Promise.all([
        supabase
          .from("election_positions")
          .select("*")
          .eq("election_id", activeElection.id)
          .order("sort_order", { ascending: true }),
        supabase
          .from("election_nominations")
          .select(
            "id, election_id, position_id, nominee_profile_id, nominated_by_profile_id, status, statement, notified_at, responded_at"
          )
          .eq("election_id", activeElection.id),
      ]);

      positions = (posRows ?? []) as ElectionPositionRow[];
      const rawNoms = (nomRows ?? []) as Omit<ElectionNominationRow, "nominee">[];

      const referencedProfileIds = Array.from(
        new Set(
          rawNoms
            .flatMap((n) => [n.nominee_profile_id, n.nominated_by_profile_id])
            .filter((id): id is string => Boolean(id))
        )
      );

      await Promise.all([
        referencedProfileIds.length > 0
          ? supabase
              .from("profiles")
              .select("id, full_name, uniqname, email")
              .in("id", referencedProfileIds)
              .then(({ data: profileRows }) => {
                for (const p of profileRows ?? []) {
                  nameMap[p.id as string] =
                    (p.full_name as string) ||
                    (p.uniqname as string) ||
                    (p.email as string);
                }
              })
          : Promise.resolve(),
        ...positions.map(async (p) => {
          const { data: tallyRows } = await supabase.rpc("get_position_tally", {
            p_position_id: p.id,
          });
          tallies[p.id] = summarizePositionTally(
            (tallyRows ?? []) as RawTallyRow[]
          );
        }),
      ]);

      nominations = rawNoms.map((n) => ({
        ...n,
        nominee: {
          id: n.nominee_profile_id,
          full_name: nameMap[n.nominee_profile_id] ?? "Member",
          email: "",
          uniqname: null,
        },
      }));
    }
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin Console · Voting &amp; Elections
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Polls, Officer Elections &amp; Secret Ballots
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            Open general chapter polls (such as bylaws amendments) with custom
            voter eligibility and result display settings, or run multi-office
            elections with strictly anonymized tallies.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/elections" />

      <HairlineSection
        eyebrow="General Voting & Bylaws"
        eyebrowTone="gold"
        title="Chapter Polls & Referendums"
      >
        <PollsAdminConsole
          polls={polls}
          optionsByPoll={optionsByPoll}
          talliesByPoll={talliesByPoll}
        />
      </HairlineSection>

      <HairlineSection
        eyebrow="Officer Elections"
        eyebrowTone="blue"
        title="Officer Nominations & Secret Ballots"
      >
        <ElectionsAdminConsole
          elections={elections}
          activeElection={activeElection}
          positions={positions}
          nominations={nominations}
          tallies={tallies}
          nameMap={nameMap}
        />
      </HairlineSection>
    </div>
  );
}
