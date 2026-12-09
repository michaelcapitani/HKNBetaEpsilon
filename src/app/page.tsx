import Image from "next/image";
import Link from "next/link";
import { Award } from "lucide-react";
import { HairlineSection, ResponsiveLedger } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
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

export default async function HomePage() {
  const [content, metrics, awards, sponsors, activeSemester, upcomingEvents] =
    await Promise.all([
      getSiteContentMap([
        "home_hero",
        "home_about",
        "home_pillars",
        "home_card_tutoring",
        "home_card_db_cafe",
        "home_card_events",
        "home_cta_students",
        "home_cta_companies",
      ]),
      getImpactMetrics(),
      getChapterAwards(),
      getSponsors(),
      getActiveSemester(),
      getUpcomingPublicEvents(4),
    ]);

  const hero = content.home_hero;
  const about = content.home_about;
  const pillars = content.home_pillars;
  const cardTutoring = content.home_card_tutoring;
  const cardDbCafe = content.home_card_db_cafe;
  const cardEvents = content.home_card_events;
  const ctaStudents = content.home_cta_students;
  const ctaCompanies = content.home_cta_companies;

  return (
    <div>
      {/* Editorial Split Hero — IEEE-HKN Navy Band with Real North Campus Photography */}
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full px-4 py-12 sm:px-6 sm:py-16 lg:px-10 xl:px-14">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-6">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-l-4 border-[#FFC72C] pl-3 font-tech text-xs font-semibold uppercase tracking-wider text-[#FFC72C]">
                <span>{hero?.eyebrow || "University of Michigan · Est. 1941"}</span>
                <span aria-hidden="true" className="text-white/40">
                  /
                </span>
                <span className="text-slate-200">{activeSemester.name}</span>
              </div>

              <h1 className="font-editorial text-3xl font-normal leading-[1.12] tracking-tight text-white sm:text-5xl">
                {hero?.title || "Michigan EECS Honor Society"}
              </h1>

              <div className="max-w-xl text-sm sm:text-base leading-relaxed text-slate-200">
                <MarkdownContent
                  source={
                    hero?.body_md ||
                    "The Beta Epsilon Chapter of **IEEE-Eta Kappa Nu (IEEE-HKN)** recognizes scholarship, character, and attitude among Electrical Engineering, Computer Engineering, and Computer Science students at the University of Michigan."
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
                <figcaption className="flex items-center justify-between gap-2 border-t border-white/10 px-3.5 py-2.5 font-tech text-[11px] text-slate-300">
                  <span>EECS Building · North Campus</span>
                  <Link
                    href="/db-cafe"
                    className="font-semibold text-[#FFC72C] hover:underline"
                  >
                    Visit dB Cafe →
                  </Link>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* Legacy & Impact 4-Column (2x2 Mobile) Strip */}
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
                className="font-tech text-2xl font-bold tabular-nums sm:text-3xl"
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

      {/* Who We Are + Three Pillars + IEEE-HKN Awards */}
      <HairlineSection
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
                  width={112}
                  height={112}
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

          <div className="space-y-4 lg:col-span-5">
            <div
              className="border-t-2 pt-5 space-y-4"
              style={{
                borderColor: "var(--brand-ieee-blue)",
              }}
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

              <div
                className="border bg-white/95 p-3"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <Image
                  src="/images/hkn-chapter-awards.jpg"
                  alt="IEEE-HKN Beta Epsilon Key Chapter (2014–2025) and Outstanding Chapter (2019–2024) Award Badges"
                  width={640}
                  height={240}
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="h-auto w-full object-contain"
                />
              </div>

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

              <div className="pt-2 border-t" style={{ borderColor: "var(--border-rule)" }}>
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

      {/* Serving Michigan EECS — Unboxed Hairline Columns */}
      <HairlineSection
        surface="alt"
        title="Academic Support & North Campus Community"
        action={
          <Link
            href="/services"
            className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            All Student Services →
          </Link>
        }
      >
        <div
          className="grid gap-8 border-t pt-6 md:grid-cols-3"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div className="space-y-2.5">
            <div
              className="font-tech text-xs font-semibold"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              01 · Tutoring
            </div>
            <h3 className="font-editorial text-xl">
              {cardTutoring?.title || "EECS Peer Tutoring & Exam Reviews"}
            </h3>
            <p
              className="text-sm leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              {cardTutoring?.body_md ||
                "Free drop-in tutoring and pre-exam review sessions in the EECS Atrium across core EE, CE, and CS courses staffed by Beta Epsilon scholars."}
            </p>
            <Link
              href="/tutoring"
              className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Tutoring Schedule →
            </Link>
          </div>

          <div className="space-y-2.5">
            <div
              className="font-tech text-xs font-semibold"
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
                "Student-run snacks, drinks, and hot ramen in the EECS Building funding chapter outreach and academic services."}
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
              className="font-tech text-xs font-semibold"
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
                "Engineering deep dives, recruiting mixers, and community outreach workshops hosted with industry partners on North Campus."}
            </p>
            <Link
              href="/events"
              className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Explore Chapter Events →
            </Link>
          </div>
        </div>
      </HairlineSection>

      {/* Live Upcoming Schedule (Honest Empty State When No Events Posted Yet) */}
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
                ? formatShiftTimeRange(firstShift.start_time, firstShift.end_time)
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
          <div
            className="flex flex-col gap-4 border-t border-b py-7 sm:flex-row sm:items-center sm:justify-between"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div className="space-y-1">
              <p className="font-ui text-sm font-semibold">
                {activeSemester.name} events are being scheduled.
              </p>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                Check the full events calendar for general meetings, tech talks, and
                service shifts, or review electing requirements to get started.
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
                Tutoring Hours
              </Link>
            </div>
          </div>
        )}
      </HairlineSection>

      {/* For Students / For Companies Editorial Split + Sponsor Preview */}
      <section
        id="companies"
        style={{
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="mx-auto w-full px-4 py-12 sm:px-6 lg:px-10 xl:px-14 space-y-10">
          <div
            className="grid gap-10 md:grid-cols-2 md:divide-x"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div className="space-y-3">
              <div
                className="font-tech text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                {ctaStudents?.eyebrow || "For Michigan EECS Students"}
              </div>
              <h2 className="font-editorial text-2xl">
                {ctaStudents?.title || "Invited to Elect?"}
              </h2>
              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {ctaStudents?.body_md ||
                  `Review invitation criteria, ${activeSemester.name} electing credit targets, and active member standing requirements.`}
              </p>
              <div className="pt-1">
                <Link
                  href="/requirements/invitation"
                  className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-sm font-semibold text-white transition-colors hover:bg-[#001B3A]"
                >
                  Invitation &amp; Electing Guide →
                </Link>
              </div>
            </div>

            <div className="space-y-3 md:pl-10">
              <div
                className="font-tech text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--brand-gold-ink)" }}
              >
                {ctaCompanies?.eyebrow || "For Corporate Partners"}
              </div>
              <h2 className="font-editorial text-2xl">
                {ctaCompanies?.title || "Recruit & Sponsor Beta Epsilon"}
              </h2>
              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {ctaCompanies?.body_md ||
                  "Host engineering tech talks, sponsor student services, and access our opt-in chapter Résumé Book."}
              </p>
              <div className="pt-1">
                <Link
                  href="/companies"
                  className="inline-flex min-h-[44px] items-center border px-5 font-ui text-sm font-semibold transition-colors hover:bg-[var(--bg-canvas)]"
                  style={{
                    borderColor: "var(--brand-ieee-blue)",
                    color: "var(--brand-ieee-blue)",
                  }}
                >
                  Corporate Partnership Info →
                </Link>
              </div>
            </div>
          </div>

          {sponsors.length > 0 && (
            <div
              className="border-t pt-8 space-y-4"
              style={{ borderColor: "var(--border-rule)" }}
            >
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
                  View All Partners →
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {sponsors.slice(0, 6).map((sponsor) => (
                  <div
                    key={sponsor.id}
                    className="flex items-center justify-between border px-4 py-3"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <span className="font-ui text-sm font-semibold">
                      {sponsor.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
