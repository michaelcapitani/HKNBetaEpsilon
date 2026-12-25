import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Award, ExternalLink, GraduationCap, Users } from "lucide-react";
import { HairlineSection } from "@/components/ui/hairline-section";
import { DisclosureRow } from "@/components/ui/disclosure-row";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { getChapterAwards, getSiteContentMap } from "@/lib/cms/queries";
import { createPublicSupabaseClient } from "@/lib/supabase/server";
import type { ChapterAward } from "@/lib/cms/types";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Awards & Traditions",
  description:
    "IEEE-HKN Key Chapter & Outstanding Chapter Awards, the annual IEEE-HKN Professor of the Year Awards (ECE & CSE), and the IEEE-HKN Student-Faculty Mixer at the University of Michigan.",
  alternates: { canonical: "/awards" },
  openGraph: {
    title: "Awards & Traditions | IEEE-HKN Beta Epsilon",
    description:
      "Key Chapter & Outstanding Chapter Awards, Professor of the Year Awards (ECE & CSE), and the IEEE-HKN Student-Faculty Mixer at UMich.",
    url: "/awards",
  },
  twitter: {
    card: "summary_large_image",
    title: "Awards & Traditions | IEEE-HKN Beta Epsilon",
    description:
      "National IEEE-HKN chapter honors and annual EECS teaching awards at the University of Michigan.",
  },
};

const KEY_CHAPTER_YEARS = [
  "2014",
  "2015",
  "2017",
  "2018",
  "2019–2020",
  "2020–2021",
  "2021–2022",
  "2022–2023",
  "2023–2024",
  "2024–2025",
];

const OUTSTANDING_CHAPTER_YEARS = [
  "2019",
  "2020",
  "2021",
  "2021–2022",
  "2022–2023",
  "2023–2024",
];

interface ProfAwardEntry {
  id: string;
  academic_year: string;
  professor_name: string;
  department: string | null;
  citation: string | null;
  story_url: string | null;
  sort_order: number;
}

interface ProfAwardYear {
  year: string;
  ece?: ProfAwardEntry;
  cse?: ProfAwardEntry;
  others: ProfAwardEntry[];
}

interface ChapterAwardWithStory extends ChapterAward {
  story_url?: string | null;
}

