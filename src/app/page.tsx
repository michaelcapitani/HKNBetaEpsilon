import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Award } from "lucide-react";
import { HairlineSection, ResponsiveLedger } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import {
  CardGridSkeleton,
  LedgerSkeleton,
} from "@/components/ui/section-skeleton";
import {
  getActiveSemester,
  getChapterAwards,
  getImpactMetrics,
  getSiteContentMap,
  getSponsors,
} from "@/lib/cms/queries";
import { getUpcomingPublicEvents } from "@/lib/events/queries";
import { EVENT_TYPE_LABELS } from "@/lib/events/types";
import { formatShiftTimeRange } from "@/lib/events/calendar";

export const revalidate = 120;

async function HomeUtilityAndEventsStream({
  semesterName,
}: {
  semesterName: string;
}) {
  const [content, upcomingEvents] = await Promise.all([
    getSiteContentMap([
      "home_card_tutoring",
      "home_card_db_cafe",
      "home_card_events",
    ]),
    getUpcomingPublicEvents(4),
  ]);

  const cardTutoring = content.home_card_tutoring;
  const cardDbCafe = content.home_card_db_cafe;
  const cardEvents = content.home_card_events;

  return (
    <div className="stream-reveal">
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
              Advising & Tutoring Schedule →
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
        eyebrow={`${semesterName} Schedule`}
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
                ? formatShiftTimeRange(firstShift.start_time, firstShift.end_time)
                : semesterName;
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
          <div
            className="flex flex-col gap-4 border-t border-b py-6 sm:flex-row sm:items-center sm:justify-between"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div className="space-y-1">
              <p className="font-ui text-sm font-semibold">
                {semesterName} events are being scheduled.
              </p>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                Check the events calendar for upcoming info sessions, tech talks,
                and service shifts.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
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
                Advising & Tutoring Hours
              </Link>
            </div>
          </div>
        )}
      </HairlineSection>
    </div>
  );
}

