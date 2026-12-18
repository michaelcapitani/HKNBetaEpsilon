import { cache } from "react";
import {
  createPublicSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import type { UserProfile } from "@/lib/auth/policy";
import type {
  AttendanceStatus,
  ChapterEventRow,
  EventShiftRow,
  EventWithShifts,
  RsvpStatus,
} from "./types";

const EVENT_COLUMNS =
  "id, semester_id, requirement_category_id, requirement_category_slugs, title, description, location, event_type, visibility, default_credit_value, created_by, is_published, qr_checkin_enabled, expected_revenue_cents, expected_cost_cents, actual_revenue_cents, actual_cost_cents, finance_confirmed_at, created_at, updated_at";

export async function getVisibleEventsWithShifts(
  profile: UserProfile | null
): Promise<EventWithShifts[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data: eventRows } = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .order("created_at", { ascending: false });

  const events = (eventRows ?? []) as ChapterEventRow[];
  if (events.length === 0) return [];

  const eventIds = events.map((e) => e.id);

  const [{ data: shiftRows }, { data: countRows }, myRegsResult] =
    await Promise.all([
      supabase
        .from("event_shifts")
        .select("id, event_id, label, start_time, end_time, capacity, credit_override, sort_order")
        .in("event_id", eventIds)
        .order("sort_order", { ascending: true })
        .order("start_time", { ascending: true }),
      supabase.rpc("get_shift_counts", { p_event_ids: eventIds }),
      profile
        ? supabase
            .from("event_registrations")
            .select("shift_id, rsvp_status, attendance_status")
            .eq("profile_id", profile.id)
            .in("event_id", eventIds)
        : Promise.resolve({ data: [] }),
    ]);

  const countsByShift = new Map<
    string,
    { registered: number; waitlisted: number }
  >();
  for (const row of (countRows ?? []) as Array<{
    shift_id: string;
    registered_count: number;
    waitlisted_count: number;
  }>) {
    countsByShift.set(row.shift_id, {
      registered: row.registered_count ?? 0,
      waitlisted: row.waitlisted_count ?? 0,
    });
  }

  const myRegByShift = new Map<
    string,
    { rsvp_status: RsvpStatus; attendance_status: AttendanceStatus }
  >();
  for (const row of (myRegsResult.data ?? []) as Array<{
    shift_id: string;
    rsvp_status: RsvpStatus;
    attendance_status: AttendanceStatus;
  }>) {
    myRegByShift.set(row.shift_id, {
      rsvp_status: row.rsvp_status,
      attendance_status: row.attendance_status,
    });
  }

  const shiftsByEvent = new Map<string, EventWithShifts["shifts"]>();
  for (const shift of (shiftRows ?? []) as EventShiftRow[]) {
    const counts = countsByShift.get(shift.id) ?? {
      registered: 0,
      waitlisted: 0,
    };
    const myReg = myRegByShift.get(shift.id);
    const list = shiftsByEvent.get(shift.event_id) ?? [];
    list.push({
      ...shift,
      registered_count: counts.registered,
      waitlisted_count: counts.waitlisted,
      my_rsvp_status: myReg?.rsvp_status ?? null,
      my_attendance_status: myReg?.attendance_status ?? null,
    });
    shiftsByEvent.set(shift.event_id, list);
  }

  return events
    .map((evt) => ({
      ...evt,
      shifts: shiftsByEvent.get(evt.id) ?? [],
    }))
    .sort((a, b) => {
      const aTime = a.shifts[0]?.start_time ?? a.created_at;
      const bTime = b.shifts[0]?.start_time ?? b.created_at;
      return new Date(aTime).getTime() - new Date(bTime).getTime();
    });
}

