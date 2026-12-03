import { Mail } from "lucide-react";
import { HairlineSection } from "@/components/ui/hairline-section";
import { getActiveSemester, getLeadershipEntries } from "@/lib/cms/queries";
import type { LeadershipEntry, LeadershipGroup } from "@/lib/cms/types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Leadership",
  description:
    "Executive Board, Committee Chairs, and Faculty Advisors of the IEEE-Eta Kappa Nu Beta Epsilon Chapter at the University of Michigan.",
  alternates: { canonical: "/leadership" },
};

const GROUPS: { key: LeadershipGroup; eyebrow: string; title: string; tone: "blue" | "gold" | "scarlet" }[] = [
  {
    key: "executive_board",
    eyebrow: "Chapter Governance",
    title: "Executive Board",
    tone: "blue",
  },
  {
    key: "committee_chairs",
    eyebrow: "Operations & Programs",
    title: "Committee Chairs",
    tone: "gold",
  },
  {
    key: "faculty_advisors",
    eyebrow: "University of Michigan EECS",
    title: "Faculty Advisors",
    tone: "scarlet",
  },
];

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function LeadershipCard({ entry }: { entry: LeadershipEntry }) {
  return (
    <article
      className="flex flex-col justify-between border p-5 space-y-4"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-canvas)",
        borderTop: "3px solid #002855",
      }}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          {entry.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={entry.photo_url}
              alt={entry.full_name}
              className="h-14 w-14 shrink-0 border object-cover"
              style={{ borderColor: "var(--border-rule)" }}
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-14 w-14 shrink-0 items-center justify-center bg-[#002855] font-tech text-sm font-bold text-[#FFC72C]"
            >
              {getInitials(entry.full_name)}
            </div>
          )}

          <div className="min-w-0">
            <div
              className="font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              {entry.role_title}
            </div>
            <h3 className="font-editorial text-lg leading-snug truncate">
              {entry.full_name}
            </h3>
          </div>
        </div>

        <p
          className="text-sm leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          {entry.role_description}
        </p>
      </div>

      {entry.email && (
        <div
          className="border-t pt-3"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <a
            href={`mailto:${entry.email}`}
            className="inline-flex min-h-[44px] items-center gap-2 font-tech text-xs font-semibold hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            <Mail className="h-3.5 w-3.5" aria-hidden={true} />
            <span>{entry.email}</span>
          </a>
        </div>
      )}
    </article>
  );
}

export default async function LeadershipPage() {
  const [semester, entries] = await Promise.all([
    getActiveSemester(),
    getLeadershipEntries(),
  ]);

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-3">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Chapter Leadership · {semester.name}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Officers & Faculty Advisors
          </h1>
          <p className="max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
            Meet the student officers and EECS faculty advisors guiding the
            IEEE-Eta Kappa Nu Beta Epsilon Chapter.
          </p>
        </div>
      </section>

      {GROUPS.map((group) => {
        const items = entries.filter((e) => e.role_group === group.key);
        if (items.length === 0) return null;

        return (
          <HairlineSection
            key={group.key}
            eyebrow={group.eyebrow}
            eyebrowTone={group.tone}
            title={group.title}
          >
            <div
              className={
                items.length === 4
                  ? "grid gap-5 sm:grid-cols-2"
                  : "grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
              }
            >
              {items.map((entry) => (
                <LeadershipCard key={entry.id} entry={entry} />
              ))}
            </div>
          </HairlineSection>
        );
      })}
    </div>
  );
}
