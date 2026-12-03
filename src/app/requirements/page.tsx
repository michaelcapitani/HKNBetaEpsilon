import Link from "next/link";
import { HairlineSection, ResponsiveLedger } from "@/components/ui/hairline-section";
import { StatusLabel } from "@/components/ui/status-label";
import { RequirementsSubnav } from "@/components/requirements/requirements-subnav";
import { getRequirementCategories } from "@/lib/cms/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Requirements",
  description:
    "Invitation eligibility, electing semester requirements, and active member standing for IEEE-Eta Kappa Nu Beta Epsilon at the University of Michigan.",
  alternates: { canonical: "/requirements" },
};

export default async function RequirementsHubPage() {
  const { semester, categories } = await getRequirementCategories();
  const undergradCount = categories.filter(
    (c) => c.track === "electee_undergrad"
  ).length;
  const gradCount = categories.filter((c) => c.track === "electee_grad").length;
  const electeeCount = undergradCount + gradCount;
  const activeCount = categories.filter(
    (c) => c.track === "active_member"
  ).length;

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-3">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Membership Pathways · {semester.name}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            IEEE-Eta Kappa Nu Requirements
          </h1>
          <p className="max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
            Explore academic invitation criteria, electing semester targets, and
            active member standing for the Beta Epsilon Chapter.
          </p>
        </div>
      </section>

      <RequirementsSubnav activePath="/requirements" />

      <HairlineSection
        eyebrow="Three-Stage Path"
        eyebrowTone="blue"
        title="Invitation, Electing & Active Standing"
      >
        <div
          className="grid divide-y border md:grid-cols-3 md:divide-x md:divide-y-0"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div className="p-6 space-y-3" style={{ borderColor: "var(--border-rule)" }}>
            <div className="font-tech text-xs font-bold uppercase tracking-widest" style={{ color: "var(--brand-ieee-blue)" }}>
              Step 01
            </div>
            <h2 className="font-editorial text-2xl">Invitation</h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Academic standing thresholds for EE, CE, and CS juniors, seniors, and graduate students.
            </p>
            <Link
              href="/requirements/invitation"
              className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Read Eligibility →
            </Link>
          </div>

          <div className="p-6 space-y-3" style={{ borderColor: "var(--border-rule)" }}>
            <div className="font-tech text-xs font-bold uppercase tracking-widest" style={{ color: "var(--status-pending)" }}>
              Step 02 · {electeeCount} Categories
            </div>
            <h2 className="font-editorial text-2xl">Electing</h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              One-semester service, tutoring, social, and professional credit targets for invited candidates.
            </p>
            <Link
              href="/requirements/electing"
              className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              View Electing Targets →
            </Link>
          </div>

          <div className="p-6 space-y-3" style={{ borderColor: "var(--border-rule)" }}>
            <div className="font-tech text-xs font-bold uppercase tracking-widest" style={{ color: "var(--brand-scarlet)" }}>
              Step 03 · {activeCount} Categories
            </div>
            <h2 className="font-editorial text-2xl">Active Member</h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Semester involvement requirements for initiated IEEE-HKN members to maintain active standing.
            </p>
            <Link
              href="/requirements/active-member"
              className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider"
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
        <ResponsiveLedger
          rows={categories.map((cat) => {
            const isElectee =
              cat.track === "electee_undergrad" || cat.track === "electee_grad";
            const trackLabel =
              cat.track === "electee_undergrad"
                ? "Undergrad Electee"
                : cat.track === "electee_grad"
                  ? "Grad Electee"
                  : "Active";
            return {
              id: cat.id,
              primary: cat.name,
              secondary: cat.description,
              meta: `${cat.target_value} ${cat.unit}`,
              status: (
                <StatusLabel
                  tone={isElectee ? "pending" : "approved"}
                  label={trackLabel}
                />
              ),
              accentTone: isElectee ? "gold" : "blue",
            };
          })}
        />
      </HairlineSection>
    </div>
  );
}
