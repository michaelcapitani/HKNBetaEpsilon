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

export type TutoringQueueStatus =
  | "scheduled"
  | "waiting"
  | "in_session"
  | "completed"
  | "cancelled";

export interface TutoringQueueCounts {
  scheduled: number;
  waiting: number;
  in_session: number;
  completed: number;
}

export interface TutoringQueueSignup {
  id: string;
  shift_id: string;
  student_name: string;
  course_or_topic: string | null;
  preferred_advisor_name: string | null;
  notes: string | null;
  queue_status: TutoringQueueStatus;
  checked_in_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface TutoringDemandEntry {
  topic: string;
  count: number;
  waitingCount: number;
  completedCount: number;
}

export interface TutoringQueueAndDemandData {
  queueCountsByShift: Record<string, TutoringQueueCounts>;
  signupsByShift: Record<string, TutoringQueueSignup[]>;
  demandHeatmap: TutoringDemandEntry[];
}

function emptyQueueCounts(): TutoringQueueCounts {
  return { scheduled: 0, waiting: 0, in_session: 0, completed: 0 };
}

function normalizeQueueStatus(value: unknown): TutoringQueueStatus {
  switch (value) {
    case "waiting":
    case "in_session":
    case "completed":
    case "cancelled":
    case "scheduled":
      return value;
    default:
      return "scheduled";
  }
}

function normalizeTopicLabel(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  // Normalize UMich-style course codes (e.g., "eecs 281" -> "EECS 281")
  if (/^[a-z]{2,6}\s*\d{3}[a-z]?$/i.test(cleaned)) {
    const match = /^([a-z]{2,6})\s*(\d{3}[a-z]?)$/i.exec(cleaned);
    if (match) {
      return `${match[1].toUpperCase()} ${match[2].toUpperCase()}`;
    }
  }
  return cleaned;
}

function isMissingQueueColumnError(error: {
  code?: string;
  message?: string;
}): boolean {
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    msg.includes("queue_status") ||
    msg.includes("checked_in_at") ||
    msg.includes("completed_at")
  );
}

/**
 * Loads live queue counts per shift (safe aggregate counts), optional per-shift
 * student check-in rows (only for signed-in tutors/members/officers), and an
 * aggregated course/topic demand heatmap (only for officers/admins).
 * Gracefully handles databases where queue columns are not migrated yet.
 */
export async function getTutoringQueueAndDemand(
  shiftIds: string[],
  options: {
    includeStudentDetails: boolean;
    includeDemandHeatmap: boolean;
  }
): Promise<TutoringQueueAndDemandData> {
  const result: TutoringQueueAndDemandData = {
    queueCountsByShift: {},
    signupsByShift: {},
    demandHeatmap: [],
  };

  for (const id of shiftIds) {
    result.queueCountsByShift[id] = emptyQueueCounts();
  }

  try {
    const client = createServiceRoleClient();
    if (!client) return result;

    if (shiftIds.length > 0) {
      let shiftRows: Array<Record<string, unknown>> = [];
      const withQueue = await client
        .from("tutoring_student_signups")
        .select(
          "id, shift_id, student_name, course_or_topic, preferred_advisor_name, notes, queue_status, checked_in_at, completed_at, created_at"
        )
        .in("shift_id", shiftIds)
        .order("created_at", { ascending: true });

      if (withQueue.error && isMissingQueueColumnError(withQueue.error)) {
        const legacy = await client
          .from("tutoring_student_signups")
          .select(
            "id, shift_id, student_name, course_or_topic, preferred_advisor_name, notes, created_at"
          )
          .in("shift_id", shiftIds)
          .order("created_at", { ascending: true });
        shiftRows = (legacy.data ?? []) as Array<Record<string, unknown>>;
      } else if (!withQueue.error) {
        shiftRows = (withQueue.data ?? []) as Array<Record<string, unknown>>;
      }

      for (const row of shiftRows) {
        const shiftId = String(row.shift_id ?? "");
        if (!shiftId) continue;
        const status = normalizeQueueStatus(row.queue_status);
        const counts =
          result.queueCountsByShift[shiftId] ?? emptyQueueCounts();
        if (status === "scheduled") counts.scheduled += 1;
        else if (status === "waiting") counts.waiting += 1;
        else if (status === "in_session") counts.in_session += 1;
        else if (status === "completed") counts.completed += 1;
        result.queueCountsByShift[shiftId] = counts;

        if (options.includeStudentDetails) {
          const list = result.signupsByShift[shiftId] ?? [];
          list.push({
            id: String(row.id ?? ""),
            shift_id: shiftId,
            student_name: String(row.student_name ?? "Student"),
            course_or_topic: (row.course_or_topic as string | null) ?? null,
            preferred_advisor_name:
              (row.preferred_advisor_name as string | null) ?? null,
            notes: (row.notes as string | null) ?? null,
            queue_status: status,
            checked_in_at: (row.checked_in_at as string | null) ?? null,
            completed_at: (row.completed_at as string | null) ?? null,
            created_at: String(row.created_at ?? ""),
          });
          result.signupsByShift[shiftId] = list;
        }
      }
    }

    if (options.includeDemandHeatmap) {
      let recentRows: Array<Record<string, unknown>> = [];
      const withQueueRecent = await client
        .from("tutoring_student_signups")
        .select("course_or_topic, queue_status, created_at")
        .order("created_at", { ascending: false })
        .limit(1000);

      if (
        withQueueRecent.error &&
        isMissingQueueColumnError(withQueueRecent.error)
      ) {
        const legacyRecent = await client
          .from("tutoring_student_signups")
          .select("course_or_topic, created_at")
          .order("created_at", { ascending: false })
          .limit(1000);
        recentRows = (legacyRecent.data ?? []) as Array<
          Record<string, unknown>
        >;
      } else if (!withQueueRecent.error) {
        recentRows = (withQueueRecent.data ?? []) as Array<
          Record<string, unknown>
        >;
      }

      const bucketMap = new Map<string, TutoringDemandEntry>();
      for (const row of recentRows) {
        const rawTopic =
          typeof row.course_or_topic === "string" ? row.course_or_topic : "";
        const topic = normalizeTopicLabel(rawTopic);
        if (!topic) continue;
        const key = topic.toUpperCase();
        const existing = bucketMap.get(key) ?? {
          topic,
          count: 0,
          waitingCount: 0,
          completedCount: 0,
        };
        existing.count += 1;
        const status = normalizeQueueStatus(row.queue_status);
        if (status === "waiting" || status === "in_session") {
          existing.waitingCount += 1;
        } else if (status === "completed") {
          existing.completedCount += 1;
        }
        bucketMap.set(key, existing);
      }

      result.demandHeatmap = Array.from(bucketMap.values())
        .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic))
        .slice(0, 20);
    }

    return result;
  } catch {
    return result;
  }
}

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