export const getVisibleEventById = cache(
  async (
    eventId: string,
    profileId: string | null
  ): Promise<EventWithShifts | null> => {
    const supabase = await createServerSupabaseClient();
    if (!supabase) return null;

    const { data: evt } = await supabase
      .from("events")
      .select(EVENT_COLUMNS)
      .eq("id", eventId)
      .maybeSingle<ChapterEventRow>();

    if (!evt) return null;

    const [{ data: shiftRows }, { data: countRows }, myRegsResult] =
      await Promise.all([
        supabase
          .from("event_shifts")
          .select(
            "id, event_id, label, start_time, end_time, capacity, credit_override, sort_order"
          )
          .eq("event_id", evt.id)
          .order("sort_order", { ascending: true })
          .order("start_time", { ascending: true }),
        supabase.rpc("get_shift_counts", { p_event_ids: [evt.id] }),
        profileId
          ? supabase
              .from("event_registrations")
              .select("shift_id, rsvp_status, attendance_status")
              .eq("profile_id", profileId)
              .eq("event_id", evt.id)
          : Promise.resolve({ data: [] }),
      ]);

    const countsByShift = new Map<
      string,
      { registered: number; waitlisted: number }
    >();
    for (const row of (countRows ?? []) as Array<{
      shift_id: string;
      registered_count: number;
      waitlisted_count: number;
    }>) {
      countsByShift.set(row.shift_id, {
        registered: row.registered_count ?? 0,
        waitlisted: row.waitlisted_count ?? 0,
      });
    }

    const myRegByShift = new Map<
      string,
      { rsvp_status: RsvpStatus; attendance_status: AttendanceStatus }
    >();
    for (const row of (myRegsResult.data ?? []) as Array<{
      shift_id: string;
      rsvp_status: RsvpStatus;
      attendance_status: AttendanceStatus;
    }>) {
      myRegByShift.set(row.shift_id, {
        rsvp_status: row.rsvp_status,
        attendance_status: row.attendance_status,
      });
    }

    const shifts = ((shiftRows ?? []) as EventShiftRow[]).map((shift) => {
      const counts = countsByShift.get(shift.id) ?? {
        registered: 0,
        waitlisted: 0,
      };
      const myReg = myRegByShift.get(shift.id);
      return {
        ...shift,
        registered_count: counts.registered,
        waitlisted_count: counts.waitlisted,
        my_rsvp_status: myReg?.rsvp_status ?? null,
        my_attendance_status: myReg?.attendance_status ?? null,
      };
    });

    return {
      ...evt,
      shifts,
    };
  }
);

export async function getUpcomingPublicEvents(
  limit = 4
): Promise<EventWithShifts[]> {
  const supabase = createPublicSupabaseClient();
  if (!supabase) return [];

  const nowIso = new Date().toISOString();
  const { data: upcomingShifts } = await supabase
    .from("event_shifts")
    .select(
      "id, event_id, label, start_time, end_time, capacity, credit_override, sort_order"
    )
    .gte("end_time", nowIso)
    .order("start_time", { ascending: true })
    .limit(limit * 4);

  const shifts = (upcomingShifts ?? []) as EventShiftRow[];
  if (shifts.length === 0) return [];

  const eventIds = Array.from(new Set(shifts.map((s) => s.event_id)));
  const { data: eventRows } = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .in("id", eventIds)
    .eq("visibility", "public")
    .eq("is_published", true);

  const events = (eventRows ?? []) as ChapterEventRow[];
  if (events.length === 0) return [];

  const shiftsByEvent = new Map<string, EventWithShifts["shifts"]>();
  for (const s of shifts) {
    const list = shiftsByEvent.get(s.event_id) ?? [];
    list.push({
      ...s,
      registered_count: 0,
      waitlisted_count: 0,
      my_rsvp_status: null,
      my_attendance_status: null,
    });
    shiftsByEvent.set(s.event_id, list);
  }

  return events
    .map((evt) => ({
      ...evt,
      shifts: shiftsByEvent.get(evt.id) ?? [],
    }))
    .filter((evt) => evt.shifts.length > 0)
    .sort(
      (a, b) =>
        new Date(a.shifts[0].start_time).getTime() -
        new Date(b.shifts[0].start_time).getTime()
    )
    .slice(0, limit);
}
