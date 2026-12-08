"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canApproveEvent, canCreateEvents } from "@/lib/auth/policy";
import { DEFAULT_TUTORING_LOCATION } from "@/lib/events/tutoring-shared";
import type { EventType, EventVisibility } from "@/lib/events/types";

export interface AdminEventActionResult {
  ok: boolean;
  message: string;
}

export interface ShiftInput {
  label: string;
  start_time: string;
  end_time: string;
  capacity: string;
  credit_override: string;
}

export async function createEventWithShiftsAction(payload: {
  title: string;
  description: string;
  location: string;
  event_type: EventType;
  visibility: EventVisibility;
  semester_id: string;
  requirement_category_id: string;
  default_credit_value: string;
  qr_checkin_enabled: boolean;
  shifts: ShiftInput[];
}): Promise<AdminEventActionResult> {
  const caller = await getCurrentProfile();
  if (!caller || !canCreateEvents(caller)) {
    return {
      ok: false,
      message: "Event creation permission (Officer, Admin, or can_create_events) required.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const title = payload.title.trim();
  if (!title) {
    return { ok: false, message: "Event title is required." };
  }

  if (!payload.shifts || payload.shifts.length === 0) {
    return { ok: false, message: "Add at least one shift with start and end times." };
  }

  const normalizedShifts = [];
  for (let i = 0; i < payload.shifts.length; i += 1) {
    const s = payload.shifts[i];
    const start = new Date(s.start_time);
    const end = new Date(s.end_time);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return {
        ok: false,
        message: `Shift ${i + 1}: enter valid start and end timestamps.`,
      };
    }
    if (end <= start) {
      return {
        ok: false,
        message: `Shift ${i + 1}: end time must be after start time.`,
      };
    }

    const cap =
      s.capacity.trim() !== "" && !Number.isNaN(Number(s.capacity))
        ? Math.max(1, Math.floor(Number(s.capacity)))
        : null;
    const creditOverride =
      s.credit_override.trim() !== "" && !Number.isNaN(Number(s.credit_override))
        ? Math.max(0, Number(s.credit_override))
        : null;

    normalizedShifts.push({
      label: s.label.trim() || `Shift ${i + 1}`,
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      capacity: cap,
      credit_override: creditOverride,
      sort_order: i + 1,
    });
  }

  const defaultCredits =
    payload.default_credit_value.trim() !== "" &&
    !Number.isNaN(Number(payload.default_credit_value))
      ? Math.max(0, Number(payload.default_credit_value))
      : 1;

  const resolvedLocation =
    payload.location.trim() ||
    (payload.event_type === "tutoring"
      ? DEFAULT_TUTORING_LOCATION
      : payload.event_type === "db_cafe"
        ? "EECS 1222 · The dB Cafe"
        : "");

  const { data: createdEvent, error: eventError } = await supabase
    .from("events")
    .insert({
      title,
      description: payload.description.trim(),
      location: resolvedLocation,
      event_type: payload.event_type,
      visibility: payload.visibility,
      semester_id: payload.semester_id || null,
      requirement_category_id: payload.requirement_category_id || null,
      default_credit_value: defaultCredits,
      qr_checkin_enabled: payload.qr_checkin_enabled,
      is_published: true,
      created_by: caller.id,
    })
    .select("id")
    .single();

  if (eventError || !createdEvent) {
    return {
      ok: false,
      message: `Could not create event: ${eventError?.message ?? "Unknown error"}`,
    };
  }

  const { error: shiftsError } = await supabase.from("event_shifts").insert(
    normalizedShifts.map((s) => ({
      ...s,
      event_id: createdEvent.id,
    }))
  );

  if (shiftsError) {
    await supabase.from("events").delete().eq("id", createdEvent.id);
    return {
      ok: false,
      message: `Could not create shifts: ${shiftsError.message}`,
    };
  }

  revalidatePath("/events");
  revalidatePath("/tutoring");
  revalidatePath("/db-cafe");
  revalidatePath("/admin/events");
  return {
    ok: true,
    message: `Created "${title}" with ${normalizedShifts.length} shift(s).`,
  };
}

export async function deleteEventAction(
  eventId: string
): Promise<AdminEventActionResult> {
  const caller = await getCurrentProfile();
  if (!caller) return { ok: false, message: "Sign in required." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const { data: evt } = await supabase
    .from("events")
    .select("id, created_by")
    .eq("id", eventId)
    .maybeSingle();

  if (!evt || !canApproveEvent(caller, evt.created_by)) {
    return { ok: false, message: "Not authorized to delete this event." };
  }

  const { error } = await supabase.from("events").delete().eq("id", eventId);
  if (error) {
    return { ok: false, message: `Delete failed: ${error.message}` };
  }

  revalidatePath("/events");
  revalidatePath("/tutoring");
  revalidatePath("/db-cafe");
  revalidatePath("/admin/events");
  return { ok: true, message: "Event deleted." };
}
