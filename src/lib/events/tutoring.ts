import { createServiceRoleClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { sanitizeExternalUrl } from "@/lib/auth/policy";

export const COMMON_TUTORING_COURSES: readonly string[] = [
  "EECS 183",
  "EECS 200",
  "EECS 203",
  "EECS 215",
  "EECS 216",
  "EECS 270",
  "EECS 280",
  "EECS 281",
  "EECS 285",
  "EECS 301",
  "EECS 311",
  "EECS 312",
  "EECS 320",
  "EECS 370",
  "EECS 373",
  "EECS 376",
  "EECS 388",
  "EECS 445",
  "EECS 470",
  "EECS 482",
  "EECS 485",
];

export function parseTutoringCourses(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,;\n]+/)) {
    const cleaned = part.trim().replace(/\s+/g, " ").toUpperCase();
    if (!cleaned) continue;
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
    }
    if (result.length >= 25) break;
  }
  return result;
}

export interface PublicTutorInfo {
  full_name: string;
  avatar_url: string | null;
  tutoring_courses: string[];
}

export interface PublicTutoringShift {
  shift_id: string;
  event_id: string;
  event_title: string;
  shift_label: string;
  location: string;
  description: string;
  start_time: string;
  end_time: string;
  capacity: number | null;
  tutors: PublicTutorInfo[];
  covered_courses: string[];
}

/**
 * Loads upcoming published public tutoring shifts along with registered tutors
 * and the EECS courses those tutors are comfortable tutoring.
 * Uses service role server-side so only tutor name, avatar, and tutoring_courses
 * are projected onto public tutoring shifts without exposing private profile PII.
 */
export async function getPublicTutoringShifts(): Promise<PublicTutoringShift[]> {
  try {
    const client = createServiceRoleClient() ?? (await createServerSupabaseClient());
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
          location: (e.location as string) ?? "",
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
        .select("id, full_name, avatar_url, tutoring_courses")
        .in("id", profileIds);

      for (const p of profiles ?? []) {
        const courses = Array.isArray(p.tutoring_courses)
          ? (p.tutoring_courses as string[])
              .map((c) => String(c).trim())
              .filter(Boolean)
          : [];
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
