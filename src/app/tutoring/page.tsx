import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { DisclosureRow } from "@/components/ui/disclosure-row";
import { LedgerSkeleton } from "@/components/ui/section-skeleton";
import { TutoringScheduleClient } from "@/components/services/tutoring-schedule-client";
import { getSiteContentMap } from "@/lib/cms/queries";
import {
  getPublicTutoringShifts,
  getTutoringQueueAndDemand,
} from "@/lib/events/tutoring";
import { getCurrentProfile } from "@/lib/supabase/server";
import { buildTutoringJsonLd } from "@/lib/seo/site-url";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "IEEE-HKN Advising & Peer Tutoring | Free UMich EECS Help",
  description:
    "Free drop-in EECS coursework tutoring and school and career advising from IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon members at the University of Michigan. Browse the live schedule, meet advisors, and sign up.",
  keywords: [
    "UMich EECS tutoring",
    "UMich EECS advising",
    "University of Michigan peer tutoring",
    "free EECS tutoring UMich",
    "EECS career advice UMich",
    "IEEE-HKN advising Michigan",
    "North Campus tutoring EECS Atrium",
  ],
  alternates: { canonical: "/tutoring" },
  openGraph: {
    title: "IEEE-HKN Advising & Peer Tutoring | IEEE-HKN Beta Epsilon",
    description:
      "Drop in for free EECS coursework help and school or career advice from IEEE-HKN members on North Campus.",
    url: "/tutoring",
  },
  twitter: {
    card: "summary_large_image",
    title: "IEEE-HKN Advising & Peer Tutoring | IEEE-HKN Beta Epsilon",
    description:
      "Free drop-in EECS tutoring and school/career advising schedule on North Campus.",
  },
};

async function TutoringScheduleStream() {
  const [shifts, profile] = await Promise.all([
    getPublicTutoringShifts(),
    getCurrentProfile(),
  ]);

  const canManageQueue = Boolean(
    profile &&
      (profile.is_officer ||
        profile.is_admin ||
        profile.is_advisor ||
        profile.membership_status === "active_member" ||
        profile.membership_status === "electee")
  );
  const canViewDemandHeatmap = Boolean(
    profile && (profile.is_officer || profile.is_admin)
  );

  const queueData = await getTutoringQueueAndDemand(
    shifts.map((s) => s.shift_id),
    {
      includeStudentDetails: canManageQueue,
      includeDemandHeatmap: canViewDemandHeatmap,
    }
  );

  return (
    <div className="stream-reveal">
      <TutoringScheduleClient
        shifts={shifts}
        queueCountsByShift={queueData.queueCountsByShift}
        signupsByShift={queueData.signupsByShift}
        demandHeatmap={queueData.demandHeatmap}
        canManageQueue={canManageQueue}
        canViewDemandHeatmap={canViewDemandHeatmap}
      />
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
          label="How Advising & Peer Tutoring Works & Quick Facts"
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
                    Always free. Drop in, or sign up on a shift to let us know you are coming.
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
                    Members: Update Your Profile & Courses →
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

function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

export default function TutoringPage() {
  const jsonLd = buildTutoringJsonLd();

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto grid w-full gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-14">
          <div className="space-y-2 lg:col-span-9">
            <div
              className="font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Student Services · EECS Atrium
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
              IEEE-HKN Advising &amp; Peer Tutoring
            </h1>
            <p
              className="max-w-2xl text-sm sm:text-base leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Drop in for free one-on-one help from IEEE-HKN members: coursework
              tutoring from people who have taken the class, plus honest school
              and career advice on majors, research, internships, grad school,
              and more.
            </p>
          </div>

        </div>
      </section>

      <div id="upcoming-tutoring-shifts">
        <HairlineSection
          title="Upcoming Advising & Peer Tutoring Shifts"
          action={
            <Link
              href="/events?type=tutoring"
              className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              IEEE-HKN Members: Sign Up for a Shift →
            </Link>
          }
        >
          <Suspense
            fallback={
              <LedgerSkeleton rows={3} label="Loading advising and tutoring schedule" />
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
