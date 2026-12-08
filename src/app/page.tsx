import Link from "next/link";
import { Award, BookOpen, Building2, Coffee, GraduationCap } from "lucide-react";
import { TripleDiamondBackdrop } from "@/components/ui/triple-diamond";
import { HairlineSection, ResponsiveLedger } from "@/components/ui/hairline-section";
import { StatusLabel } from "@/components/ui/status-label";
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

export const dynamic = "force-dynamic";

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
      {/* Full-Bleed IEEE-HKN Navy Architectural Hero */}
      <section className="relative overflow-hidden bg-[#002855] text-white">
        <div className="pointer-events-none absolute -right-16 top-1/2 -translate-y-1/2 hidden sm:block">
          <TripleDiamondBackdrop
            onNavy={true}
            className="h-[340px] w-[340px]"
          />
        </div>

        <div className="relative mx-auto w-full max-w-[1680px] px-4 py-14 sm:px-6 sm:py-20 lg:px-10">
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2 border-l-4 border-[#FFC72C] pl-3 font-tech text-xs font-semibold uppercase tracking-widest text-[#FFC72C]">
              {hero?.eyebrow || "University of Michigan · Est. 1941"} · {activeSemester.name}
            </div>

            <h1 className="font-editorial text-3xl font-normal leading-tight tracking-tight text-white sm:text-5xl">
              {hero?.title || "IEEE-Eta Kappa Nu · Beta Epsilon Chapter"}
            </h1>

            <div className="text-sm sm:text-base leading-relaxed text-slate-200">
              <MarkdownContent
                source={
                  hero?.body_md ||
                  "The Beta Epsilon Chapter of **IEEE-Eta Kappa Nu (IEEE-HKN)** recognizes scholarship, character, and attitude among Electrical Engineering, Computer Engineering, and Computer Science students at the University of Michigan."
                }
                className="[&_p]:text-slate-200 [&_strong]:text-white"
              />
            </div>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap">
              <Link
                href="/requirements"
                className="inline-flex min-h-[48px] items-center justify-center bg-[#FFC72C] px-6 font-ui text-xs font-bold uppercase tracking-wider text-[#002855] transition-opacity hover:opacity-90"
              >
                Explore Requirements →
              </Link>
              <Link
                href="/services"
                className="inline-flex min-h-[48px] items-center justify-center border border-white/40 px-6 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-white/10"
              >
                Student Services
              </Link>
              <Link
                href="/companies"
                className="inline-flex min-h-[48px] items-center justify-center border border-[#44C8F5]/60 px-6 font-ui text-xs font-bold uppercase tracking-wider text-[#44C8F5] transition-colors hover:bg-[#44C8F5]/10"
              >
                Partner With Us
              </Link>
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
        <div className="mx-auto grid w-full max-w-[1680px] grid-cols-2 divide-x divide-y md:grid-cols-4 md:divide-y-0" style={{ borderColor: "var(--border-rule)" }}>
          {metrics.slice(0, 4).map((metric) => (
            <div
              key={metric.id}
              className="px-4 py-6 sm:px-6"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div
                className="font-tech text-2xl font-bold tabular-nums sm:text-3xl"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                {metric.value}
              </div>
              <div className="mt-1 font-ui text-xs font-bold uppercase tracking-wider">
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
        eyebrow={about?.eyebrow || "Who We Are"}
        title={about?.title || "Scholarship, Character, and Attitude in Michigan EECS"}
        action={
          <Link
            href="/leadership"
            className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Meet Chapter Leadership →
          </Link>
        }
      >
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <MarkdownContent source={about?.body_md || ""} />
            <div
              className="border-t pt-6 flex flex-col gap-6 sm:flex-row sm:items-start"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div className="shrink-0 py-2 px-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/ieee-hkn-crest.png"
                  alt="Official IEEE-Eta Kappa Nu Crest"
                  className="h-28 w-auto select-none"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="mb-3 font-ui text-xs font-bold uppercase tracking-widest" style={{ color: "var(--brand-ieee-blue)" }}>
                  {pillars?.title || "Three Pillars of IEEE-HKN"}
                </h3>
                <MarkdownContent source={pillars?.body_md || ""} />
              </div>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div
              className="border p-5 space-y-4"
              style={{
                borderColor: "var(--border-rule)",
                borderTop: "3px solid #002855",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <div className="flex items-center justify-between">
                <span className="font-tech text-xs font-bold uppercase tracking-widest" style={{ color: "var(--status-pending)" }}>
                  IEEE-HKN Honors
                </span>
                <Award className="h-4 w-4" style={{ color: "var(--status-pending)" }} aria-hidden={true} />
              </div>

              <div className="border bg-white p-2.5" style={{ borderColor: "var(--border-rule)" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/hkn-chapter-awards.jpg"
                  alt="IEEE-HKN Beta Epsilon Key Chapter (2014–2025) and Outstanding Chapter (2019–2024) Award Badges"
                  className="w-full object-contain"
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
                    <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                      {award.description}
                    </p>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t" style={{ borderColor: "var(--border-rule)" }}>
                <Link
                  href="/awards"
                  className="inline-flex min-h-[40px] items-center font-tech text-xs font-bold uppercase tracking-wider hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Awards, Professor of the Year &amp; Faculty Mixer →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </HairlineSection>

      {/* Serving Michigan EECS — Student Services */}
      <HairlineSection
        eyebrow="Student Services"
        eyebrowTone="blue"
        title="Academic Support & North Campus Community"
        action={
          <Link
            href="/services"
            className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            All Student Services →
          </Link>
        }
      >
        <div
          className="grid divide-y border md:grid-cols-3 md:divide-x md:divide-y-0"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div className="p-6 space-y-3" style={{ borderColor: "var(--border-rule)" }}>
            <BookOpen className="h-5 w-5" style={{ color: "var(--brand-ieee-blue)" }} aria-hidden={true} />
            <h3 className="font-editorial text-xl">
              {cardTutoring?.title || "EECS Peer Tutoring & Exam Reviews"}
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {cardTutoring?.body_md ||
                "Free drop-in tutoring and pre-exam review sessions in the EECS Atrium across core EE, CE, and CS courses staffed by Beta Epsilon scholars."}
            </p>
            <Link
              href="/tutoring"
              className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Tutoring Schedule →
            </Link>
          </div>

          <div className="p-6 space-y-3" style={{ borderColor: "var(--border-rule)" }}>
            <Coffee className="h-5 w-5" style={{ color: "var(--status-pending)" }} aria-hidden={true} />
            <h3 className="font-editorial text-xl">
              {cardDbCafe?.title || "The dB Cafe"}
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {cardDbCafe?.body_md ||
                "Student-run snacks, drinks, and hot ramen in the EECS Building funding chapter outreach and academic services."}
            </p>
            <Link
              href="/db-cafe"
              className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Hours &amp; Menu Info →
            </Link>
          </div>

          <div className="p-6 space-y-3" style={{ borderColor: "var(--border-rule)" }}>
            <GraduationCap className="h-5 w-5" style={{ color: "var(--brand-scarlet)" }} aria-hidden={true} />
            <h3 className="font-editorial text-xl">
              {cardEvents?.title || "Corporate Tech Talks & Events"}
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {cardEvents?.body_md ||
                "Engineering deep dives, recruiting mixers, and community outreach workshops hosted with industry partners on North Campus."}
            </p>
            <Link
              href="/events"
              className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Explore Chapter Events →
            </Link>
          </div>
        </div>
      </HairlineSection>

      {/* Upcoming Schedule Preview (Live Upcoming Public Events with Graceful Fallback) */}
      <HairlineSection
        id="events"
        eyebrow={`${activeSemester.name} Schedule`}
        eyebrowTone="gold"
        title="Chapter Events & Electee Milestones"
        action={
          <Link
            href="/events"
            className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            View All Events →
          </Link>
        }
      >
        <ResponsiveLedger
          rows={
            upcomingEvents.length > 0
              ? upcomingEvents.map((evt) => {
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
                        className="inline-flex min-h-[44px] items-center font-ui text-xs font-bold uppercase tracking-wider hover:underline"
                        style={{ color: "var(--brand-ieee-blue)" }}
                      >
                        Details &amp; RSVP →
                      </Link>
                    ),
                    accentTone: evt.event_type === "professional" ? "gold" : "blue",
                  };
                })
              : [
                  {
                    id: "milestone-info",
                    primary: "Electee Information Session",
                    secondary:
                      "Overview of Beta Epsilon requirements, dB Cafe, and service shifts",
                    meta: "EECS Building · Early Term",
                    status: <StatusLabel tone="approved" label="Open to Invitees" />,
                    accentTone: "blue",
                  },
                  {
                    id: "milestone-tutoring",
                    primary: "Weekly EECS Peer Tutoring & Review Blocks",
                    secondary:
                      "EECS 203, 215, 216, 270, 280, 281, 311, 312, 370",
                    meta: "EECS Building · Weekly",
                    status: <StatusLabel tone="approved" label="Drop-In" />,
                    accentTone: "blue",
                  },
                  {
                    id: "milestone-corporate",
                    primary: "Corporate Tech Talks & Recruiting Mixers",
                    secondary:
                      "Engineering deep dives hosted with industry partners",
                    meta: "North Campus · See Portal",
                    status: (
                      <Link
                        href="/events"
                        className="inline-flex min-h-[44px] items-center font-ui text-xs font-bold uppercase tracking-wider hover:underline"
                        style={{ color: "var(--brand-ieee-blue)" }}
                      >
                        Open RSVP →
                      </Link>
                    ),
                    accentTone: "gold",
                  },
                ]
          }
        />
      </HairlineSection>

      {/* For Students / For Companies Split Band + Sponsor Preview */}
      <section
        id="companies"
        className="border-t"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full max-w-[1680px] px-4 py-12 sm:px-6 lg:px-10 space-y-10">
          <div className="grid gap-6 md:grid-cols-2">
            <div
              className="border p-6 space-y-4"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
                borderTop: "3px solid #00629B",
              }}
            >
              <div className="font-tech text-xs font-bold uppercase tracking-widest" style={{ color: "var(--brand-ieee-blue)" }}>
                {ctaStudents?.eyebrow || "For Michigan EECS Students"}
              </div>
              <h2 className="font-editorial text-2xl">
                {ctaStudents?.title || "Invited to Elect?"}
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {ctaStudents?.body_md ||
                  `Review invitation criteria, ${activeSemester.name} electing credit targets, and active member standing requirements.`}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/requirements/invitation"
                  className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white"
                  style={{ borderBottom: "3px solid #FFC72C" }}
                >
                  Invitation & Electing Guide →
                </Link>
              </div>
            </div>

            <div
              className="border p-6 space-y-4"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
                borderTop: "3px solid #FFC72C",
              }}
            >
              <div className="flex items-center justify-between">
                <span className="font-tech text-xs font-bold uppercase tracking-widest" style={{ color: "var(--status-pending)" }}>
                  {ctaCompanies?.eyebrow || "For Corporate Partners"}
                </span>
                <Building2 className="h-4 w-4" style={{ color: "var(--status-pending)" }} aria-hidden={true} />
              </div>
              <h2 className="font-editorial text-2xl">
                {ctaCompanies?.title || "Recruit & Sponsor Beta Epsilon"}
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {ctaCompanies?.body_md ||
                  "Host engineering tech talks, sponsor student services, and access our opt-in chapter Résumé Book."}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/companies"
                  className="inline-flex min-h-[44px] items-center border px-5 font-ui text-xs font-bold uppercase tracking-wider hover:opacity-80"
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
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-tech text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
                  Corporate Partners &amp; Event Hosts
                </span>
                <Link
                  href="/companies#sponsors"
                  className="font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  View All Partners →
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {sponsors.slice(0, 6).map((sponsor) => (
                  <div
                    key={sponsor.id}
                    className="flex items-center justify-between border px-4 py-3"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <span className="font-ui text-sm font-semibold">{sponsor.name}</span>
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