function groupProfessorAwardsByYear(entries: ProfAwardEntry[]): ProfAwardYear[] {
  const map = new Map<string, ProfAwardYear>();
  for (const entry of entries) {
    const year = entry.academic_year.trim();
    if (!map.has(year)) {
      map.set(year, { year, others: [] });
    }
    const bucket = map.get(year)!;
    const dept = (entry.department ?? "").trim().toUpperCase();
    if (dept === "ECE" && !bucket.ece) {
      bucket.ece = entry;
    } else if (dept === "CSE" && !bucket.cse) {
      bucket.cse = entry;
    } else {
      bucket.others.push(entry);
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    b.year.localeCompare(a.year, undefined, { numeric: true })
  );
}

const FALLBACK_PROF_ARCHIVE_ROWS: readonly ProfAwardEntry[] = [
  {
    id: "fallback-2026-ece",
    academic_year: "2026",
    professor_name: "David Wentzloff",
    department: "ECE",
    citation: null,
    story_url:
      "https://ece.engin.umich.edu/stories/david-wentzloff-voted-2026-hkn-professor-of-the-year-in-ece",
    sort_order: 1,
  },
  {
    id: "fallback-2026-cse",
    academic_year: "2026",
    professor_name: "Marcus Darden",
    department: "CSE",
    citation: null,
    story_url:
      "https://cse.engin.umich.edu/stories/marcus-darden-voted-2026-hkn-professor-of-the-year-in-cse",
    sort_order: 2,
  },
  {
    id: "fallback-2025-ece",
    academic_year: "2025",
    professor_name: "Leland Pierce",
    department: "ECE",
    citation: null,
    story_url:
      "https://ece.engin.umich.edu/stories/leland-pierce-receives-2025-hkn-professor-of-the-year-award-for-ece",
    sort_order: 3,
  },
  {
    id: "fallback-2025-cse",
    academic_year: "2025",
    professor_name: "Mark Brehob",
    department: "CSE",
    citation: null,
    story_url:
      "https://cse.engin.umich.edu/stories/mark-brehob-voted-2025-hkn-professor-of-the-year-in-cse",
    sort_order: 4,
  },
  {
    id: "fallback-2024-ece",
    academic_year: "2024",
    professor_name: "Stéphane Lafortune",
    department: "ECE",
    citation: null,
    story_url:
      "https://ece.engin.umich.edu/stories/stephane-lafortune-voted-2024-hkn-professor-of-the-year",
    sort_order: 5,
  },
  {
    id: "fallback-2024-cse",
    academic_year: "2024",
    professor_name: "James Juett",
    department: "CSE",
    citation: null,
    story_url:
      "https://cse.engin.umich.edu/stories/james-juett-voted-2024-hkn-professor-of-the-year",
    sort_order: 6,
  },
  {
    id: "fallback-2023-ece",
    academic_year: "2023",
    professor_name: "Peter Seiler",
    department: "ECE",
    citation: null,
    story_url:
      "https://ece.engin.umich.edu/stories/peter-seiler-voted-2023-hkn-professor-of-the-year",
    sort_order: 7,
  },
  {
    id: "fallback-2023-cse",
    academic_year: "2023",
    professor_name: "Andrew DeOrio",
    department: "CSE",
    citation: null,
    story_url:
      "https://cse.engin.umich.edu/stories/andrew-deorio-voted-2023-hkn-professor-of-the-year-in-cse",
    sort_order: 8,
  },
  {
    id: "fallback-2022-ece",
    academic_year: "2022",
    professor_name: "Jeffrey Fessler",
    department: "ECE",
    citation: null,
    story_url:
      "https://ece.engin.umich.edu/stories/jeffrey-fessler-voted-2022-hkn-professor-of-the-year-for-ece",
    sort_order: 9,
  },
  {
    id: "fallback-2022-cse",
    academic_year: "2022",
    professor_name: "David Paoletti",
    department: "CSE",
    citation: null,
    story_url:
      "https://cse.engin.umich.edu/stories/david-paoletti-voted-2022-hkn-professor-of-the-year-in-cse",
    sort_order: 10,
  },
  {
    id: "fallback-2021-ece",
    academic_year: "2021",
    professor_name: "Sandeep Pradhan",
    department: "ECE",
    citation: null,
    story_url:
      "https://ece.engin.umich.edu/stories/sandeep-pradhan-named-eces-2021-hkn-professor-of-the-year",
    sort_order: 11,
  },
  {
    id: "fallback-2021-cse",
    academic_year: "2021",
    professor_name: "Jonathan Beaumont",
    department: "CSE",
    citation: null,
    story_url:
      "https://cse.engin.umich.edu/stories/jonathan-beaumont-named-cses-hkn-professor-of-the-year",
    sort_order: 12,
  },
  {
    id: "fallback-2020-ece",
    academic_year: "2020",
    professor_name: "Fred Terry",
    department: "ECE",
    citation: null,
    story_url:
      "https://ece.engin.umich.edu/stories/prof-fred-terry-voted-2020-hkn-professor-of-the-year-in-ece",
    sort_order: 13,
  },
  {
    id: "fallback-2020-cse",
    academic_year: "2020",
    professor_name: "Westley Weimer",
    department: "CSE",
    citation: null,
    story_url:
      "https://cse.engin.umich.edu/stories/westley-weimer-voted-2020-hkn-professor-of-the-year-in-cse",
    sort_order: 14,
  },
  {
    id: "fallback-2019-ece",
    academic_year: "2019",
    professor_name: "Stéphane Lafortune",
    department: "ECE",
    citation: null,
    story_url:
      "https://ece.engin.umich.edu/stories/stephane-lafortune-voted-hkn-2019-professor-of-the-year-in-ece",
    sort_order: 15,
  },
  {
    id: "fallback-2019-cse",
    academic_year: "2019",
    professor_name: "Peter Chen",
    department: "CSE",
    citation: null,
    story_url:
      "https://cse.engin.umich.edu/stories/peter-chen-voted-2019-hkn-professor-of-the-year-in-cse",
    sort_order: 16,
  },
  {
    id: "fallback-2018-ece",
    academic_year: "2018",
    professor_name: "Fawwaz Ulaby",
    department: "ECE",
    citation: null,
    story_url:
      "https://ece.engin.umich.edu/stories/fawwaz-ulaby-voted-2018-hkn-ece-professor-of-the-year",
    sort_order: 17,
  },
  {
    id: "fallback-2018-cse",
    academic_year: "2018",
    professor_name: "Andrew DeOrio",
    department: "CSE",
    citation: null,
    story_url:
      "https://cse.engin.umich.edu/stories/andrew-deorio-voted-hkn-professor-of-the-year-for-cse",
    sort_order: 18,
  },
  {
    id: "fallback-2017-ece",
    academic_year: "2017",
    professor_name: "Parag Deotare",
    department: "ECE",
    citation: null,
    story_url:
      "https://ece.engin.umich.edu/stories/parag-deotare-voted-hkn-professor-of-the-year-for-ece",
    sort_order: 19,
  },
  {
    id: "fallback-2017-cse",
    academic_year: "2017",
    professor_name: "James Juett",
    department: "CSE",
    citation: null,
    story_url:
      "https://cse.engin.umich.edu/stories/james-juett-voted-hkn-professor-of-the-year-for-cse",
    sort_order: 20,
  },
  {
    id: "fallback-2016-ece",
    academic_year: "2016",
    professor_name: "Jeffrey Fessler",
    department: "ECE",
    citation: null,
    story_url:
      "https://ece.engin.umich.edu/stories/jeff-fessler-voted-hkn-professor-of-the-year-for-ece",
    sort_order: 21,
  },
  {
    id: "fallback-2016-cse",
    academic_year: "2016",
    professor_name: "Marcus Darden",
    department: "CSE",
    citation: null,
    story_url:
      "https://cse.engin.umich.edu/stories/marcus-darden-voted-hkn-professor-of-the-year-for-cse",
    sort_order: 22,
  },
];

async function getProfessorAwards(): Promise<ProfAwardEntry[]> {
  try {
    const supabase = createPublicSupabaseClient();
    if (!supabase) return [...FALLBACK_PROF_ARCHIVE_ROWS];

    const { data, error } = await supabase
      .from("professor_of_the_year_awards")
      .select(
        "id, academic_year, professor_name, department, citation, story_url, sort_order"
      )
      .order("academic_year", { ascending: false })
      .order("sort_order", { ascending: true });

    if (error || !data || data.length === 0) {
      return [...FALLBACK_PROF_ARCHIVE_ROWS];
    }
    return data as ProfAwardEntry[];
  } catch {
    return [...FALLBACK_PROF_ARCHIVE_ROWS];
  }
}

async function getChapterAwardsWithStory(): Promise<ChapterAwardWithStory[]> {
  try {
    const supabase = createPublicSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("chapter_awards")
        .select(
          "id, title, award_year, category, description, story_url, sort_order, is_active"
        )
        .eq("is_active", true)
        .order("sort_order", { ascending: true });
      if (!error && data && data.length > 0) {
        return data as ChapterAwardWithStory[];
      }
    }
  } catch {
    // Fall back to shared CMS helper if story_url column is not migrated yet
  }
  return getChapterAwards();
}

