import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { TutoringScheduleClient } from "@/components/services/tutoring-schedule-client";
import { getSiteContentMap } from "@/lib/cms/queries";
import { getPublicTutoringShifts } from "@/lib/events/tutoring";

export const revalidate = 60;

export const metadata = {
  title: "Peer Tutoring",
  description:
    "Free drop-in EECS peer tutoring schedule, locations, and scheduled tutors by course from IEEE-Eta Kappa Nu Beta Epsilon at the University of Michigan.",
  alternates: { canonical: "/tutoring" },
};

const CORE_COURSES = [
  "EECS 183",
  "EECS 200",
  "EECS 203",
  "EECS 215",
  "EECS 216",
  "EECS 270",
  "EECS 280",
  "EECS 281",
  "EECS 311",
  "EECS 312",
  "EECS 370",
  "EECS 376",
  "EECS 388",
];

export default async function TutoringPage() {
  const [content, shifts] = await Promise.all([
    getSiteContentMap(["services_tutoring"]),
    getPublicTutoringShifts(),
  ]);
  const doc = content.services_tutoring;

  return (
    <div>
      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-5">
          <div className="max-w-2xl space-y-2">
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
              className="text-sm sm:text-base leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Drop in for free one-on-one help from IEEE-HKN electees and active
              members. Check each shift below to see locations, scheduled tutors,
              and covered courses.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {CORE_COURSES.map((course) => (
              <span
                key={course}
                className="border px-2.5 py-1 font-tech text-xs font-medium"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-canvas)",
                  color: "var(--text-secondary)",
                }}
              >
                {course}
              </span>
            ))}
          </div>
        </div>
      </section>

      <HairlineSection
        title="Upcoming Tutoring Shifts"
        action={
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <Link
              href="/events"
              className="inline-flex min-h-[44px] items-center font-ui font-semibold hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              IEEE-HKN Members: Sign Up to Tutor →
            </Link>
          </div>
        }
      >
        <TutoringScheduleClient shifts={shifts} />
      </HairlineSection>

      {doc?.body_md && (
        <HairlineSection surface="alt" title="How Drop-In Tutoring Works">
          <div className="max-w-3xl">
            <MarkdownContent source={doc.body_md} />
          </div>
        </HairlineSection>
      )}
    </div>
  );
}
