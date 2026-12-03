import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";
import { PageHero } from "@/components/ui/page-hero";
import { RequirementsSubnav } from "@/components/requirements/requirements-subnav";
import { RequirementsTrackTabs } from "@/components/requirements/requirements-track-tabs";
import { getRequirementCategories } from "@/lib/cms/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Requirements · IEEE-HKN Beta Epsilon",
  description:
    "Invitation eligibility, electing semester requirements, and active member standing for IEEE-Eta Kappa Nu Beta Epsilon at the University of Michigan.",
};

export default async function RequirementsHubPage() {
  const { semester, categories } = await getRequirementCategories();
  const electeeCount = categories.filter((c) => c.track === "electee").length;
  const activeCount = categories.filter((c) => c.track === "active_member").length;

  return (
    <div>
      <PageHero
        eyebrow={`Membership Pathways · ${semester.name}`}
        title="IEEE-Eta Kappa Nu Requirements"
        subtitle="Explore academic invitation criteria, one-semester electing targets, and active member standing for the Beta Epsilon Chapter."
      />

      <RequirementsSubnav activePath="/requirements" />

      <HairlineSection
        eyebrow="Three-Stage Path"
        eyebrowTone="blue"
        title="Invitation, Electing & Active Standing"
      >
        <div
          className="grid divide-y rounded-[2px] border md:grid-cols-3 md:divide-x md:divide-y-0"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div className="min-w-0 space-y-3 p-6" style={{ borderColor: "var(--border-rule)" }}>
            <div
              className="font-tech text-xs font-bold uppercase tracking-widest"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Step 01 · Academic Cutoff
            </div>
            <h2 className="font-editorial text-2xl">Invitation</h2>
            <div
              className="font-tech text-lg font-bold tabular-nums"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Top 25% Jr / 33% Sr
            </div>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Academic standing thresholds for EE, CE, and CS juniors, seniors, and graduate students.
            </p>
            <Link
              href="/requirements/invitation"
              className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Read Eligibility →
            </Link>
          </div>

          <div className="min-w-0 space-y-3 p-6" style={{ borderColor: "var(--border-rule)" }}>
            <div
              className="font-tech text-xs font-bold uppercase tracking-widest"
              style={{ color: "var(--brand-gold-ink)" }}
            >
              Step 02 · {electeeCount} Categories
            </div>
            <h2 className="font-editorial text-2xl">Electing</h2>
            <div
              className="font-tech text-lg font-bold tabular-nums"
              style={{ color: "var(--brand-gold-ink)" }}
            >
              1 Semester
            </div>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Service, tutoring, social, and professional credit targets for invited candidates.
            </p>
            <Link
              href="/requirements/electing"
              className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              View Electing Targets →
            </Link>
          </div>

          <div className="min-w-0 space-y-3 p-6" style={{ borderColor: "var(--border-rule)" }}>
            <div
              className="font-tech text-xs font-bold uppercase tracking-widest"
              style={{ color: "var(--brand-scarlet)" }}
            >
              Step 03 · {activeCount} Categories
            </div>
            <h2 className="font-editorial text-2xl">Active Member</h2>
            <div
              className="font-tech text-lg font-bold tabular-nums"
              style={{ color: "var(--brand-scarlet)" }}
            >
              Annual Standing
            </div>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Semester involvement requirements for initiated IEEE-HKN members to maintain active standing.
            </p>
            <Link
              href="/requirements/active-member"
              className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              View Active Targets →
            </Link>
          </div>
        </div>
      </HairlineSection>

      <HairlineSection
        eyebrow={`${semester.name} Credit Summary`}
        eyebrowTone="gold"
        title="Active Semester Target Overview"
      >
        <RequirementsTrackTabs
          categories={categories}
          semesterName={semester.name}
        />
      </HairlineSection>
    </div>
  );
}
