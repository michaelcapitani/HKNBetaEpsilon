import type { Metadata } from "next";
import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { DisclosureRow } from "@/components/ui/disclosure-row";
import { TutoringScheduleClient } from "@/components/services/tutoring-schedule-client";
import { getSiteContentMap } from "@/lib/cms/queries";
import {
  getPublicTutoringShifts,
  getTutoringQueueAndDemand,
} from "@/lib/events/tutoring";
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

function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

export default async function TutoringPage() {
  const [shifts, content] = await Promise.all([
    getPublicTutoringShifts(),
    getSiteContentMap(["services_tutoring"]),
  ]);

  const queueData = await getTutoringQueueAndDemand(
    shifts.map((s) => s.shift_id),
    {
      includeStudentDetails: false,
      includeDemandHeatmap: false,
    }
  );

  const doc = content.services_tutoring;
  const jsonLd = buildTutoringJsonLd();
  const serverNowIso = new Date().toISOString();

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />

      {/* Utility Open-Canvas Masthead with 2px IEEE Blue/Gold top rule (T2.2) */}
      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="flex w-full" aria-hidden="true">
          <div className="h-[2px] w-2/3 bg-[var(--brand-ieee-blue)]" />
          <div className="h-[2px] flex-1 bg-[#FFC72C]" />
        </div>
        <div className="mx-auto flex w-full flex-col gap-3 px-4 py-6 sm:px-6 sm:py-7 lg:flex-row lg:items-end lg:justify-between lg:px-10 xl:px-14">
          <div className="space-y-1.5 max-w-3xl">
            <div
              className="font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Student Services · EECS Atrium
            </div>
            <h1 className="font-editorial text-2xl sm:text-4xl font-normal text-balance">
              IEEE-HKN Advising &amp; Peer Tutoring
            </h1>
            <p
              className="text-sm sm:text-base leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Drop in for free one-on-one help from IEEE-HKN members: coursework
              tutoring from people who have taken the class, plus honest school
              and career advice on majors, research, internships, and grad school.
            </p>
          </div>
          <Link
            href="/events?type=tutoring"
            className="inline-flex min-h-[44px] shrink-0 items-center font-ui text-sm font-semibold hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            IEEE-HKN Members: Sign Up for a Shift →
          </Link>
        </div>
      </section>

      <div id="upcoming-tutoring-shifts">
        <HairlineSection title="Upcoming Advising & Peer Tutoring Shifts">
          <TutoringScheduleClient
            shifts={shifts}
            queueCountsByShift={queueData.queueCountsByShift}
            serverNowIso={serverNowIso}
          />
        </HairlineSection>
      </div>

      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full px-4 py-8 sm:px-6 lg:px-10 xl:px-14">
          <DisclosureRow label="How Advising & Peer Tutoring Works & Quick Facts">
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
                      Always free. Drop in, or sign up on a shift to let us know
                      you are coming.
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
                      Members: Update Your Profile &amp; Courses →
                    </Link>
                  </div>
                </dl>
              </aside>
            </div>
          </DisclosureRow>
        </div>
      </section>
    </div>
  );
}
