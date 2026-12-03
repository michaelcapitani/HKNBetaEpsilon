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
  title: "Electing Requirements · IEEE-HKN Beta Epsilon",
  description:
    "One-semester electing requirements, service hours, and milestone targets for IEEE-Eta Kappa Nu Beta Epsilon candidates.",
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

export default async function ElectingRequirementsPage() {
  const [content, { semester, categories }] = await Promise.all([
    getSiteContentMap(["req_electing"]),
    getRequirementCategories("electee"),
  ]);
  const doc = content.req_electing;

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
      hint: "Info Session · Interview · Induction",
    },
  ];

  return (
    <div>
      <PageHero
        eyebrow={`${doc?.eyebrow || "Step 02 · Electing"} · ${semester.name}`}
        title={doc?.title || "Electing Requirements"}
        subtitle="One-semester service, tutoring, social, and professional credit targets for invited IEEE-Eta Kappa Nu candidates."
      />

      <RequirementsSubnav activePath="/requirements/electing" />

      <HairlineSection
        eyebrow={`${semester.name} Targets`}
        eyebrowTone="gold"
        title="Electee Credit Categories"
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
                status: <StatusLabel tone="pending" label="Required" />,
                accentTone: "gold",
              }))}
            />
          </div>

          <aside
            className="min-w-0 space-y-4 self-start rounded-[2px] border p-5 lg:col-span-4"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              borderTop: "3px solid var(--brand-gold)",
            }}
          >
            <div className="space-y-1">
              <div
                className="font-tech text-xs font-bold uppercase tracking-widest"
                style={{ color: "var(--brand-gold-ink)" }}
              >
                Electing Overview
              </div>
              <h3 className="font-editorial text-xl">
                Completing Your Electing Semester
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
