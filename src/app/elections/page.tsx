import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canManageElections, isHknMember } from "@/lib/auth/policy";
import type {
  ElectionNominationRow,
  ElectionPositionRow,
  ElectionRow,
  RawTallyRow,
  TallySummary,
} from "@/lib/elections/types";
import { summarizePositionTally } from "@/lib/elections/tally";
import { HairlineSection } from "@/components/ui/hairline-section";
import { ElectionsBoardClient } from "@/components/elections/elections-board-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Officer Elections",
  robots: { index: false, follow: false },
};

export default async function ElectionsPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/elections");
  }

  if (!isHknMember(profile)) {
    return (
      <HairlineSection
        eyebrow="HKN Members Only"
        eyebrowTone="blue"
        title="Chapter Officer Elections"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          Officer nominations and secret ballot voting are restricted to signed-in
          IEEE-HKN Beta Epsilon members.
        </p>
      </HairlineSection>
    );
  }

  const supabase = await createServerSupabaseClient();
  let election: ElectionRow | null = null;
  let positions: ElectionPositionRow[] = [];
  let nominations: ElectionNominationRow[] = [];
  let nomineeOptions: Array<{ id: string; full_name: string }> = [];
  let votedPositionIds: string[] = [];
  const closedTallies: Record<string, TallySummary> = {};

  if (supabase) {
    const { data: elections } = await supabase
      .from("elections")
      .select("*")
      .neq("status", "draft")
      .order("created_at", { ascending: false })
      .limit(1);

    election = ((elections ?? [])[0] ?? null) as ElectionRow | null;

    if (election) {
      const [{ data: posRows }, { data: nomRows }, { data: dirRows }] =
        await Promise.all([
          supabase
            .from("election_positions")
            .select("*")
            .eq("election_id", election.id)
            .order("sort_order", { ascending: true }),
          supabase
            .from("election_nominations")
            .select(
              "id, election_id, position_id, nominee_profile_id, nominated_by_profile_id, status, statement, notified_at, responded_at"
            )
            .eq("election_id", election.id),
          supabase.rpc("get_directory_members"),
        ]);

      positions = (posRows ?? []) as ElectionPositionRow[];
      nomineeOptions = ((dirRows ?? []) as Array<{ id: string; full_name: string }>).map(
        (m) => ({ id: m.id, full_name: m.full_name })
      );

      const dirNameMap = new Map(nomineeOptions.map((m) => [m.id, m.full_name]));
      nominations = ((nomRows ?? []) as Omit<ElectionNominationRow, "nominee">[]).map(
        (n) => ({
          ...n,
          nominee: {
            id: n.nominee_profile_id,
            full_name: dirNameMap.get(n.nominee_profile_id) ?? "HKN Member",
            email: "",
            uniqname: null,
          },
        })
      );

      if (positions.length > 0) {
        const closedPositions = positions.filter((p) => p.voting_status === "closed");
        const [{ data: receipts }] = await Promise.all([
          supabase
            .from("election_voter_receipts")
            .select("position_id")
            .eq("voter_profile_id", profile.id)
            .in(
              "position_id",
              positions.map((p) => p.id)
            ),
          ...closedPositions.map(async (p) => {
            const { data: tallyRows } = await supabase.rpc("get_position_tally", {
              p_position_id: p.id,
            });
            closedTallies[p.id] = summarizePositionTally(
              (tallyRows ?? []) as RawTallyRow[]
            );
          }),
        ]);
        votedPositionIds = (receipts ?? []).map((r) => r.position_id as string);
      }
    }
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-3">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            IEEE-HKN Beta Epsilon · Officer Elections
          </div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
                {election ? election.title : "Officer Elections"}
              </h1>
              <p className="max-w-2xl text-sm text-slate-200">
                {election?.description ||
                  "Nominate chapter leaders, accept or decline nominations, and cast strictly anonymous secret ballots."}
              </p>
            </div>
            {canManageElections(profile) && (
              <Link
                href="/admin/elections"
                className="inline-flex min-h-[44px] items-center border border-[#FFC72C] px-4 font-ui text-xs font-bold uppercase tracking-wider text-[#FFC72C] hover:bg-white/10"
              >
                Manage Elections →
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {election ? (
          <ElectionsBoardClient
            election={election}
            positions={positions}
            nominations={nominations}
            nomineeOptions={nomineeOptions}
            currentProfileId={profile.id}
            votedPositionIds={votedPositionIds}
            closedTallies={closedTallies}
          />
        ) : (
          <div
            className="border p-10 text-center space-y-3"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <h2 className="font-editorial text-2xl">No Active Election Cycle</h2>
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              When nominations open for the next officer board, the slate and
              ballot will appear here automatically.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
