import Link from "next/link";
import { HairlineSection, ResponsiveLedger } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { StatusLabel } from "@/components/ui/status-label";
import { RequirementsSubnav } from "@/components/requirements/requirements-subnav";
import { getRequirementCategories, getSiteContentMap } from "@/lib/cms/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Electing Requirements",
  description:
    "Service, tutoring, social, and chapter meeting requirements for IEEE-HKN Beta Epsilon electees at the University of Michigan.",
  alternates: { canonical: "/requirements/electing" },
};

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
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-12 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            {doc?.eyebrow || "Step 02 · Electing"} · {semester.name}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            {doc?.title || "Electing Requirements"}
          </h1>
        </div>
      </section>

      <RequirementsSubnav activePath="/requirements/electing" />

      {doc?.body_md?.trim() && (
        <div className="mx-auto w-full max-w-[1680px] px-4 pt-8 sm:px-6 lg:px-10">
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
            <div className="max-w-3xl text-sm">
              <MarkdownContent source={doc.body_md} />
            </div>
          </div>
        </div>
      )}

      <HairlineSection
        eyebrow={`${semester.name} · Undergraduate Track`}
        eyebrowTone="gold"
        title="Undergraduate Electee Targets"
      >
        <ResponsiveLedger
          rows={undergradCategories.map((cat) => ({
            id: cat.id,
            primary: cat.name,
            secondary: cat.description,
            meta: `${cat.target_value} ${cat.unit}`,
            status: <StatusLabel tone="pending" label="Undergrad" />,
            accentTone: "gold",
          }))}
        />
      </HairlineSection>

      <HairlineSection
        eyebrow={`${semester.name} · Graduate Track`}
        eyebrowTone="blue"
        title="Graduate Electee Targets"
        action={
          <Link
            href="/requirements/active-member"
            className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Next: Active Member Standing →
          </Link>
        }
      >
        <ResponsiveLedger
          rows={gradCategories.map((cat) => ({
            id: cat.id,
            primary: cat.name,
            secondary: cat.description,
            meta: `${cat.target_value} ${cat.unit}`,
            status: <StatusLabel tone="pending" label="Grad" />,
            accentTone: "blue",
          }))}
        />
      </HairlineSection>
    </div>
  );
}
