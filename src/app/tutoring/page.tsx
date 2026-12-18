import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { DisclosureRow } from "@/components/ui/disclosure-row";
import { LedgerSkeleton } from "@/components/ui/section-skeleton";
import { TutoringScheduleClient } from "@/components/services/tutoring-schedule-client";
import { getSiteContentMap } from "@/lib/cms/queries";
import { getPublicTutoringShifts } from "@/lib/events/tutoring";
import { COMMON_TUTORING_COURSES } from "@/lib/events/tutoring-shared";
import { buildTutoringJsonLd } from "@/lib/seo/site-url";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Free UMich EECS Peer Tutoring (EECS 203, 215, 280, 281, 370)",
  description:
    "Free drop-in EECS peer tutoring at the University of Michigan North Campus EECS Building. Live schedule and tutors for EECS 183, 203, 215, 216, 270, 280, 281, 370, and 376 from IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon.",
  keywords: [
    "UMich EECS tutoring",
    "University of Michigan EECS tutoring",
    "free EECS tutoring UMich",
    "EECS 280 tutoring UMich",
    "EECS 281 tutoring UMich",
    "EECS 203 tutoring UMich",
    "EECS 215 tutoring UMich",
    "EECS 370 tutoring UMich",
    "IEEE-HKN tutoring Michigan",
    "North Campus tutoring EECS Atrium",
  ],
  alternates: { canonical: "/tutoring" },
  openGraph: {
    title: "Free UMich EECS Peer Tutoring | IEEE-HKN Beta Epsilon",
    description:
      "Drop in for free one-on-one UMich EECS tutoring (EECS 183–376) in the North Campus EECS Building. No appointment required.",
    url: "/tutoring",
  },
  twitter: {
    card: "summary_large_image",
    title: "Free UMich EECS Peer Tutoring | IEEE-HKN Beta Epsilon",
    description:
      "Free drop-in UMich EECS peer tutoring schedule and rooms on North Campus.",
  },
};

async function TutoringScheduleStream() {
  const shifts = await getPublicTutoringShifts();
  return (
    <div className="stream-reveal">
      <TutoringScheduleClient shifts={shifts} />
    </div>
  );
}

async function TutoringDetailsStream() {
  const content = await getSiteContentMap(["services_tutoring"]);
  const doc = content.services_tutoring;

  return (
    <section
      className="border-b"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-rule)",
      }}
    >
      <div className="mx-auto w-full px-4 py-8 sm:px-6 lg:px-10 xl:px-14">
        <DisclosureRow
          label="How Drop-In Tutoring Works & Quick Facts"
          badge="Details"
        >
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <MarkdownContent source={doc?.body_md || ""} />
            </div>
            <aside
              className="self-start border-t-2 pt-4 space-y-3 lg:col-span-4"
              style={{ borderColor: "var(--brand-ieee-blue)" }}
            >
              <div
                className="font-tech text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                Quick Facts
              </div>
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="font-ui font-semibold">
                    Cost &amp; Registration
                  </dt>
                  <dd style={{ color: "var(--text-secondary)" }}>
                    Always free, no appointment required.
                  </dd>
                </div>
                <div>
                  <dt className="font-ui font-semibold">Typical Location</dt>
                  <dd style={{ color: "var(--text-secondary)" }}>
                    EECS Building Atrium &amp; designated study rooms, North
                    Campus.
                  </dd>
                </div>
                <div className="pt-2">
                  <Link
                    href="/profile"
                    className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    Tutors: Set Your EECS Courses →
                  </Link>
                </div>
              </dl>
            </aside>
          </div>
        </DisclosureRow>
      </div>
    </section>
  );
}

export default function TutoringPage() {
  const jsonLd = buildTutoringJsonLd();

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto grid w-full gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-12 lg:items-center lg:px-10 xl:px-14">
          <div className="space-y-2 lg:col-span-7">
            <div
              className="font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Student Services · EECS Atrium
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
              Free EECS Peer Tutoring
            </h1>
            <p
              className="max-w-2xl text-sm sm:text-base leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Drop in for free one-on-one help from IEEE-HKN electees and active
              members across {COMMON_TUTORING_COURSES.length} core EECS courses.
            </p>
          </div>

          <div className="space-y-2 lg:col-span-5">
            <div
              className="font-tech text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Supported EECS Courses ({COMMON_TUTORING_COURSES.length})
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {COMMON_TUTORING_COURSES.map((course) => (
                <a
                  key={course}
                  href={`?course=${encodeURIComponent(course)}#upcoming-tutoring-shifts`}
                  className="border px-2.5 py-1 font-tech text-xs font-medium transition-colors hover:border-[var(--brand-ieee-blue)] hover:text-[var(--brand-ieee-blue)]"
                  style={{
                    borderColor: "var(--border-rule)",
                    backgroundColor: "var(--bg-canvas)",
                    color: "var(--text-secondary)",
                  }}
                >
                  {course}
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div id="upcoming-tutoring-shifts">
        <HairlineSection
          title="Upcoming Tutoring Shifts"
          action={
            <Link
              href="/events?type=tutoring"
              className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              IEEE-HKN Members: Sign Up to Tutor →
            </Link>
          }
        >
          <Suspense
            fallback={
              <LedgerSkeleton rows={3} label="Loading tutoring schedule" />
            }
          >
            <TutoringScheduleStream />
          </Suspense>
        </HairlineSection>
      </div>

      <Suspense fallback={null}>
        <TutoringDetailsStream />
      </Suspense>
    </div>
  );
}
