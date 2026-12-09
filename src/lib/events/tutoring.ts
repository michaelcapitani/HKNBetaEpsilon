import { createServiceRoleClient } from "@/lib/supabase/admin";
import { createPublicSupabaseClient } from "@/lib/supabase/server";
import { sanitizeExternalUrl } from "@/lib/auth/policy";
import { isTutoringEligibleCourse } from "@/lib/profile/options";

import {
  COMMON_TUTORING_COURSES,
  DEFAULT_TUTORING_LOCATION,
  parseTutoringCourses,
  type PublicTutorInfo,
  type PublicTutoringShift,
} from "@/lib/events/tutoring-shared";

export {
  COMMON_TUTORING_COURSES,
  DEFAULT_TUTORING_LOCATION,
  parseTutoringCourses,
  type PublicTutorInfo,
  type PublicTutoringShift,
};

/**
 * Loads upcoming published public tutoring shifts along with registered tutors
 * and the EECS courses those tutors are comfortable tutoring.
 * Uses service role server-side so only tutor name, avatar, and tutoring_courses
 * are projected onto public tutoring shifts without exposing private profile PII.
 */
export async function getPublicTutoringShifts(): Promise<PublicTutoringShift[]> {
  try {
    const client = createServiceRoleClient() ?? createPublicSupabaseClient();
    if (!client) return [];

    const nowIso = new Date().toISOString();

    const { data: events, error: evtError } = await client
      .from("events")
      .select("id, title, description, location")
      .eq("event_type", "tutoring")
      .eq("is_published", true)
      .eq("visibility", "public");

    if (evtError || !events || events.length === 0) return [];

    const eventMap = new Map(
      events.map((e) => [
        e.id as string,
        {
          id: e.id as string,
          title: e.title as string,
          description: (e.description as string) ?? "",
          location: ((e.location as string) ?? "").trim() || DEFAULT_TUTORING_LOCATION,
        },
      ])
    );

    const { data: shifts, error: shiftError } = await client
      .from("event_shifts")
      .select("id, event_id, label, start_time, end_time, capacity")
      .in("event_id", Array.from(eventMap.keys()))
      .gte("end_time", nowIso)
      .order("start_time", { ascending: true });

    if (shiftError || !shifts || shifts.length === 0) return [];

    const shiftIds = shifts.map((s) => s.id as string);
    const { data: regs } = await client
      .from("event_registrations")
      .select("shift_id, profile_id")
      .in("shift_id", shiftIds)
      .eq("rsvp_status", "registered");

    const profileIds = Array.from(
      new Set((regs ?? []).map((r) => r.profile_id as string).filter(Boolean))
    );

    const profileMap = new Map<string, PublicTutorInfo>();
    if (profileIds.length > 0) {
      const { data: profiles } = await client
        .from("profiles")
        .select("id, full_name, avatar_url, eecs_courses_taken, tutoring_courses")
        .in("id", profileIds);

      for (const p of profiles ?? []) {
        const rawCourses =
          Array.isArray(p.eecs_courses_taken) && p.eecs_courses_taken.length > 0
            ? (p.eecs_courses_taken as string[])
            : Array.isArray(p.tutoring_courses)
              ? (p.tutoring_courses as string[])
              : [];
        const courses = rawCourses
          .map((c) => String(c).trim().toUpperCase())
          .filter((c) => isTutoringEligibleCourse(c));
        profileMap.set(p.id as string, {
          full_name: (p.full_name as string) || "HKN Tutor",
          avatar_url: sanitizeExternalUrl(p.avatar_url as string | null),
          tutoring_courses: courses,
        });
      }
    }

    const tutorsByShift = new Map<string, PublicTutorInfo[]>();
    for (const reg of regs ?? []) {
      const tutor = profileMap.get(reg.profile_id as string);
      if (!tutor) continue;
      const list = tutorsByShift.get(reg.shift_id as string) ?? [];
      list.push(tutor);
      tutorsByShift.set(reg.shift_id as string, list);
    }

    return shifts.map((s) => {
      const evt = eventMap.get(s.event_id as string)!;
      const tutors = (tutorsByShift.get(s.id as string) ?? []).sort((a, b) =>
        a.full_name.localeCompare(b.full_name)
      );
      const coveredSet = new Set<string>();
      for (const t of tutors) {
        for (const c of t.tutoring_courses) {
          coveredSet.add(c);
        }
      }
      const covered_courses = Array.from(coveredSet).sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true })
      );

      return {
        shift_id: s.id as string,
        event_id: evt.id,
        event_title: evt.title,
        shift_label: (s.label as string) || "Tutoring Shift",
        location: evt.location,
        description: evt.description,
        start_time: s.start_time as string,
        end_time: s.end_time as string,
        capacity: (s.capacity as number | null) ?? null,
        tutors,
        covered_courses,
      };
    });
  } catch {
    return [];
  }
}
