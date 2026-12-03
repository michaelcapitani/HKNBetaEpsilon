import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Coffee,
  GraduationCap,
} from "lucide-react";
import { PageHero } from "@/components/ui/page-hero";
import {
  HairlineSection,
  ResponsiveLedger,
} from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { sanitizeHref } from "@/lib/cms/markdown";
import {
  getActiveSemester,
  getChapterAwards,
  getImpactMetrics,
  getSiteContentMap,
  getSponsors,
} from "@/lib/cms/queries";
import type { SponsorEntry } from "@/lib/cms/types";
import { formatShiftTimeRange } from "@/lib/events/calendar";
import { getVisibleEventsWithShifts } from "@/lib/events/queries";
import { EVENT_TYPE_LABELS, type EventWithShifts } from "@/lib/events/types";

export const dynamic = "force-dynamic";

interface PillarItem {
  name: string;
  summary: string;
}

const DEFAULT_PILLARS: PillarItem[] = [
  {
    name: "Scholarship",
    summary: "Academic excellence in EE, CE, and CS.",
  },
  {
    name: "Character",
    summary: "Integrity, service, and ethical leadership.",
  },
  {
    name: "Attitude",
    summary: "Collaborative North Campus community.",
  },
];

function parseThreePillars(bodyMd: string | undefined): PillarItem[] | null {
  if (!bodyMd) return null;
  const lines = bodyMd
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length !== 3) return null;

  const parsed: PillarItem[] = [];
  for (const line of lines) {
    const match = /^[-*]\s+\*\*([^*]+?):?\*\*:?\s+(.+)$/.exec(line);
    if (!match) return null;
    parsed.push({
      name: match[1].replace(/:$/, "").trim(),
      summary: match[2].trim(),
    });
  }
  return parsed;
}

function getNextUpcomingShift(evt: EventWithShifts, nowMs: number) {
  const upcomingShifts = evt.shifts
    .filter((shift) => new Date(shift.end_time).getTime() >= nowMs)
    .sort(
      (a, b) =>
        new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
    );

  return upcomingShifts[0] ?? null;
}

