import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canCreateEvents } from "@/lib/auth/policy";
import { getVisibleEventsWithShifts } from "@/lib/events/queries";
import {
  formatRequirementTrack,
  isRequirementTrack,
  type RequirementFeatureHook,
} from "@/lib/progress/types";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import {
  EventsAdminConsole,
  type RequirementGroupOption,
} from "@/components/admin/events-admin-console";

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
  let requirementGroups: RequirementGroupOption[] = [];
  let categorySlugById: Record<string, string> = {};

  if (supabase) {
    const [{ data: semRows }, { data: catRows }] = await Promise.all([
      supabase
        .from("semesters")
        .select("id, name, is_active")
        .order("starts_on", { ascending: false }),
      supabase
        .from("requirement_categories")
        .select("id, semester_id, slug, name, track, parent_slug, feature_hook")
        .order("sort_order", { ascending: true }),
    ]);

    semesters = semRows ?? [];

    const bySlug = new Map<string, RequirementGroupOption>();
    const slugMap: Record<string, string> = {};

    for (const c of catRows ?? []) {
      const slug = String(c.slug ?? "").trim().toLowerCase();
      if (!slug) continue;
      slugMap[String(c.id)] = slug;
      const trackLabel = isRequirementTrack(c.track)
        ? formatRequirementTrack(c.track)
        : String(c.track);

      const existing = bySlug.get(slug);
      if (existing) {
        if (!existing.tracks.includes(trackLabel)) {
          existing.tracks.push(trackLabel);
        }
        if (!existing.parent_slug && c.parent_slug) {
          existing.parent_slug = String(c.parent_slug);
        }
        if (!existing.feature_hook && c.feature_hook) {
          existing.feature_hook = c.feature_hook as RequirementFeatureHook;
        }
      } else {
        bySlug.set(slug, {
          slug,
          label: String(c.name),
          tracks: [trackLabel],
          parent_slug: c.parent_slug ? String(c.parent_slug) : null,
          feature_hook: (c.feature_hook as RequirementFeatureHook | null) ?? null,
        });
      }
    }

    requirementGroups = Array.from(bySlug.values());
    categorySlugById = slugMap;
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin Console · Events &amp; Shifts
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Events, Shifts &amp; Attendance
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            Create and edit chapter events, configure cross-track requirement
            credits, generate recurring shifts, and open each event&apos;s QR
            check-in and Attendance Approval console.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/events" />

      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10">
        <EventsAdminConsole
          events={events}
          semesters={semesters}
          requirementGroups={requirementGroups}
          categorySlugById={categorySlugById}
        />
      </div>
    </div>
  );
}
