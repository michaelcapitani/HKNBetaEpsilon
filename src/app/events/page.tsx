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

export default async function EventsPage() {
  const profile = await getCurrentProfile();
  const [events, calendarFeedToken] = await Promise.all([
    getVisibleEventsWithShifts(profile),
    profile ? getMyCalendarFeedToken(profile.id) : Promise.resolve(null),
  ]);

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            IEEE-HKN Beta Epsilon · Chapter Schedule
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Events & Service Shifts
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            RSVP for multi-shift tutoring, outreach, professional development,
            and chapter meetings. Sync directly to Google Calendar or your
            personal iCal feed.
          </p>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10">
        <EventsCatalogClient
          events={events}
          isSignedIn={Boolean(profile)}
          calendarFeedToken={calendarFeedToken}
          gcalAutoSync={Boolean(profile?.gcal_auto_sync)}
          canCreate={canCreateEvents(profile)}
        />
      </div>
    </div>
  );
}
