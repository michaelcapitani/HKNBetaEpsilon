import type { Metadata } from "next";
import { getCurrentProfile, getMyCalendarFeedToken } from "@/lib/supabase/server";
import { canCreateEvents } from "@/lib/auth/policy";
import { getVisibleEventsWithShifts } from "@/lib/events/queries";
import { EventsCatalogClient } from "@/components/events/events-catalog-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Events & Service Shifts",
  description:
    "Upcoming chapter meetings, EECS tutoring sessions, tech talks, outreach, and service shifts for IEEE-Eta Kappa Nu Beta Epsilon at the University of Michigan.",
  alternates: { canonical: "/events" },
};

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const [{ type: initialType }, profile] = await Promise.all([
    searchParams,
    getCurrentProfile(),
  ]);
  const [events, calendarFeedToken] = await Promise.all([
    getVisibleEventsWithShifts(profile),
    profile ? getMyCalendarFeedToken(profile.id) : Promise.resolve(null),
  ]);
  const serverNowIso = new Date().toISOString();

  return (
    <div>
      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-14 space-y-2">
          <div
            className="font-tech text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Chapter Schedule
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Events &amp; Service Shifts
          </h1>
          <p
            className="max-w-2xl text-sm leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            RSVP for tutoring, dB Cafe shifts, outreach, professional
            development, and chapter meetings. Sync directly to Google Calendar
            or your personal iCal feed.
          </p>
        </div>
      </section>

      <div className="mx-auto w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-14">
        <EventsCatalogClient
          events={events}
          isSignedIn={Boolean(profile)}
          calendarFeedToken={calendarFeedToken}
          gcalAutoSync={Boolean(profile?.gcal_auto_sync)}
          canCreate={canCreateEvents(profile)}
          serverNowIso={serverNowIso}
          initialTypeFilter={initialType}
        />
      </div>
    </div>
  );
}
