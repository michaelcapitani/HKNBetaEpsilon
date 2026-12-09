import Link from "next/link";
import { HairlineSection, ResponsiveLedger } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { StatusLabel } from "@/components/ui/status-label";
import { RequirementsSubnav } from "@/components/requirements/requirements-subnav";
import { getRequirementCategories, getSiteContentMap } from "@/lib/cms/queries";

export const revalidate = 300;

export const metadata = {
  title: "Electing Requirements",
  description:
    "Service, tutoring, social, and chapter meeting requirements for IEEE-HKN Beta Epsilon electees at the University of Michigan.",
  alternates: { canonical: "/requirements/electing" },
};

function formatTargetUnit(value: number, unit: string): string {
  const trimmed = unit.trim();
  if (value === 1 && trimmed.endsWith("s") && trimmed.length > 1) {
    return `${value} ${trimmed.slice(0, -1)}`;
  }
  return `${value} ${trimmed}`;
}

export default async function ElectingRequirementsPage() {
  const [content, undergradResult, gradResult] = await Promise.all([
    getSiteContentMap(["req_electing"]),
    getRequirementCategories("electee_undergrad"),
    getRequirementCategories("electee_grad"),
  ]);
  const doc = content.req_electing;
  const semester = undergradResult.semester;
  const undergradCategories = undergradResult.categories;
  const gradCategories = gradResult.categories;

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
            {doc?.eyebrow || "Stage 02 · Electing"} · {semester.name}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            {doc?.title || "Electing Requirements"}
          </h1>
        </div>
      </section>

      <RequirementsSubnav activePath="/requirements/electing" />

      {doc?.body_md?.trim() && (
        <div className="mx-auto w-full px-4 pt-8 sm:px-6 lg:px-10 xl:px-14">
          <div
            className="border-l-4 p-4 sm:p-5 space-y-2"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--brand-gold)",
            }}
          >
            <div className="font-tech text-xs font-bold uppercase tracking-wider">
              Key Notes · Beyond Semester Targets
            </div>
            <div className="max-w-4xl text-sm">
              <MarkdownContent source={doc.body_md} />
            </div>
          </div>
        </div>
      )}

      <HairlineSection
        title={`${semester.name} Electing Targets`}
        action={
          <Link
            href="/requirements/active-member"
            className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Next: Active Member Standing →
          </Link>
        }
      >
        <div className="grid gap-10 xl:grid-cols-2">
          <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div
                  className="font-tech text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--brand-gold-ink)" }}
                >
                  Undergraduate Track
                </div>
                <h3 className="mt-1 font-editorial text-2xl font-normal">
                  Undergraduate Electee Targets
                </h3>
              </div>
            </div>
            <ResponsiveLedger
              rows={undergradCategories.map((cat) => ({
                id: cat.id,
                primary: cat.name,
                secondary: cat.description,
                meta: formatTargetUnit(cat.target_value, cat.unit),
                status: <StatusLabel tone="pending" label="Undergrad" />,
                accentTone: "gold",
              }))}
            />
          </div>

          <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div
                  className="font-tech text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Graduate Track
                </div>
                <h3 className="mt-1 font-editorial text-2xl font-normal">
                  Graduate Electee Targets
                </h3>
              </div>
            </div>
            <ResponsiveLedger
              rows={gradCategories.map((cat) => ({
                id: cat.id,
                primary: cat.name,
                secondary: cat.description,
                meta: formatTargetUnit(cat.target_value, cat.unit),
                status: <StatusLabel tone="pending" label="Grad" />,
                accentTone: "blue",
              }))}
            />
          </div>
        </div>
      </HairlineSection>
    </div>
  );
}