async function HomeMissionAndPartnersStream() {
  const [content, awards, sponsors] = await Promise.all([
    getSiteContentMap(["home_about", "home_pillars"]),
    getChapterAwards(),
    getSponsors(),
  ]);

  const about = content.home_about;
  const pillars = content.home_pillars;
  const activeSponsors = sponsors.filter(
    (s) => !/^become a\b/i.test(s.name.trim())
  );

  return (
    <div className="stream-reveal below-fold-section">
      <HairlineSection
        surface="alt"
        title={about?.title || "Scholarship, Character, and Attitude in Michigan EECS"}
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
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <MarkdownContent source={about?.body_md || ""} />
            <div
              className="border-t pt-6 flex flex-col gap-6 sm:flex-row sm:items-start"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div className="shrink-0 py-1 px-2">
                <Image
                  src="/brand/ieee-hkn-crest.png"
                  alt="Official IEEE-Eta Kappa Nu Crest"
                  width={104}
                  height={104}
                  className="h-24 w-auto select-none"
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

          <div className="space-y-4 lg:col-span-5">
            <div
              className="border-t-2 pt-5 space-y-4"
              style={{ borderColor: "var(--brand-ieee-blue)" }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="font-tech text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--brand-gold-ink)" }}
                >
                  IEEE-HKN National Honors
                </span>
                <Award
                  className="h-4 w-4"
                  style={{ color: "var(--brand-gold-ink)" }}
                  aria-hidden={true}
                />
              </div>

              <figure
                className="border overflow-hidden"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <div className="bg-[#F8FAFC] dark:bg-[#E2E8F0] p-3">
                  <Image
                    src="/images/hkn-chapter-awards.jpg"
                    alt="IEEE-HKN Beta Epsilon Key Chapter (2014–2025) and Outstanding Chapter (2019–2024) Award Badges"
                    width={640}
                    height={240}
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    className="h-auto max-h-[160px] w-full object-contain"
                  />
                </div>
                <figcaption
                  className="border-t px-3 py-1.5 font-tech text-xs uppercase tracking-wider"
                  style={{
                    borderColor: "var(--border-rule)",
                    backgroundColor: "var(--bg-canvas)",
                    color: "var(--text-muted)",
                  }}
                >
                  National Recognition · Key &amp; Outstanding Chapter
                </figcaption>
              </figure>

              <div className="divide-y" style={{ borderColor: "var(--border-rule)" }}>
                {awards.map((award) => (
                  <div
                    key={award.id}
                    className="py-3 first:pt-0 last:pb-0 space-y-1"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-ui text-sm font-bold">{award.title}</span>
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

              <div
                className="pt-2 border-t"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <Link
                  href="/awards"
                  className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Awards, Professor of the Year &amp; Faculty Mixer →
                </Link>
              </div>
            </div>
          </div>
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
  );
}

export default async function HomePage() {
  const [content, metrics, activeSemester] = await Promise.all([
    getSiteContentMap(["home_hero"]),
    getImpactMetrics(),
    getActiveSemester(),
  ]);

  const hero = content.home_hero;

  return (
    <div>
      {/* Immediate Editorial Split Hero */}
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full px-4 py-10 sm:px-6 sm:py-14 lg:px-10 xl:px-14">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-6">
              <div className="flex flex-col gap-0.5 border-l-4 border-[#FFC72C] pl-3 font-tech text-xs font-semibold uppercase tracking-wider text-[#FFC72C] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-2.5 sm:gap-y-1">
                <span>{hero?.eyebrow || "University of Michigan · Est. 1941"}</span>
                <span aria-hidden="true" className="hidden text-white/40 sm:inline">
                  /
                </span>
                <span className="text-slate-200">{activeSemester.name}</span>
              </div>

              <h1 className="font-editorial text-3xl font-normal leading-[1.12] tracking-tight text-white sm:text-5xl">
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
              </div>
            </div>

            <div className="lg:col-span-6">
              <figure className="overflow-hidden border border-white/15 bg-[#001B3A]">
                <Image
                  src="/images/db-cafe.jpg"
                  alt="Students at the IEEE-HKN Beta Epsilon dB Cafe counter in the EECS Building on North Campus"
                  width={960}
                  height={640}
                  priority
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  className="aspect-[16/10] w-full object-cover"
                />
                <figcaption className="flex items-center justify-between gap-2 border-t border-white/10 py-0.5 pl-3.5 pr-2 font-tech text-xs text-slate-300">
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
      </section>

      {/* Immediate Impact 4-Column (2x2 Mobile) Strip */}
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
          {metrics.slice(0, 4).map((metric) => (
            <div
              key={metric.id}
              className="px-4 py-5 sm:px-6"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div
                className="font-tech text-2xl font-bold tracking-tight tabular-nums sm:text-3xl"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                {metric.value}
              </div>
              <div className="mt-1 font-ui text-xs font-semibold">
                {metric.label}
              </div>
              {metric.detail && (
                <div
                  className="mt-0.5 text-xs"
                  style={{ color: "var(--text-muted)" }}
                >
                  {metric.detail}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Sequential Stream 1: Services & Live Upcoming Events */}
      <Suspense
        fallback={
          <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 space-y-10">
            <CardGridSkeleton cols={3} cards={3} label="Loading student services" />
            <LedgerSkeleton rows={3} label="Loading upcoming events" />
          </div>
        }
      >
        <HomeUtilityAndEventsStream semesterName={activeSemester.name} />
      </Suspense>

      {/* Sequential Stream 2: Mission, Honors & Corporate Partners */}
      <Suspense
        fallback={
          <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14">
            <CardGridSkeleton cols={2} cards={2} label="Loading chapter honors" />
          </div>
        }
      >
        <HomeMissionAndPartnersStream />
      </Suspense>
    </div>
  );
}
