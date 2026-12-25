import { Suspense } from "react";
import type { Metadata } from "next";
import { getCurrentProfile, getMyCalendarFeedToken } from "@/lib/supabase/server";
import { canCreateEvents } from "@/lib/auth/policy";
import { getVisibleEventsWithShifts } from "@/lib/events/queries";
import { EventsCatalogClient } from "@/components/events/events-catalog-client";
import { LedgerSkeleton } from "@/components/ui/section-skeleton";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Events & Service Shifts",
  description:
    "Upcoming chapter meetings, EECS tutoring sessions, tech talks, outreach, and service shifts for IEEE-Eta Kappa Nu Beta Epsilon at the University of Michigan.",
  alternates: { canonical: "/events" },
  openGraph: {
    title: "Events & Service Shifts | IEEE-HKN Beta Epsilon",
    description:
      "Upcoming chapter meetings, EECS tutoring sessions, tech talks, outreach, and service shifts for IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon.",
    url: "/events",
  },
  twitter: {
    card: "summary_large_image",
    title: "Events & Service Shifts | IEEE-HKN Beta Epsilon",
    description:
      "RSVP for EECS tutoring, dB Cafe shifts, outreach, tech talks, and chapter meetings.",
  },
};

async function EventsCatalogStream({
  initialTypeFilter,
}: {
  initialTypeFilter?: string;
}) {
  const profile = await getCurrentProfile();
  const [events, calendarFeedToken] = await Promise.all([
    getVisibleEventsWithShifts(profile),
    profile ? getMyCalendarFeedToken(profile.id) : Promise.resolve(null),
  ]);
  const serverNowIso = new Date().toISOString();

  return (
    <div className="stream-reveal">
      <EventsCatalogClient
        events={events}
        isSignedIn={Boolean(profile)}
        calendarFeedToken={calendarFeedToken}
        gcalAutoSync={Boolean(profile?.gcal_auto_sync)}
        canCreate={canCreateEvents(profile)}
        serverNowIso={serverNowIso}
        initialTypeFilter={initialTypeFilter}
      />
    </div>
  );
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type: initialType } = await searchParams;

  return (
    <div>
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
        <div className="mx-auto w-full px-4 py-6 sm:px-6 sm:py-7 lg:px-10 xl:px-14 space-y-1.5">
          <div
            className="font-tech text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Chapter Schedule
          </div>
          <h1 className="font-editorial text-2xl sm:text-4xl font-normal text-balance">
            Events &amp; Service Shifts
          </h1>
          <p
            className="max-w-2xl text-sm sm:text-base leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            RSVP for tutoring, dB Cafe shifts, outreach, professional
            development, and chapter meetings.
          </p>
        </div>
      </section>

      <div className="mx-auto w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-10 xl:px-14">
        <Suspense
          fallback={<LedgerSkeleton rows={4} label="Loading chapter events" />}
        >
          <EventsCatalogStream initialTypeFilter={initialType} />
        </Suspense>
      </div>
    </div>
  );
}
