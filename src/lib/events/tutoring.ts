import { createServiceRoleClient } from "@/lib/supabase/admin";
import { createPublicSupabaseClient } from "@/lib/supabase/server";
import { sanitizeExternalUrl } from "@/lib/auth/policy";

import {
  COMMON_TUTORING_COURSES,
  DEFAULT_TUTORING_LOCATION,
  parseTutoringCourses,
  formatDegreeAndMajor,
  deriveClassStanding,
  type PublicSpecialTopic,
  type PublicTutorInfo,
  type PublicTutoringShift,
} from "@/lib/events/tutoring-shared";

export {
  COMMON_TUTORING_COURSES,
  DEFAULT_TUTORING_LOCATION,
  parseTutoringCourses,
  formatDegreeAndMajor,
  deriveClassStanding,
  type PublicSpecialTopic,
  type PublicTutorInfo,
  type PublicTutoringShift,
};

/**
 * Loads upcoming published public tutoring shifts along with registered tutors
 * and the EECS courses those tutors are comfortable tutoring.
 * Uses service role server-side; only safe public fields (never email/uniqname)
 * are projected. All courses taken are included (no level filtering).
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
        .select(
          "id, full_name, avatar_url, academic_stage, major, grad_term, bio, interests, contact_topics, eecs_courses_taken, eecs_special_topics, non_eecs_courses, tutoring_courses, contact_visibility, contact_methods, linkedin_url, github_url, website_url"
        )
        .in("id", profileIds);

      const strList = (v: unknown): string[] =>
        Array.isArray(v)
          ? v.map((x) => String(x).trim()).filter(Boolean)
          : [];
      const txt = (v: unknown): string | null => {
        const t = typeof v === "string" ? v.trim() : "";
        return t || null;
      };

      for (const p of profiles ?? []) {
        // Links are contact channels: public only when the member opted into
        // all_umich visibility AND enabled that specific channel.
        const methods = strList(p.contact_methods);
        const linkOk = (key: string, url: unknown) =>
          p.contact_visibility === "all_umich" && methods.includes(key)
            ? sanitizeExternalUrl(url as string | null)
            : null;
        const taken = strList(p.eecs_courses_taken).map((c) => c.toUpperCase());
        const courses = Array.from(
          new Set(taken.length > 0 ? taken : strList(p.tutoring_courses).map((c) => c.toUpperCase()))
        );
        const topics: PublicSpecialTopic[] = Array.isArray(p.eecs_special_topics)
          ? (p.eecs_special_topics as unknown[])
              .map((t) => {
                const o = (t ?? {}) as { code?: unknown; topic?: unknown };
                return {
                  code: String(o.code ?? "").trim().toUpperCase(),
                  topic: String(o.topic ?? "").trim(),
                };
              })
              .filter((t) => t.code)
          : [];
        profileMap.set(p.id as string, {
          profile_id: p.id as string,
          full_name: (p.full_name as string) || "HKN Tutor",
          avatar_url: sanitizeExternalUrl(p.avatar_url as string | null),
          academic_stage: txt(p.academic_stage),
          major: txt(p.major),
          grad_term: txt(p.grad_term),
          bio: txt(p.bio),
          interests: strList(p.interests),
          contact_topics: strList(p.contact_topics),
          eecs_courses_taken: courses,
          eecs_special_topics: topics,
          non_eecs_courses: strList(p.non_eecs_courses),
          linkedin_url: linkOk("linkedin", p.linkedin_url),
          github_url: linkOk("github", p.github_url),
          website_url: linkOk("website", p.website_url),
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
        for (const c of t.eecs_courses_taken) coveredSet.add(c);
        for (const st of t.eecs_special_topics) coveredSet.add(st.code);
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