function getCreatedAtMs(evt: EventWithShifts): number {
  const ms = new Date(evt.created_at).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function getEventSortTimeMs(evt: EventWithShifts, nowMs: number): number {
  const nextShift = getNextUpcomingShift(evt, nowMs);
  if (!nextShift) {
    return Number.MAX_SAFE_INTEGER;
  }
  const ms = new Date(nextShift.start_time).getTime();
  return Number.isNaN(ms) ? Number.MAX_SAFE_INTEGER : ms;
}

function compareUpcomingEvents(
  a: EventWithShifts,
  b: EventWithShifts,
  nowMs: number
): number {
  const aHasShift = getNextUpcomingShift(a, nowMs) !== null;
  const bHasShift = getNextUpcomingShift(b, nowMs) !== null;

  if (aHasShift !== bHasShift) {
    return aHasShift ? -1 : 1;
  }

  if (!aHasShift && !bHasShift) {
    return getCreatedAtMs(b) - getCreatedAtMs(a);
  }

  const diff = getEventSortTimeMs(a, nowMs) - getEventSortTimeMs(b, nowMs);
  if (diff !== 0) {
    return diff;
  }

  return getCreatedAtMs(b) - getCreatedAtMs(a);
}

function isOpenSponsorSlot(sponsor: SponsorEntry): boolean {
  return (
    /^become\s+a\b/i.test(sponsor.name.trim()) ||
    Boolean(sponsor.website_url?.trim().toLowerCase().startsWith("mailto:"))
  );
}

const AUDIENCE_ROUTES = [
  {
    href: "/services",
    title: "EECS Students",
    summary: "Free tutoring, dB Cafe & exam reviews",
    accentVar: "var(--brand-ieee-blue)",
  },
  {
    href: "/requirements",
    title: "Invited to Elect?",
    summary: "Eligibility, credit targets & initiation",
    accentVar: "var(--brand-gold-ink)",
  },
  {
    href: "/companies",
    title: "Corporate Partners",
    summary: "Tech talks, sponsorship & Résumé Book",
    accentVar: "var(--brand-scarlet)",
  },
] as const;

export default async function HomePage() {
  const [content, metrics, awards, sponsors, activeSemester, rawEvents] =
    await Promise.all([
      getSiteContentMap(["home_hero", "home_about", "home_pillars"]),
      getImpactMetrics(),
      getChapterAwards(),
      getSponsors(),
      getActiveSemester(),
      getVisibleEventsWithShifts(null).catch((): EventWithShifts[] => []),
    ]);

  const hero = content.home_hero;
  const about = content.home_about;
  const pillars = content.home_pillars;

  const nowMs = Date.now();
  const upcomingPublicEvents = rawEvents
    .filter((evt) => evt.is_published && evt.visibility === "public")
    .filter(
      (evt) =>
        evt.shifts.length === 0 ||
        evt.shifts.some((shift) => new Date(shift.end_time).getTime() >= nowMs)
    )
    .sort((a, b) => compareUpcomingEvents(a, b, nowMs))
    .slice(0, 3);

  const parsedPillars = parseThreePillars(pillars?.body_md);
  const pillarItems =
    parsedPillars ?? (!pillars?.body_md?.trim() ? DEFAULT_PILLARS : null);

  return (
    <div>
      {/* Full-Bleed IEEE-HKN Navy Architectural Hero */}
      <PageHero
        eyebrow={`${hero?.eyebrow || "University of Michigan · Est. 1941"} · ${activeSemester.name}`}
        title={hero?.title || "IEEE-Eta Kappa Nu · Beta Epsilon Chapter"}
        subtitle={
          <MarkdownContent
            source={
              hero?.body_md ||
              "The Beta Epsilon Chapter of **IEEE-Eta Kappa Nu (IEEE-HKN)** honors top Michigan EE, CE, and CS students for scholarship, character, and attitude."
            }
            className="text-slate-200 [&_a]:text-[#FFC72C] [&_code]:text-white [&_p]:text-slate-200 [&_strong]:text-white"
          />
        }
        actions={
          <>
            <Link
              href="/requirements"
              className="inline-flex min-h-[48px] items-center justify-center rounded-[2px] bg-[#FFC72C] px-6 font-ui text-xs font-bold uppercase tracking-wider text-[#002855] transition-opacity hover:opacity-90"
            >
              Explore Requirements →
            </Link>
            <Link
              href="/services"
              className="inline-flex min-h-[48px] items-center justify-center rounded-[2px] border border-white/40 px-6 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-white/10"
            >
              Student Services
            </Link>
          </>
        }
      />

      {/* 4-Metric Impact Strip (2x2 Mobile / 4-Column Desktop) */}
      {metrics.length > 0 && (
        <section
          aria-label="Chapter impact metrics"
          className="border-b"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-rule)",
          }}
        >
          <div className="mx-auto max-w-6xl overflow-hidden">
            <div className="-m-px grid grid-cols-2 md:grid-cols-4">
              {metrics.slice(0, 4).map((metric) => (
                <div
                  key={metric.id}
                  className="min-w-0 break-words border-l border-t px-4 py-6 sm:px-6"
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
          </div>
        </section>
      )}

      {/* Audience Quick-Router Strip */}
      <section
        aria-label="Quick navigation by audience"
        className="border-b"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">
          <nav aria-label="Audience quick router">
            <div
              className="grid grid-cols-1 divide-y rounded-[2px] border md:grid-cols-3 md:divide-x md:divide-y-0"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              {AUDIENCE_ROUTES.map((route) => (
                <Link
                  key={route.href}
                  href={route.href}
                  className="group flex min-h-[64px] min-w-0 items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[var(--bg-canvas)]"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div
                      className="font-ui text-sm font-bold group-hover:underline"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {route.title}
                    </div>
                    <p
                      className="text-xs leading-snug"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {route.summary}
                    </p>
                  </div>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
                    style={{ color: route.accentVar }}
                    aria-hidden={true}
                  />
                </Link>
              ))}
            </div>
          </nav>
        </div>
      </section>

      {/* Live Upcoming Public Events */}
      <HairlineSection
        id="events"
        surface="alt"
        eyebrow={`${activeSemester.name} Calendar`}
        eyebrowTone="gold"
        title="Upcoming Public Events"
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
        {upcomingPublicEvents.length > 0 ? (
          <ResponsiveLedger
            rows={upcomingPublicEvents.map((evt) => {
              const nextShift = getNextUpcomingShift(evt, nowMs);
              const dateTimeLabel = nextShift
                ? formatShiftTimeRange(nextShift.start_time, nextShift.end_time)
                : "Schedule TBA";
              const locationPart = evt.location ? ` · ${evt.location}` : "";
              const shiftCountPart =
                evt.shifts.length > 1 ? ` · ${evt.shifts.length} shifts` : "";

              return {
                id: evt.id,
                primary: (
                  <Link
                    href={`/events/${evt.id}`}
                    className="inline-flex min-h-[44px] items-center hover:underline"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {evt.title}
                  </Link>
                ),
                secondary: `${dateTimeLabel}${locationPart}${shiftCountPart}`,
                meta: (
                  <span
                    className="inline-block rounded-[2px] border px-2 py-0.5 font-tech text-[11px] font-bold uppercase tracking-wider"
                    style={{
                      borderColor: "var(--brand-ieee-blue)",
                      color: "var(--brand-ieee-blue)",
                    }}
                  >
                    {EVENT_TYPE_LABELS[evt.event_type]}
                  </span>
                ),
                status: (
                  <Link
                    href={`/events/${evt.id}`}
                    className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    Event Details →
                  </Link>
                ),
                accentTone:
                  evt.event_type === "professional" ||
                  evt.event_type === "electee"
                    ? "gold"
                    : "blue",
              };
            })}
          />
        ) : (
          <div
            className="flex flex-col gap-4 border-t border-b py-6 sm:flex-row sm:items-center sm:justify-between"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div className="flex min-w-0 items-center gap-3">
              <Calendar
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--brand-ieee-blue)" }}
                aria-hidden={true}
              />
              <p
                className="text-sm"
                style={{ color: "var(--text-secondary)" }}
              >
                No upcoming public events scheduled — browse the full chapter
                calendar.
              </p>
            </div>
            <Link
              href="/events"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[2px] border px-4 font-tech text-xs font-semibold uppercase tracking-wider hover:opacity-80"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
                color: "var(--brand-ieee-blue)",
              }}
            >
              Browse Full Calendar →
            </Link>
          </div>
        )}
      </HairlineSection>

      {/* Compact "Who We Are + Honors" Band */}
      <HairlineSection
        surface="canvas"
        eyebrow={about?.eyebrow || "Who We Are"}
        title={
          about?.title || "Scholarship, Character, and Attitude in Michigan EECS"
        }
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
        <div className="space-y-6">
          {about?.body_md && (
            <div className="max-w-3xl">
              <MarkdownContent source={about.body_md} />
            </div>
          )}

          {pillarItems ? (
            <div
              className="grid grid-cols-1 divide-y rounded-[2px] border md:grid-cols-3 md:divide-x md:divide-y-0"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              {pillarItems.map((pillar) => (
                <div
                  key={pillar.name}
                  className="min-w-0 break-words px-5 py-4 space-y-1"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <h3
                    className="font-tech text-xs font-bold uppercase tracking-widest"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    {pillar.name}
                  </h3>
                  <MarkdownContent
                    source={pillar.summary}
                    className="mt-1.5 text-sm leading-relaxed [&_p]:m-0"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div
              className="rounded-[2px] border p-5"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <h3
                className="mb-3 font-ui text-xs font-bold uppercase tracking-widest"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                {pillars?.title || "Three Pillars of IEEE-HKN"}
              </h3>
              <MarkdownContent source={pillars?.body_md || ""} />
            </div>
          )}

          {awards.length > 0 && (
            <div
              className="flex flex-col gap-3 border-t pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div className="inline-flex items-center gap-2 shrink-0">
                <Award
                  className="h-4 w-4 shrink-0"
                  style={{ color: "var(--brand-gold-ink)" }}
                  aria-hidden={true}
                />
                <span
                  className="font-tech text-xs font-bold uppercase tracking-widest"
                  style={{ color: "var(--brand-gold-ink)" }}
                >
                  IEEE-HKN Honors
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {awards.map((award) => (
                  <div
                    key={award.id}
                    className="inline-flex max-w-full min-w-0 items-center gap-2 rounded-[2px] border px-3 py-1.5"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    <span className="min-w-0 break-words font-ui text-xs font-semibold sm:text-sm">
                      {award.title}
                    </span>
                    <span
                      className="rounded-[2px] border px-1.5 py-0.5 font-tech text-[11px] font-semibold tabular-nums shrink-0"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--brand-ieee-blue)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    >
                      {award.award_year}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </HairlineSection>

      {/* Student Services Summary */}
      <HairlineSection
        surface="alt"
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
          className="grid grid-cols-1 divide-y rounded-[2px] border md:grid-cols-3 md:divide-x md:divide-y-0"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-canvas)",
          }}
        >
          <div
            className="min-w-0 space-y-3 p-6"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <BookOpen
              className="h-5 w-5"
              style={{ color: "var(--brand-ieee-blue)" }}
              aria-hidden={true}
            />
            <h3 className="font-editorial text-xl">EECS Peer Tutoring</h3>
            <p
              className="text-sm leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Free drop-in tutoring in the EECS Building across core EE, CE, and
              CS courses staffed by Beta Epsilon scholars.
            </p>
            <Link
              href="/services#tutoring"
              className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Tutoring Details →
            </Link>
          </div>

          <div
            className="min-w-0 space-y-3 p-6"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <Coffee
              className="h-5 w-5"
              style={{ color: "var(--brand-gold-ink)" }}
              aria-hidden={true}
            />
            <h3 className="font-editorial text-xl">The dB Cafe</h3>
            <p
              className="text-sm leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Student-run coffee and snack lounge in the EECS Building funding
              chapter outreach and academic services.
            </p>
            <Link
              href="/services#db-cafe"
              className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Hours & Menu Info →
            </Link>
          </div>

          <div
            className="min-w-0 space-y-3 p-6"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <GraduationCap
              className="h-5 w-5"
              style={{ color: "var(--brand-scarlet)" }}
              aria-hidden={true}
            />
            <h3 className="font-editorial text-xl">Exam Reviews & Bylaws</h3>
            <p
              className="text-sm leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Pre-exam review sessions for foundational EECS classes plus
              transparent chapter governance documentation.
            </p>
            <Link
              href="/services#bylaws"
              className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Resources & Bylaws →
            </Link>
          </div>
        </div>
      </HairlineSection>

      {/* Sponsor Wall Preview */}
      {sponsors.length > 0 && (
        <HairlineSection
          id="companies"
          surface="canvas"
          eyebrow="Chapter Sponsors & Partners"
          eyebrowTone="gold"
          title="Corporate Sponsorship Wall"
          action={
            <Link
              href="/companies#sponsors"
              className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              View Sponsor Wall →
            </Link>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sponsors.slice(0, 6).map((sponsor) => {
              const openSlot = isOpenSponsorSlot(sponsor);
              const safeHref = sponsor.website_url
                ? sanitizeHref(sponsor.website_url)
                : null;
              const targetHref = openSlot ? "/companies#sponsors" : safeHref;

              const cardInner = (
                <>
                  <div className="min-w-0 space-y-0.5">
                    <div className="truncate font-ui text-sm font-semibold">
                      {sponsor.name}
                    </div>
                    {openSlot && (
                      <div
                        className="font-tech text-[11px] uppercase tracking-wider"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Open Sponsorship Slot
                      </div>
                    )}
                  </div>
                  <span
                    className="shrink-0 rounded-[2px] border px-2 py-0.5 font-tech text-[11px] font-semibold uppercase tracking-wider"
                    style={{
                      borderColor: openSlot
                        ? "var(--border-rule)"
                        : "var(--brand-gold-ink)",
                      color: openSlot
                        ? "var(--text-muted)"
                        : "var(--brand-gold-ink)",
                    }}
                  >
                    {sponsor.tier}
                  </span>
                </>
              );

              const cardClass = `flex min-h-[56px] min-w-0 items-center justify-between gap-3 rounded-[2px] border px-4 py-3 transition-colors ${
                openSlot ? "border-dashed" : ""
              } ${targetHref ? "hover:bg-[var(--bg-surface)]" : ""}`;

              if (targetHref?.startsWith("/")) {
                return (
                  <Link
                    key={sponsor.id}
                    href={targetHref}
                    className={cardClass}
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    {cardInner}
                  </Link>
                );
              }

              if (targetHref) {
                return (
                  <a
                    key={sponsor.id}
                    href={targetHref}
                    target={targetHref.startsWith("http") ? "_blank" : undefined}
                    rel={
                      targetHref.startsWith("http")
                        ? "noopener noreferrer"
                        : undefined
                    }
                    className={cardClass}
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    {cardInner}
                  </a>
                );
              }

              return (
                <div
                  key={sponsor.id}
                  className={cardClass}
                  style={{
                    borderColor: "var(--border-rule)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                >
                  {cardInner}
                </div>
              );
            })}
          </div>
        </HairlineSection>
      )}
    </div>
  );
}
