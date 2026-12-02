import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canManageElections } from "@/lib/auth/policy";
import type {
  ElectionNominationRow,
  ElectionPositionRow,
  ElectionRow,
  RawTallyRow,
  TallySummary,
} from "@/lib/elections/types";
import { summarizePositionTally } from "@/lib/elections/tally";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { ElectionsAdminConsole } from "@/components/admin/elections-admin-console";

export const dynamic = "force-dynamic";

export default async function AdminElectionsPage() {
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
          permissions are required to run chapter elections.
        </p>
      </HairlineSection>
    );
  }

  const supabase = await createServerSupabaseClient();
  let elections: ElectionRow[] = [];
  let positions: ElectionPositionRow[] = [];
  let nominations: ElectionNominationRow[] = [];
  const tallies: Record<string, TallySummary> = {};
  const nameMap: Record<string, string> = {};

  if (supabase) {
    const [{ data: electionRows }, { data: profileRows }] = await Promise.all([
      supabase
        .from("elections")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("profiles").select("id, full_name, uniqname, email"),
    ]);

    elections = (electionRows ?? []) as ElectionRow[];
    for (const p of profileRows ?? []) {
      nameMap[p.id as string] =
        (p.full_name as string) || (p.uniqname as string) || (p.email as string);
    }

    const active = elections[0] ?? null;
    if (active) {
      const [{ data: posRows }, { data: nomRows }] = await Promise.all([
        supabase
          .from("election_positions")
          .select("*")
          .eq("election_id", active.id)
          .order("sort_order", { ascending: true }),
        supabase
          .from("election_nominations")
          .select(
            "id, election_id, position_id, nominee_profile_id, nominated_by_profile_id, status, statement, notified_at, responded_at"
          )
          .eq("election_id", active.id),
      ]);

      positions = (posRows ?? []) as ElectionPositionRow[];
      nominations = ((nomRows ?? []) as Omit<ElectionNominationRow, "nominee">[]).map(
        (n) => ({
          ...n,
          nominee: {
            id: n.nominee_profile_id,
            full_name: nameMap[n.nominee_profile_id] ?? "Member",
            email: "",
            uniqname: null,
          },
        })
      );

      await Promise.all(
        positions.map(async (p) => {
          const { data: tallyRows } = await supabase.rpc("get_position_tally", {
            p_position_id: p.id,
          });
          tallies[p.id] = summarizePositionTally(
            (tallyRows ?? []) as RawTallyRow[]
          );
        })
      );
    }
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin Console · Officer Elections
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Elections, Nominations & Secret Ballots
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            Open 2-week nomination boards, control live in-person secret
            ballots, view strictly anonymized tallies, and drop candidates down
            to subsequent offices.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/elections" />

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <ElectionsAdminConsole
          elections={elections}
          activeElection={elections[0] ?? null}
          positions={positions}
          nominations={nominations}
          tallies={tallies}
          nameMap={nameMap}
        />
      </div>
    </div>
  );
}
