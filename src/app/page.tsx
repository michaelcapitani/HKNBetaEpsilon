import Image from "next/image";
import Link from "next/link";
import { Award, Calendar } from "lucide-react";
import { HairlineSection, ResponsiveLedger } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { TripleDiamondWatermark } from "@/components/ui/triple-diamond-watermark";
import { EmptyState } from "@/components/ui/empty-state";
import { NorthCampusStatusChip } from "@/components/home/north-campus-status-chip";
import {
  getActiveSemester,
  getChapterAwards,
  getImpactMetrics,
  getSiteContentMap,
  getSponsors,
} from "@/lib/cms/queries";
import { getDbCafeHours } from "@/lib/cms/db-cafe";
import { getUpcomingPublicEvents } from "@/lib/events/queries";
import { EVENT_TYPE_LABELS } from "@/lib/events/types";
import { formatShiftTimeRange } from "@/lib/events/calendar";

export const revalidate = 120;

const HOME_CONTENT_SLUGS = [
  "home_hero",
  "home_card_tutoring",
  "home_card_db_cafe",
  "home_card_events",
  "home_about",
  "home_pillars",
];

export default async function HomePage() {
  const [
    content,
    metrics,
    activeSemester,
    upcomingEvents,
    awards,
    sponsors,
    dbCafeHours,
  ] = await Promise.all([
    getSiteContentMap(HOME_CONTENT_SLUGS),
    getImpactMetrics(),
    getActiveSemester(),
    getUpcomingPublicEvents(4),
    getChapterAwards(),
    getSponsors(),
    getDbCafeHours(false),
  ]);

  const hero = content.home_hero;
  const cardTutoring = content.home_card_tutoring;
  const cardDbCafe = content.home_card_db_cafe;
  const cardEvents = content.home_card_events;
  const about = content.home_about;
  const pillars = content.home_pillars;
  const activeSponsors = sponsors.filter(
    (s) => !/^become a\b/i.test(s.name.trim())
  );

  return (
    <div>
      {/* 7/5 Asymmetric Full-Bleed IEEE-HKN Navy Hero (T1.1 / T2.1 / T2.2 / P4) */}
      <section className="relative overflow-hidden bg-[#002855] text-white">
        <TripleDiamondWatermark
          variant="onNavy"
          opacity={0.34}
          className="absolute -right-8 -top-6 hidden h-44 w-auto lg:block"
        />

        <div className="relative mx-auto w-full px-4 py-10 sm:px-6 sm:py-14 lg:px-10 lg:py-16 xl:px-14">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 border-l-4 border-[#FFC72C] pl-3 font-tech text-xs font-semibold uppercase tracking-wider text-[#FFC72C]">
                  <span>
                    {hero?.eyebrow || "University of Michigan · Est. 1941"}
                  </span>
                </div>
                <NorthCampusStatusChip
                  hours={dbCafeHours}
                  semesterName={activeSemester.name}
                />
              </div>

              <h1
                className="font-editorial font-normal leading-[1.06] tracking-tight text-white text-balance"
                style={{ fontSize: "clamp(2.5rem, 4.8vw, 4.25rem)" }}
              >
                {hero?.title || "IEEE-Eta Kappa Nu · Beta Epsilon Chapter"}
              </h1>

              <div className="max-w-xl text-sm sm:text-base leading-relaxed text-slate-200">
                <MarkdownContent
                  source={
                    hero?.body_md ||
                    "Recognizing **scholarship, character, and attitude** among EE, CE, and CS students at the University of Michigan."
                  }
                  className="[&_p]:text-slate-200 [&_strong]:text-white"
                />
              </div>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap">
                <Link
                  href="/requirements"
                  className="inline-flex min-h-[48px] items-center justify-center bg-[#FFC72C] px-6 font-ui text-sm font-bold text-[#002855] transition-opacity hover:opacity-90"
                >
                  Explore Requirements →
                </Link>
                <Link
                  href="/events"
                  className="inline-flex min-h-[48px] items-center justify-center border border-white/35 px-6 font-ui text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Upcoming Events
                </Link>
                <Link
                  href="/tutoring"
                  className="inline-flex min-h-[48px] items-center justify-center px-3 font-ui text-sm font-semibold text-slate-200 underline decoration-white/30 underline-offset-4 transition-colors hover:text-[#FFC72C] hover:decoration-[#FFC72C]"
                >
                  Free EECS Tutoring →
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <figure className="ieee-wedge-corner-br overflow-hidden border border-white/20 bg-[#001B3A]">
                <Image
                  src="/images/db-cafe.jpg"
                  alt="Students at the IEEE-HKN Beta Epsilon dB Cafe counter in the EECS Building on North Campus"
                  width={960}
                  height={640}
                  priority
                  fetchPriority="high"
                  sizes="(max-width: 1024px) 100vw, 46vw"
                  className="aspect-[16/10] w-full object-cover"
                />
                <figcaption className="flex items-center justify-between gap-2 border-t border-white/10 py-0.5 pl-3.5 pr-4 font-tech text-xs text-slate-200">
                  <span>EECS Building · North Campus</span>
                  <Link
                    href="/db-cafe"
                    className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap px-1.5 font-semibold text-[#FFC72C] hover:underline"
                  >
                    Visit dB Cafe →
                  </Link>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>

        {/* Official IEEE 45° Wedge Divider Transition */}
        <div className="flex w-full" aria-hidden="true">
          <div className="ieee-wedge-right h-2.5 w-[44%] bg-[#FFC72C]" />
          <div className="h-2.5 flex-1 bg-[#001B3A]" />
        </div>
      </section>

      {/* Oversized Tabular 4-Column Impact Ledger (T2.1) */}
      <section
        aria-label="Chapter impact metrics"
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div
          className="mx-auto grid w-full grid-cols-2 divide-x divide-y px-0 md:grid-cols-4 md:divide-y-0 lg:px-4 xl:px-8"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {metrics.slice(0, 4).map((metric, idx) => (
            <div
              key={metric.id}
              className="px-4 py-6 sm:px-6 sm:py-7"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div
                className="font-tech text-xs font-semibold uppercase tracking-widest tabular-nums"
                style={{ color: "var(--text-muted)" }}
              >
                0{idx + 1}
              </div>
              <div
                className="mt-1 font-tech text-4xl font-bold leading-none tracking-tight tabular-nums sm:text-5xl"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                {metric.value}
              </div>
              <div className="mt-2 font-ui text-sm font-semibold">
                {metric.label}
              </div>
              {metric.detail && (
                <div
                  className="mt-0.5 text-xs leading-relaxed"
                  style={{ color: "var(--text-muted)" }}
                >
                  {metric.detail}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Serving Michigan EECS — Unboxed Hairline Columns */}
      <HairlineSection
        surface="alt"
        title="Academic Support & North Campus Community"
      >
        <div
          className="grid gap-8 border-t pt-6 md:grid-cols-3"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div className="space-y-2.5">
            <div
              className="font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              01 · Advising &amp; Tutoring
            </div>
            <h3 className="font-editorial text-xl">
              {(cardTutoring?.title || "IEEE-HKN Advising & Peer Tutoring").replace(
                /(?<!IEEE-)\bHKN\b/g,
                "IEEE-HKN"
              )}
            </h3>
            <p
              className="text-sm leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              {cardTutoring?.body_md ||
                "Free coursework help and school and career advice from IEEE-HKN advisors and tutors, matched to the courses each has taken."}
            </p>
            <Link
              href="/tutoring"
              className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Advising &amp; Tutoring Schedule →
            </Link>
          </div>

          <div className="space-y-2.5">
            <div
              className="font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--brand-gold-ink)" }}
            >
              02 · EECS Building
            </div>
            <h3 className="font-editorial text-xl">
              {cardDbCafe?.title || "The dB Cafe"}
            </h3>
            <p
              className="text-sm leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              {cardDbCafe?.body_md ||
                "Student-run coffee, snacks, and hot ramen in the EECS Building funding chapter advising, tutoring, and outreach."}
            </p>
            <Link
              href="/db-cafe"
              className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Hours &amp; Menu →
            </Link>
          </div>

          <div className="space-y-2.5">
            <div
              className="font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--brand-scarlet)" }}
            >
              03 · Industry &amp; Community
            </div>
            <h3 className="font-editorial text-xl">
              {cardEvents?.title || "Corporate Tech Talks & Events"}
            </h3>
            <p
              className="text-sm leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              {cardEvents?.body_md ||
                "Technical deep dives, recruiting mixers, and outreach workshops hosted with industry partners."}
            </p>
            <Link
              href="/companies"
              className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Corporate Partnerships →
            </Link>
          </div>
        </div>
      </HairlineSection>

      {/* Live Upcoming Schedule */}
      <HairlineSection
        id="events"
        eyebrow={`${activeSemester.name} Schedule`}
        eyebrowTone="gold"
        title="Upcoming Chapter Events"
        action={
          <Link
            href="/events"
            className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            View All Events →
          </Link>
        }
      >
        {upcomingEvents.length > 0 ? (
          <ResponsiveLedger
            rows={upcomingEvents.map((evt) => {
              const firstShift = evt.shifts[0];
              const timeStr = firstShift
                ? formatShiftTimeRange(
                    firstShift.start_time,
                    firstShift.end_time
                  )
                : activeSemester.name;
              return {
                id: evt.id,
                primary: evt.title,
                secondary:
                  evt.description ||
                  `${EVENT_TYPE_LABELS[evt.event_type]} · ${evt.location}`,
                meta: `${evt.location} · ${timeStr}`,
                status: (
                  <Link
                    href={`/events/${evt.id}`}
                    className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    Details &amp; RSVP →
                  </Link>
                ),
                accentTone: evt.event_type === "professional" ? "gold" : "blue",
              };
            })}
          />
        ) : (
          <EmptyState
            eyebrow={`${activeSemester.name} Calendar`}
            title={`${activeSemester.name} events are being scheduled.`}
            description="Check the full events calendar for upcoming info sessions, tech talks, tutoring shifts, and outreach."
            icon={<Calendar className="h-4 w-4" />}
            action={
              <>
                <Link
                  href="/events"
                  className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-sm font-semibold text-white transition-colors hover:bg-[#001B3A]"
                >
                  Open Events Calendar →
                </Link>
                <Link
                  href="/tutoring"
                  className="inline-flex min-h-[44px] items-center border px-5 font-ui text-sm font-semibold transition-colors hover:bg-[var(--bg-surface)]"
                  style={{
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  Advising &amp; Tutoring Hours
                </Link>
              </>
            }
          />
        )}
      </HairlineSection>

      {/* Elevated Full-Width National Distinction Feature + Unboxed Crest & Three Pillars (T2.1) */}
      <div className="below-fold-section">
        <section
          aria-labelledby="national-distinction-heading"
          className="relative overflow-hidden border-b bg-[#002855] text-white"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <TripleDiamondWatermark
            variant="onNavy"
            opacity={0.32}
            className="absolute -bottom-8 -right-6 hidden h-40 w-auto md:block"
          />
          <div className="relative mx-auto w-full px-4 py-12 sm:px-6 lg:px-10 xl:px-14 space-y-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
                  <Award className="h-4 w-4" aria-hidden="true" />
                  <span>IEEE-HKN National Distinction</span>
                </div>
                <h2
                  id="national-distinction-heading"
                  className="font-editorial text-2xl font-normal text-white text-balance sm:text-4xl"
                >
                  Recognized Among the Top IEEE-HKN Chapters Worldwide
                </h2>
              </div>
              <Link
                href="/awards"
                className="inline-flex min-h-[44px] shrink-0 items-center bg-[#FFC72C] px-5 font-ui text-sm font-bold text-[#002855] transition-opacity hover:opacity-90"
              >
                Awards, Professor of the Year &amp; Faculty Mixer →
              </Link>
            </div>

            <div className="grid gap-8 border-t border-white/15 pt-8 lg:grid-cols-12 lg:items-center">
              <div className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
                <div className="border-t-2 border-[#44C8F5] pt-4 space-y-1.5">
                  <div className="font-tech text-4xl font-bold tracking-tight text-white tabular-nums sm:text-5xl">
                    10×
                  </div>
                  <div className="font-ui text-base font-bold text-[#44C8F5]">
                    IEEE-HKN Key Chapter Award
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200">
                    Earned ten times across 2014–2025 for consistent chapter
                    governance, reporting, and student leadership.
                  </p>
                </div>

                <div className="border-t-2 border-[#FFC72C] pt-4 space-y-1.5">
                  <div className="font-tech text-4xl font-bold tracking-tight text-[#FFC72C] tabular-nums sm:text-5xl">
                    6×
                  </div>
                  <div className="font-ui text-base font-bold text-white">
                    Consecutive Outstanding Chapter
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200">
                    IEEE-HKN&apos;s highest chapter distinction, earned six
                    consecutive years (2019–2024) for EECS service and impact.
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5">
                <figure className="overflow-hidden border border-white/20 bg-white">
                  <div className="p-3 sm:p-4">
                    <Image
                      src="/images/hkn-chapter-awards.jpg"
                      alt="IEEE-HKN Beta Epsilon Key Chapter (2014–2025) and Outstanding Chapter (2019–2024) Award Badges"
                      width={640}
                      height={240}
                      sizes="(max-width: 1024px) 100vw, 40vw"
                      className="h-auto max-h-[168px] w-full object-contain"
                    />
                  </div>
                  <figcaption className="border-t border-slate-200 bg-[#001B3A] px-3.5 py-2 font-tech text-xs uppercase tracking-wider text-slate-200">
                    Official IEEE-HKN National Award Seals · 2014–2025
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </section>

        {/* Unboxed IEEE-HKN Crest + Chapter Mission & Three Pillars */}
        <HairlineSection
          surface="alt"
          title={
            about?.title ||
            "Scholarship, Character, and Attitude in Michigan EECS"
          }
          action={
            <Link
              href="/leadership"
              className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Meet Chapter Leadership →
            </Link>
          }
        >
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="space-y-6 lg:col-span-7">
              <MarkdownContent source={about?.body_md || ""} />
              <div
                className="flex flex-col gap-6 border-t pt-6 sm:flex-row sm:items-start"
                style={{ borderColor: "var(--border-rule)" }}
              >
                {/* Official IEEE-HKN Full-Color Crest: >= 50px, >= 1/4x clear space, strictly unboxed */}
                <div className="shrink-0 p-3">
                  <Image
                    src="/brand/ieee-hkn-crest.png"
                    alt="Official IEEE-Eta Kappa Nu Crest"
                    width={104}
                    height={167}
                    className="h-28 w-auto select-none"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h3
                    className="mb-2.5 font-ui text-sm font-bold"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    {pillars?.title || "Three Pillars of IEEE-HKN"}
                  </h3>
                  <MarkdownContent source={pillars?.body_md || ""} />
                </div>
              </div>
            </div>

            {awards.length > 0 && (
              <div
                className="border-t-2 pt-5 space-y-3 lg:col-span-5"
                style={{ borderColor: "var(--brand-ieee-blue)" }}
              >
                <div
                  className="font-tech text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--brand-gold-ink)" }}
                >
                  Recent Honors Ledger
                </div>
                <div
                  className="divide-y"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  {awards.map((award) => (
                    <div
                      key={award.id}
                      className="py-3 first:pt-0 last:pb-0 space-y-1"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-ui text-sm font-bold">
                          {award.title}
                        </span>
                        <span
                          className="font-tech text-xs font-semibold tabular-nums shrink-0"
                          style={{ color: "var(--brand-ieee-blue)" }}
                        >
                          {award.award_year}
                        </span>
                      </div>
                      <p
                        className="text-xs leading-relaxed"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {award.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </HairlineSection>

        {activeSponsors.length > 0 && (
          <section
            id="companies"
            className="border-b"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
            }}
          >
            <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 space-y-4">
              <div className="flex items-center justify-between">
                <span
                  className="font-tech text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  Corporate Partners &amp; Event Hosts
                </span>
                <Link
                  href="/companies#sponsors"
                  className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Partner With Us →
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {activeSponsors.slice(0, 6).map((sponsor) => (
                  <div
                    key={sponsor.id}
                    className="flex items-center justify-between border px-4 py-3"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    <span className="font-ui text-sm font-semibold">
                      {sponsor.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
