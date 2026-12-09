import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";
import { RequirementsSubnav } from "@/components/requirements/requirements-subnav";
import { getActiveSemester } from "@/lib/cms/queries";

export const revalidate = 300;

export const metadata = {
  title: "Requirements",
  description:
    "Invitation eligibility, electing semester requirements, and active member standing for IEEE-Eta Kappa Nu Beta Epsilon at the University of Michigan.",
  alternates: { canonical: "/requirements" },
};

const STAGES = [
  {
    index: "01",
    title: "Invitation",
    href: "/requirements/invitation",
    cta: "Read Eligibility →",
    color: "var(--brand-ieee-blue)",
    description:
      "Academic standing thresholds for EE, CE, and CS juniors, seniors, and graduate students.",
  },
  {
    index: "02",
    title: "Electing",
    href: "/requirements/electing",
    cta: "View Electing Targets →",
    color: "var(--brand-gold-ink)",
    description:
      "One-semester service, tutoring, social, and professional credit targets for invited undergraduate and graduate electees.",
  },
  {
    index: "03",
    title: "Active Member",
    href: "/requirements/active-member",
    cta: "View Active Targets →",
    color: "var(--brand-scarlet)",
    description:
      "Semester involvement requirements for initiated IEEE-HKN members to maintain active standing.",
  },
] as const;

export default async function RequirementsHubPage() {
  const semester = await getActiveSemester();

  return (
    <div>
      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-14 space-y-2">
          <div
            className="font-tech text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Membership Pathways · {semester.name}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            IEEE-Eta Kappa Nu Requirements
          </h1>
          <p
            className="max-w-2xl text-sm sm:text-base leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Choose your stage below to view academic invitation criteria,
            electing semester targets, or active member standing requirements.
          </p>
        </div>
      </section>

      <RequirementsSubnav activePath="/requirements" />

      <HairlineSection title="Three-Stage Path to Active Standing">
        <div
          className="divide-y border-t border-b"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {STAGES.map((stage) => (
            <div
              key={stage.index}
              className="grid gap-4 py-6 sm:grid-cols-12 sm:items-center"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div className="flex items-baseline gap-4 sm:col-span-4">
                <span
                  className="font-tech text-xs font-bold tabular-nums"
                  style={{ color: stage.color }}
                >
                  {stage.index}
                </span>
                <h2 className="font-editorial text-2xl">{stage.title}</h2>
              </div>
              <p
                className="text-sm leading-relaxed sm:col-span-5"
                style={{ color: "var(--text-secondary)" }}
              >
                {stage.description}
              </p>
              <div className="sm:col-span-3 sm:text-right">
                <Link
                  href={stage.href}
                  className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  {stage.cta}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </HairlineSection>
    </div>
  );
}
