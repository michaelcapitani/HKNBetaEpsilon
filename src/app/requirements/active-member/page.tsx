import Link from "next/link";
import { HairlineSection, ResponsiveLedger } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { StatusLabel } from "@/components/ui/status-label";
import { RequirementsSubnav } from "@/components/requirements/requirements-subnav";
import { getRequirementCategories, getSiteContentMap } from "@/lib/cms/queries";

export const revalidate = 300;

export const metadata = {
  title: "Active Member Requirements",
  description:
    "Semester service and participation standards for active members of IEEE-HKN Beta Epsilon at the University of Michigan.",
  alternates: { canonical: "/requirements/active-member" },
};

export default async function ActiveMemberRequirementsPage() {
  const [content, { semester, categories }] = await Promise.all([
    getSiteContentMap(["req_active"]),
    getRequirementCategories("active_member"),
  ]);
  const doc = content.req_active;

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
            {doc?.eyebrow || "Stage 03 · Active Standing"} · {semester.name}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            {doc?.title || "Active Member Standing"}
          </h1>
        </div>
      </section>

      <RequirementsSubnav activePath="/requirements/active-member" />

      {doc?.body_md?.trim() && (
        <div className="mx-auto w-full px-4 pt-8 sm:px-6 lg:px-10 xl:px-14">
          <div
            className="border-l-4 p-4 sm:p-5 space-y-2"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--brand-ieee-blue)",
            }}
          >
            <div className="font-tech text-xs font-bold uppercase tracking-wider">
              Good To Know
            </div>
            <div className="max-w-3xl text-sm">
              <MarkdownContent source={doc.body_md} />
            </div>
          </div>
        </div>
      )}

      <HairlineSection
        eyebrow={`${semester.name} Targets`}
        eyebrowTone="blue"
        title="Active Member Credit Categories"
        action={
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Sign In To Member Portal →
          </Link>
        }
      >
        <ResponsiveLedger
          rows={categories.map((cat) => ({
            id: cat.id,
            primary: cat.name,
            secondary: cat.description,
            meta: `${cat.target_value} ${
              cat.target_value === 1 && cat.unit.endsWith("s")
                ? cat.unit.slice(0, -1)
                : cat.unit
            }`,
            status: <StatusLabel tone="approved" label="Active Track" />,
            accentTone: "blue",
          }))}
        />
      </HairlineSection>
    </div>
  );
}
