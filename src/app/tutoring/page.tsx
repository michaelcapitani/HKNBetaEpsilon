import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { TutoringScheduleClient } from "@/components/services/tutoring-schedule-client";
import { getSiteContentMap } from "@/lib/cms/queries";
import { getPublicTutoringShifts } from "@/lib/events/tutoring";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Peer Tutoring",
  description:
    "Free drop-in EECS peer tutoring schedule, locations, and scheduled tutors by course from IEEE-Eta Kappa Nu Beta Epsilon at the University of Michigan.",
  alternates: { canonical: "/tutoring" },
};

export default async function TutoringPage() {
  const [content, shifts] = await Promise.all([
    getSiteContentMap(["services_tutoring"]),
    getPublicTutoringShifts(),
  ]);
  const doc = content.services_tutoring;

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-12 sm:px-6 lg:px-10 flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
              Student Services · Academic Support
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
              Free EECS Peer Tutoring
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Drop in for free one-on-one help from IEEE-HKN electees and active
              members. Check each shift below to see locations, scheduled tutors,
              and which EECS courses are covered.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/events"
              className="inline-flex min-h-[44px] items-center bg-[#FFC72C] px-4 font-ui text-xs font-bold uppercase tracking-wider text-[#002855]"
            >
              Sign Up To Tutor →
            </Link>
            <Link
              href="/profile"
              className="inline-flex min-h-[44px] items-center border border-white/40 px-4 font-ui text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10"
            >
              Set My Tutoring Courses
            </Link>
          </div>
        </div>
      </section>

      <HairlineSection
        eyebrow="Live Schedule"
        eyebrowTone="blue"
        title="Planned Tutoring Shifts & Subjects"
      >
        <TutoringScheduleClient shifts={shifts} />
      </HairlineSection>

      {doc?.body_md && (
        <HairlineSection
          eyebrow="About Peer Tutoring"
          eyebrowTone="gold"
          title={doc.title || "How Drop-In Tutoring Works"}
        >
          <div className="max-w-3xl">
            <MarkdownContent source={doc.body_md} />
          </div>
        </HairlineSection>
      )}
    </div>
  );
}
