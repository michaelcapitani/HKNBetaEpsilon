import { LeadershipRosterClient } from "@/components/leadership/leadership-roster-client";
import { PageHero } from "@/components/ui/page-hero";
import { getActiveSemester, getLeadershipEntries } from "@/lib/cms/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Leadership · IEEE-HKN Beta Epsilon",
  description:
    "Executive Board, Committee Chairs, and Faculty Advisors of the IEEE-Eta Kappa Nu Beta Epsilon Chapter at the University of Michigan.",
};

export default async function LeadershipPage() {
  const [semester, entries] = await Promise.all([
    getActiveSemester(),
    getLeadershipEntries(),
  ]);

  return (
    <div>
      <PageHero
        eyebrow={`${semester.name} · Beta Epsilon Chapter`}
        title="Chapter Leadership"
        subtitle="Student officers and EECS faculty advisors guiding the IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter, a Voluntary Student Organization at the University of Michigan."
      />

      <div
        style={{
          backgroundColor: "var(--bg-canvas)",
        }}
      >
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
          <LeadershipRosterClient entries={entries} />
        </div>
      </div>
    </div>
  );
}