function ProfAwardLink({
  entry,
  prefix,
}: {
  entry?: ProfAwardEntry;
  prefix?: string;
}) {
  if (!entry) {
    return (
      <span className="text-xs" style={{ color: "var(--text-muted)" }}>
        —
      </span>
    );
  }
  const label = prefix ? `${prefix}: ${entry.professor_name}` : entry.professor_name;
  return (
    <div className="space-y-0.5">
      {entry.story_url ? (
        <a
          href={entry.story_url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-[44px] items-center gap-1.5 font-ui text-sm font-semibold hover:underline"
          style={{ color: "var(--brand-ieee-blue)" }}
        >
          <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
          <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
        </a>
      ) : (
        <span className="inline-flex min-h-[44px] items-center gap-1.5 font-ui text-sm font-semibold">
          <GraduationCap
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: "var(--brand-ieee-blue)" }}
            aria-hidden="true"
          />
          <span>{label}</span>
        </span>
      )}
      {entry.citation && (
        <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          {entry.citation}
        </p>
      )}
    </div>
  );
}

function ensureIeeeHknProfPrefix(text: string): string {
  return text.replace(
    /(?:IEEE-)?\bHKN Professor of the Year\b/g,
    "IEEE-HKN Professor of the Year"
  );
}

export default async function AwardsAndTraditionsPage() {
  const [content, awards, profEntries] = await Promise.all([
    getSiteContentMap(["awards_faculty_mixer", "awards_prof_of_year"]),
    getChapterAwardsWithStory(),
    getProfessorAwards(),
  ]);

  const mixer = content.awards_faculty_mixer;
  const profIntro = content.awards_prof_of_year;
  const groupedProfRows = groupProfessorAwardsByYear(profEntries);
  const recentProfRows = groupedProfRows.slice(0, 3);
  const earlierProfRows = groupedProfRows.slice(3);
  const keyAward = awards.find((a) => a.title.toLowerCase().includes("key"));
  const outstandingAward = awards.find((a) =>
    a.title.toLowerCase().includes("outstanding")
  );
  const earliestYear =
    earlierProfRows.length > 0
      ? earlierProfRows[earlierProfRows.length - 1]?.year
      : undefined;
  const latestEarlierYear =
    earlierProfRows.length > 0 ? earlierProfRows[0]?.year : undefined;

  return (
    <div>
      {/* Hero */}
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full px-4 py-12 sm:px-6 lg:px-10 xl:px-14 space-y-3">
          <div className="font-tech text-xs font-semibold uppercase tracking-wider text-[#FFC72C]">
            Beta Epsilon Chapter · Recognition &amp; Community
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Chapter Awards &amp; EECS Traditions
          </h1>
          <p className="max-w-3xl text-sm sm:text-base text-slate-200 leading-relaxed">
            Celebrating Beta Epsilon&apos;s national IEEE-HKN Key &amp;
            Outstanding Chapter honors, our annual student-voted IEEE-HKN
            Professor of the Year Awards in ECE and CSE, and the IEEE-HKN
            Student-Faculty Mixer.
          </p>
        </div>
      </section>

      {/* Section 1: National IEEE-HKN Awards & Badge Showcase */}
      <HairlineSection
        id="chapter-awards"
        eyebrow="IEEE-HKN National Recognition"
        eyebrowTone="gold"
        title="Key Chapter & Outstanding Chapter Awards"
        action={
          <a
            href="https://hkn.ieee.org/hkn-chapters/all-chapters/beta_epsilon"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center gap-1.5 font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            <span>Beta Epsilon on hkn.ieee.org</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        }
      >
        <div className="space-y-8">
          <figure
            className="border overflow-hidden"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div className="bg-white p-4 sm:p-6">
              <Image
                src="/images/hkn-chapter-awards.jpg"
                alt="IEEE-HKN Beta Epsilon Key Chapter Awards (2014–2025) and Outstanding Chapter Awards (2019–2024)"
                width={1024}
                height={384}
                priority
                sizes="(max-width: 1024px) 100vw, 1024px"
                className="mx-auto h-auto w-full max-w-5xl object-contain"
              />
            </div>
            <figcaption
              className="border-t px-4 py-2 font-tech text-xs uppercase tracking-wider"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-muted)",
              }}
            >
              IEEE-HKN National Award Seals · Key Chapter (2014–2025) &amp; Outstanding Chapter (2019–2024)
            </figcaption>
          </figure>

          <div className="grid gap-8 lg:grid-cols-2">
            <div
              className="border-t-2 pt-5 space-y-4"
              style={{
                borderColor: "var(--brand-ieee-blue)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="font-tech text-xs font-bold uppercase tracking-widest tabular-nums"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  10× Honoree
                </span>
                <Award
                  className="h-4 w-4"
                  style={{ color: "var(--brand-ieee-blue)" }}
                  aria-hidden="true"
                />
              </div>
              <h3 className="font-editorial text-2xl">
                IEEE-HKN Key Chapter Award
              </h3>
              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {keyAward?.description ||
                  "Awarded to chapters that maintain strong governance, consistent reporting, regular inductions, and active student engagement."}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {KEY_CHAPTER_YEARS.map((yr) => (
                  <span
                    key={yr}
                    className="border px-2.5 py-1 font-tech text-xs font-semibold tabular-nums"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    {yr}
                  </span>
                ))}
              </div>
              {keyAward?.story_url && (
                <div className="flex flex-wrap gap-4 pt-1 text-xs font-tech">
                  <a
                    href={keyAward.story_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1 uppercase font-bold hover:underline"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    <span>Read Story</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>

            <div
              className="border-t-2 pt-5 space-y-4"
              style={{
                borderColor: "var(--brand-gold)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="font-tech text-xs font-bold uppercase tracking-widest tabular-nums"
                  style={{ color: "var(--brand-gold-ink)" }}
                >
                  6 Consecutive Years
                </span>
                <Award
                  className="h-4 w-4"
                  style={{ color: "var(--brand-gold-ink)" }}
                  aria-hidden="true"
                />
              </div>
              <h3 className="font-editorial text-2xl">
                IEEE-HKN Outstanding Chapter Award
              </h3>
              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {outstandingAward?.description ||
                  "IEEE-HKN's highest chapter distinction, recognizing Beta Epsilon among the top chapters worldwide for tutoring, community service, and leadership."}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {OUTSTANDING_CHAPTER_YEARS.map((yr) => (
                  <span
                    key={yr}
                    className="border px-2.5 py-1 font-tech text-xs font-semibold tabular-nums"
                    style={{
                      borderColor: "var(--brand-gold)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    {yr}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-4 pt-1 text-xs font-tech">
                {outstandingAward?.story_url && (
                  <a
                    href={outstandingAward.story_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1 uppercase font-bold hover:underline"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    <span>Award Feature</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
                <a
                  href="https://ece.engin.umich.edu/stories/hkn-earns-outstanding-chapter-award"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1 uppercase font-bold hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  <span>U-M ECE Feature</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                <a
                  href="https://cse.engin.umich.edu/stories/outstanding-chapter-award-for-michigans-ieee-hkn-honor-society"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1 uppercase font-bold hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  <span>U-M CSE Feature</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </HairlineSection>

      {/* Section 2: IEEE-HKN Professor of the Year Awards (ECE & CSE) */}
      <HairlineSection
        id="professor-of-the-year"
        eyebrow={profIntro?.eyebrow || "Student-Voted Teaching Honor"}
        eyebrowTone="blue"
        title={ensureIeeeHknProfPrefix(
          profIntro?.title || "IEEE-HKN Professor of the Year Awards"
        )}
      >
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <MarkdownContent
              source={ensureIeeeHknProfPrefix(profIntro?.body_md || "")}
            />
          </div>

          <div className="lg:col-span-8 space-y-5">
            {/* Mobile Stacked Recent Recipients */}
            <div
              className="divide-y border-t border-b md:hidden"
              style={{ borderColor: "var(--border-rule)" }}
            >
              {recentProfRows.map((row) => (
                <div
                  key={row.year}
                  className="py-4 space-y-2"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <div className="font-tech text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                    {row.year}
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                      ECE Professor of the Year
                    </div>
                    <ProfAwardLink entry={row.ece} />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                      CSE Professor of the Year
                    </div>
                    <ProfAwardLink entry={row.cse} />
                  </div>
                  {row.others.map((other) => (
                    <div key={other.id} className="space-y-1">
                      <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                        {other.department || "EECS"} Professor of the Year
                      </div>
                      <ProfAwardLink entry={other} />
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {/* Desktop Tabular Recent Recipients */}
            <div
              className="hidden md:block border"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <table className="w-full text-left text-sm">
                <thead
                  className="border-b font-tech text-xs uppercase tracking-wider"
                  style={{
                    borderColor: "var(--border-rule)",
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-muted)",
                  }}
                >
                  <tr>
                    <th className="px-4 py-3">Year</th>
                    <th className="px-4 py-3">ECE Professor of the Year</th>
                    <th className="px-4 py-3">CSE Professor of the Year</th>
                  </tr>
                </thead>
                <tbody
                  className="divide-y"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  {recentProfRows.map((row) => (
                    <tr key={row.year}>
                      <td className="px-4 py-3 font-tech font-bold tabular-nums align-top">
                        {row.year}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <ProfAwardLink entry={row.ece} />
                      </td>
                      <td className="px-4 py-3 align-top">
                        <ProfAwardLink entry={row.cse} />
                        {row.others.map((other) => (
                          <div key={other.id} className="mt-1">
                            <ProfAwardLink
                              entry={other}
                              prefix={other.department || undefined}
                            />
                          </div>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Progressive Disclosure: Earlier Recipients */}
            {earlierProfRows.length > 0 && (
              <DisclosureRow
                label={
                  earliestYear && latestEarlierYear
                    ? `View Earlier Recipients (${earliestYear}–${latestEarlierYear})`
                    : "View Earlier Recipients"
                }
                badge={`${earlierProfRows.length} years`}
              >
                <div className="divide-y md:hidden" style={{ borderColor: "var(--border-rule)" }}>
                  {earlierProfRows.map((row) => (
                    <div
                      key={row.year}
                      className="py-3 first:pt-0 last:pb-0 space-y-1.5"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <div className="font-tech text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                        {row.year}
                      </div>
                      <div className="flex flex-col gap-1">
                        {row.ece && <ProfAwardLink entry={row.ece} prefix="ECE" />}
                        {row.cse && <ProfAwardLink entry={row.cse} prefix="CSE" />}
                        {row.others.map((other) => (
                          <ProfAwardLink
                            key={other.id}
                            entry={other}
                            prefix={other.department || "EECS"}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block">
                  <table className="w-full text-left text-sm">
                    <thead
                      className="border-b font-tech text-xs uppercase tracking-wider"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--text-muted)",
                      }}
                    >
                      <tr>
                        <th className="py-2 pr-4">Year</th>
                        <th className="py-2 px-4">ECE Professor of the Year</th>
                        <th className="py-2 pl-4">CSE Professor of the Year</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: "var(--border-rule)" }}>
                      {earlierProfRows.map((row) => (
                        <tr key={row.year}>
                          <td className="py-2.5 pr-4 font-tech font-bold tabular-nums align-top">
                            {row.year}
                          </td>
                          <td className="py-2.5 px-4 align-top">
                            <ProfAwardLink entry={row.ece} />
                          </td>
                          <td className="py-2.5 pl-4 align-top">
                            <ProfAwardLink entry={row.cse} />
                            {row.others.map((other) => (
                              <div key={other.id} className="mt-1">
                                <ProfAwardLink
                                  entry={other}
                                  prefix={other.department || undefined}
                                />
                              </div>
                            ))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </DisclosureRow>
            )}
          </div>
        </div>
      </HairlineSection>

      {/* Section 3: IEEE-HKN Student-Faculty Mixer */}
      <HairlineSection
        id="student-faculty-mixer"
        eyebrow={mixer?.eyebrow || "Flagship Chapter Tradition"}
        eyebrowTone="gold"
        title={mixer?.title || "IEEE-HKN Student-Faculty Mixer"}
        action={
          <Link
            href="/events"
            className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
          >
            See Upcoming Events →
          </Link>
        }
      >
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <MarkdownContent source={mixer?.body_md || ""} />
          </div>
          <aside
            className="border-t-2 pt-5 space-y-3 lg:col-span-4"
            style={{
              borderColor: "var(--border-rule)",
            }}
          >
            <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
              <Users
                className="h-4 w-4"
                style={{ color: "var(--brand-ieee-blue)" }}
                aria-hidden="true"
              />
              <span>Who Should Attend</span>
            </div>
            <p
              className="text-sm leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Open to Michigan EECS undergraduate &amp; graduate students,
              IEEE-HKN electees and active members, and ECE &amp; CSE faculty.
              Watch the Events calendar for each semester&apos;s date and room
              announcement.
            </p>
          </aside>
        </div>
      </HairlineSection>
    </div>
  );
}
