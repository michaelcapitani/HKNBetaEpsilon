import Image from "next/image";
import Link from "next/link";
import { Award, ExternalLink, GraduationCap, Users } from "lucide-react";
import { HairlineSection } from "@/components/ui/hairline-section";
import { DisclosureRow } from "@/components/ui/disclosure-row";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { getChapterAwards, getSiteContentMap } from "@/lib/cms/queries";

export const revalidate = 300;

export const metadata = {
  title: "Awards & Traditions",
  description:
    "IEEE-HKN Key Chapter & Outstanding Chapter Awards, the annual HKN Professor of the Year Awards (ECE & CSE), and the IEEE-HKN Student-Faculty Mixer at the University of Michigan.",
  alternates: { canonical: "/awards" },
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

interface ProfAwardYear {
  year: string;
  eceName: string;
  eceUrl: string;
  cseName: string;
  cseUrl: string;
}

const PROFESSOR_OF_THE_YEAR_ARCHIVE: readonly ProfAwardYear[] = [
  {
    year: "2026",
    eceName: "David Wentzloff",
    eceUrl:
      "https://ece.engin.umich.edu/stories/david-wentzloff-voted-2026-hkn-professor-of-the-year-in-ece",
    cseName: "Marcus Darden",
    cseUrl:
      "https://cse.engin.umich.edu/stories/marcus-darden-voted-2026-hkn-professor-of-the-year-in-cse",
  },
  {
    year: "2025",
    eceName: "Leland Pierce",
    eceUrl:
      "https://ece.engin.umich.edu/stories/leland-pierce-receives-2025-hkn-professor-of-the-year-award-for-ece",
    cseName: "Mark Brehob",
    cseUrl:
      "https://cse.engin.umich.edu/stories/mark-brehob-voted-2025-hkn-professor-of-the-year-in-cse",
  },
  {
    year: "2024",
    eceName: "Stéphane Lafortune",
    eceUrl:
      "https://ece.engin.umich.edu/stories/stephane-lafortune-voted-2024-hkn-professor-of-the-year",
    cseName: "James Juett",
    cseUrl:
      "https://cse.engin.umich.edu/stories/james-juett-voted-2024-hkn-professor-of-the-year",
  },
  {
    year: "2023",
    eceName: "Peter Seiler",
    eceUrl:
      "https://ece.engin.umich.edu/stories/peter-seiler-voted-2023-hkn-professor-of-the-year",
    cseName: "Andrew DeOrio",
    cseUrl:
      "https://cse.engin.umich.edu/stories/andrew-deorio-voted-2023-hkn-professor-of-the-year-in-cse",
  },
  {
    year: "2022",
    eceName: "Jeffrey Fessler",
    eceUrl:
      "https://ece.engin.umich.edu/stories/jeffrey-fessler-voted-2022-hkn-professor-of-the-year-for-ece",
    cseName: "David Paoletti",
    cseUrl:
      "https://cse.engin.umich.edu/stories/david-paoletti-voted-2022-hkn-professor-of-the-year-in-cse",
  },
  {
    year: "2021",
    eceName: "Sandeep Pradhan",
    eceUrl:
      "https://ece.engin.umich.edu/stories/sandeep-pradhan-named-eces-2021-hkn-professor-of-the-year",
    cseName: "Jonathan Beaumont",
    cseUrl:
      "https://cse.engin.umich.edu/stories/jonathan-beaumont-named-cses-hkn-professor-of-the-year",
  },
  {
    year: "2020",
    eceName: "Fred Terry",
    eceUrl:
      "https://ece.engin.umich.edu/stories/prof-fred-terry-voted-2020-hkn-professor-of-the-year-in-ece",
    cseName: "Westley Weimer",
    cseUrl:
      "https://cse.engin.umich.edu/stories/westley-weimer-voted-2020-hkn-professor-of-the-year-in-cse",
  },
  {
    year: "2019",
    eceName: "Stéphane Lafortune",
    eceUrl:
      "https://ece.engin.umich.edu/stories/stephane-lafortune-voted-hkn-2019-professor-of-the-year-in-ece",
    cseName: "Peter Chen",
    cseUrl:
      "https://cse.engin.umich.edu/stories/peter-chen-voted-2019-hkn-professor-of-the-year-in-cse",
  },
  {
    year: "2018",
    eceName: "Fawwaz Ulaby",
    eceUrl:
      "https://ece.engin.umich.edu/stories/fawwaz-ulaby-voted-2018-hkn-ece-professor-of-the-year",
    cseName: "Andrew DeOrio",
    cseUrl:
      "https://cse.engin.umich.edu/stories/andrew-deorio-voted-hkn-professor-of-the-year-for-cse",
  },
  {
    year: "2017",
    eceName: "Parag Deotare",
    eceUrl:
      "https://ece.engin.umich.edu/stories/parag-deotare-voted-hkn-professor-of-the-year-for-ece",
    cseName: "James Juett",
    cseUrl:
      "https://cse.engin.umich.edu/stories/james-juett-voted-hkn-professor-of-the-year-for-cse",
  },
  {
    year: "2016",
    eceName: "Jeffrey Fessler",
    eceUrl:
      "https://ece.engin.umich.edu/stories/jeff-fessler-voted-hkn-professor-of-the-year-for-ece",
    cseName: "Marcus Darden",
    cseUrl:
      "https://cse.engin.umich.edu/stories/marcus-darden-voted-hkn-professor-of-the-year-for-cse",
  },
];

export default async function AwardsAndTraditionsPage() {
  const [content, awards] = await Promise.all([
    getSiteContentMap(["awards_faculty_mixer", "awards_prof_of_year"]),
    getChapterAwards(),
  ]);

  const mixer = content.awards_faculty_mixer;
  const profIntro = content.awards_prof_of_year;
  const recentProfRows = PROFESSOR_OF_THE_YEAR_ARCHIVE.slice(0, 3);
  const earlierProfRows = PROFESSOR_OF_THE_YEAR_ARCHIVE.slice(3);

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
            <div className="bg-[#F8FAFC] dark:bg-[#E2E8F0] p-4 sm:p-6">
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
              className="border-t px-4 py-2 font-tech text-[11px] uppercase tracking-wider"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-muted)",
              }}
            >
              IEEE-HKN National Award Seals · Key Chapter (2014–2025) &amp; Outstanding Chapter (2019–2024)
            </figcaption>
          </figure>

          <div className="grid gap-6 lg:grid-cols-2">
            <div
              className="border p-6 space-y-4"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
                borderTop: "3px solid #00629B",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="font-tech text-xs font-bold uppercase tracking-widest"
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
                {awards.find((a) => a.title.toLowerCase().includes("key"))
                  ?.description ||
                  "Awarded to chapters that maintain strong governance, consistent reporting, regular inductions, and active student engagement."}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {KEY_CHAPTER_YEARS.map((yr) => (
                  <span
                    key={yr}
                    className="border px-2.5 py-1 font-tech text-xs font-semibold"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    {yr}
                  </span>
                ))}
              </div>
            </div>

            <div
              className="border p-6 space-y-4"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
                borderTop: "3px solid #FFC72C",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="font-tech text-xs font-bold uppercase tracking-widest"
                  style={{ color: "var(--status-pending)" }}
                >
                  6 Consecutive Years
                </span>
                <Award
                  className="h-4 w-4"
                  style={{ color: "var(--status-pending)" }}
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
                {awards.find((a) =>
                  a.title.toLowerCase().includes("outstanding")
                )?.description ||
                  "IEEE-HKN's highest chapter distinction, recognizing Beta Epsilon among the top chapters worldwide for tutoring, community service, and leadership."}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {OUTSTANDING_CHAPTER_YEARS.map((yr) => (
                  <span
                    key={yr}
                    className="border px-2.5 py-1 font-tech text-xs font-semibold"
                    style={{
                      borderColor: "var(--brand-gold)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    {yr}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-4 pt-1 text-xs font-tech">
                <a
                  href="https://ece.engin.umich.edu/stories/hkn-earns-outstanding-chapter-award"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 uppercase font-bold hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  <span>U-M ECE Feature</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                <a
                  href="https://cse.engin.umich.edu/stories/outstanding-chapter-award-for-michigans-ieee-hkn-honor-society"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 uppercase font-bold hover:underline"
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

      {/* Section 2: HKN Professor of the Year Awards (ECE & CSE) */}
      <HairlineSection
        id="professor-of-the-year"
        eyebrow={profIntro?.eyebrow || "Student-Voted Teaching Honor"}
        eyebrowTone="blue"
        title={profIntro?.title || "IEEE-HKN Professor of the Year Awards"}
      >
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <MarkdownContent source={profIntro?.body_md || ""} />
          </div>

          <div className="lg:col-span-8 space-y-5">
            {/* Mobile Stacked Recent Recipients (2024–2026) */}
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
                    <a
                      href={row.eceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 font-ui text-sm font-semibold hover:underline"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{row.eceName}</span>
                      <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                    </a>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                      CSE Professor of the Year
                    </div>
                    <a
                      href={row.cseUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 font-ui text-sm font-semibold hover:underline"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{row.cseName}</span>
                      <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Tabular Recent Recipients (2024–2026) */}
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
                      <td className="px-4 py-3 font-tech font-bold tabular-nums">
                        {row.year}
                      </td>
                      <td className="px-4 py-3">
                        <a
                          href={row.eceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1.5 font-ui font-semibold hover:underline"
                          style={{ color: "var(--brand-ieee-blue)" }}
                        >
                          <GraduationCap
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{row.eceName}</span>
                          <ExternalLink
                            className="h-3 w-3 opacity-70"
                            aria-hidden="true"
                          />
                        </a>
                      </td>
                      <td className="px-4 py-3">
                        <a
                          href={row.cseUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1.5 font-ui font-semibold hover:underline"
                          style={{ color: "var(--brand-ieee-blue)" }}
                        >
                          <GraduationCap
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{row.cseName}</span>
                          <ExternalLink
                            className="h-3 w-3 opacity-70"
                            aria-hidden="true"
                          />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Progressive Disclosure: Earlier Recipients (2016–2023) */}
            <DisclosureRow
              label="View Earlier Recipients (2016–2023)"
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
                      <a
                        href={row.eceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-1.5 font-ui text-sm font-semibold hover:underline"
                        style={{ color: "var(--brand-ieee-blue)" }}
                      >
                        <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>ECE: {row.eceName}</span>
                        <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                      </a>
                      <a
                        href={row.cseUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-1.5 font-ui text-sm font-semibold hover:underline"
                        style={{ color: "var(--brand-ieee-blue)" }}
                      >
                        <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>CSE: {row.cseName}</span>
                        <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                      </a>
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
                        <td className="py-2.5 pr-4 font-tech font-bold tabular-nums">
                          {row.year}
                        </td>
                        <td className="py-2.5 px-4">
                          <a
                            href={row.eceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[44px] items-center gap-1.5 font-ui font-semibold hover:underline"
                            style={{ color: "var(--brand-ieee-blue)" }}
                          >
                            <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{row.eceName}</span>
                            <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                          </a>
                        </td>
                        <td className="py-2.5 pl-4">
                          <a
                            href={row.cseUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[44px] items-center gap-1.5 font-ui font-semibold hover:underline"
                            style={{ color: "var(--brand-ieee-blue)" }}
                          >
                            <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{row.cseName}</span>
                            <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </DisclosureRow>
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
            className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white"
            style={{ borderBottom: "3px solid #FFC72C" }}
          >
            See Upcoming Events →
          </Link>
        }
      >
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <MarkdownContent source={mixer?.body_md || ""} />
          </div>
          <div
            className="border p-5 space-y-3 lg:col-span-4"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              borderTop: "3px solid #002855",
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
              className="text-xs leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Open to Michigan EECS undergraduate &amp; graduate students,
              IEEE-HKN electees and active members, and ECE &amp; CSE faculty.
              Watch the Events calendar for each semester&apos;s date and room
              announcement.
            </p>
          </div>
        </div>
      </HairlineSection>
    </div>
  );
}
