import Link from "next/link";
import { HairlineSection, ResponsiveLedger } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { PageHero } from "@/components/ui/page-hero";
import { QuickFactsBar, type QuickFactItem } from "@/components/ui/quick-facts-bar";
import { StatusLabel } from "@/components/ui/status-label";
import { RequirementsSubnav } from "@/components/requirements/requirements-subnav";
import { getRequirementCategories, getSiteContentMap } from "@/lib/cms/queries";
import type { RequirementCategory } from "@/lib/cms/types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Active Member Requirements · IEEE-HKN Beta Epsilon",
  description:
    "Semester service, community, and governance targets to maintain active standing in IEEE-Eta Kappa Nu Beta Epsilon.",
};

function formatTarget(value: number): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  return Number.isInteger(num) ? String(num) : num.toFixed(1).replace(/\.0$/, "");
}

function formatUnit(value: number, unit: RequirementCategory["unit"]): string {
  const n = Number(value);
  if (unit === "hours") return n === 1 ? "hr" : "hrs";
  if (unit === "events") return n === 1 ? "event" : "events";
  return n === 1 ? "pt" : "pts";
}

export default async function ActiveMemberRequirementsPage() {
  const [content, { semester, categories }] = await Promise.all([
    getSiteContentMap(["req_active"]),
    getRequirementCategories("active_member"),
  ]);
  const doc = content.req_active;

  let totalHours = 0;
  let totalEvents = 0;
  let totalPoints = 0;
  let hoursCount = 0;
  let eventsCount = 0;
  let pointsCount = 0;

  for (const cat of categories) {
    const val = Number(cat.target_value) || 0;
    if (cat.unit === "hours") {
      totalHours += val;
      hoursCount += 1;
    } else if (cat.unit === "events") {
      totalEvents += val;
      eventsCount += 1;
    } else if (cat.unit === "points") {
      totalPoints += val;
      pointsCount += 1;
    }
  }

  const factItems: QuickFactItem[] = [
    {
      label: "Total Hours",
      value: `${formatTarget(totalHours)} hrs`,
      hint: `${hoursCount} hour ${hoursCount === 1 ? "category" : "categories"}`,
    },
    {
      label: "Total Events",
      value: `${formatTarget(totalEvents)} events`,
      hint: `${eventsCount} event ${eventsCount === 1 ? "category" : "categories"}`,
    },
    ...(totalPoints > 0
      ? [
          {
            label: "Total Points",
            value: `${formatTarget(totalPoints)} pts`,
            hint: `${pointsCount} point ${pointsCount === 1 ? "category" : "categories"}`,
          },
        ]
      : []),
    {
      label: "Key Milestones",
      value: `${categories.length} Categories`,
      hint: "Voting · Office · Mentoring",
    },
  ];

  return (
    <div>
      <PageHero
        eyebrow={`${doc?.eyebrow || "Step 03 · Active Standing"} · ${semester.name}`}
        title={doc?.title || "Active Member Standing"}
        subtitle="Semester involvement targets for initiated IEEE-Eta Kappa Nu members to maintain voting rights and active standing."
      />

      <RequirementsSubnav activePath="/requirements/active-member" />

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
        <QuickFactsBar
          columns={factItems.length === 3 ? 3 : 4}
          items={factItems}
        />

        <div className="grid gap-8 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <ResponsiveLedger
              rows={categories.map((cat) => ({
                id: cat.id,
                primary: cat.name,
                secondary: cat.description,
                meta: (
                  <span
                    className="inline-flex items-center rounded-[2px] border px-2 py-0.5 font-tech text-xs font-semibold tabular-nums"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {formatTarget(cat.target_value)}{" "}
                    {formatUnit(cat.target_value, cat.unit)}
                  </span>
                ),
                status: <StatusLabel tone="approved" label="Active Track" />,
                accentTone: "blue",
              }))}
            />
          </div>

          <aside
            className="min-w-0 space-y-4 self-start rounded-[2px] border p-5 lg:col-span-4"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              borderTop: "3px solid var(--brand-ieee-blue)",
            }}
          >
            <div className="space-y-1">
              <div
                className="font-tech text-xs font-bold uppercase tracking-widest"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                Active Standing
              </div>
              <h3 className="font-editorial text-xl">
                Maintaining Active Standing
              </h3>
            </div>

            <MarkdownContent
              source={doc?.body_md || ""}
              className="text-sm [&_li]:text-sm [&_p]:text-sm"
            />

            <div
              className="border-t pt-3"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <Link
                href="/events"
                className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                Browse Upcoming Events →
              </Link>
            </div>
          </aside>
        </div>
      </HairlineSection>
    </div>
  );
}
