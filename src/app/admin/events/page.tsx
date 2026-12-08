import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canCreateEvents } from "@/lib/auth/policy";
import { getVisibleEventsWithShifts } from "@/lib/events/queries";
import {
  formatRequirementTrack,
  isRequirementTrack,
} from "@/lib/progress/types";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { EventsAdminConsole } from "@/components/admin/events-admin-console";

export const dynamic = "force-dynamic";

export default async function AdminEventsPage() {
  const profile = await getCurrentProfile();

  if (!profile) {
    redirect("/login?next=/admin/events");
  }

  if (!canCreateEvents(profile)) {
    return (
      <HairlineSection
        eyebrow="Access Restricted"
        eyebrowTone="scarlet"
        title="Event Creator Permissions Required"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          You need Officer, Admin, or{" "}
          <code className="font-tech">can_create_events</code> permissions to
          create chapter events.
        </p>
      </HairlineSection>
    );
  }

  const supabase = await createServerSupabaseClient();
  const events = await getVisibleEventsWithShifts(profile);

  let semesters: Array<{ id: string; name: string; is_active: boolean }> = [];
  let categories: Array<{ id: string; name: string; audience: string }> = [];

  if (supabase) {
    const [{ data: semRows }, { data: catRows }] = await Promise.all([
      supabase
        .from("semesters")
        .select("id, name, is_active")
        .order("starts_on", { ascending: false }),
      supabase
        .from("requirement_categories")
        .select("id, name, track")
        .order("sort_order", { ascending: true }),
    ]);
    semesters = semRows ?? [];
    categories = (catRows ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      audience: isRequirementTrack(c.track)
        ? formatRequirementTrack(c.track)
        : c.track,
    }));
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin Console · Events & Shifts
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Events, Shifts & Attendance
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            Publish multi-shift chapter events, manage capacity caps and
            waitlists, and open each event&apos;s QR check-in and Attendance
            Approval console.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/events" />

      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10">
        <EventsAdminConsole
          events={events}
          semesters={semesters}
          categories={categories}
        />
      </div>
    </div>
  );
}
