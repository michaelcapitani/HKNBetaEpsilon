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
  id?: string;
  label: string;
  start_time: string;
  end_time: string;
  capacity: string;
  credit_override: string;
}

function normalizeShifts(shifts: ShiftInput[]): {
  error: string | null;
  rows: Array<{
    id?: string;
    label: string;
    start_time: string;
    end_time: string;
    capacity: number | null;
    credit_override: number | null;
    sort_order: number;
  }>;
} {
  if (!shifts || shifts.length === 0) {
    return { error: "Add at least one shift with start and end times.", rows: [] };
  }

  const normalized = [];
  for (let i = 0; i < shifts.length; i += 1) {
    const s = shifts[i];
    const start = new Date(s.start_time);
    const end = new Date(s.end_time);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return {
        error: `Shift ${i + 1}: enter valid start and end timestamps.`,
        rows: [],
      };
    }
    if (end <= start) {
      return {
        error: `Shift ${i + 1}: end time must be after start time.`,
        rows: [],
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

    normalized.push({
      id: s.id,
      label: s.label.trim() || `Shift ${i + 1}`,
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      capacity: cap,
      credit_override: creditOverride,
      sort_order: i + 1,
    });
  }

  return { error: null, rows: normalized };
}

function resolveDefaultLocation(location: string, eventType: EventType): string {
  const trimmed = location.trim();
  if (trimmed) return trimmed;
  if (eventType === "tutoring") return DEFAULT_TUTORING_LOCATION;
  if (eventType === "db_cafe") return "EECS 1222 · The dB Cafe";
  return "";
}

function parseOptionalDollarsToCents(raw?: string): number {
  if (!raw || raw.trim() === "") return 0;
  const parsed = Number(raw.replace(/[$,\s]/g, ""));
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

function revalidateEventPaths(eventId?: string) {
  revalidatePath("/events");
  if (eventId) revalidatePath(`/events/${eventId}`);
  revalidatePath("/tutoring");
  revalidatePath("/db-cafe");
  revalidatePath("/admin/events");
  revalidatePath("/admin/finance");
  revalidatePath("/reimbursements");
  revalidatePath("/progress");
  revalidatePath("/admin/progress");
}

export async function createEventWithShiftsAction(payload: {
  title: string;
  description: string;
  location: string;
  event_type: EventType;
  visibility: EventVisibility;
  semester_id: string;
  requirement_category_id?: string;
  requirement_category_slugs?: string[];
  default_credit_value: string;
  qr_checkin_enabled: boolean;
  expected_revenue?: string;
  expected_cost?: string;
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

  const { error: shiftErr, rows: normalizedShifts } = normalizeShifts(payload.shifts);
  if (shiftErr) {
    return { ok: false, message: shiftErr };
  }

  const defaultCredits =
    payload.default_credit_value.trim() !== "" &&
    !Number.isNaN(Number(payload.default_credit_value))
      ? Math.max(0, Number(payload.default_credit_value))
      : 1;

  const slugs = Array.from(
    new Set(
      (payload.requirement_category_slugs ?? [])
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    )
  );

  let resolvedCategoryId = payload.requirement_category_id?.trim() || null;
  if (!resolvedCategoryId && slugs.length > 0 && payload.semester_id) {
    const { data: catMatch } = await supabase
      .from("requirement_categories")
      .select("id")
      .eq("semester_id", payload.semester_id)
      .in("slug", slugs)
      .limit(1)
      .maybeSingle();
    resolvedCategoryId = (catMatch?.id as string | undefined) ?? null;
  }

  const { data: createdEvent, error: eventError } = await supabase
    .from("events")
    .insert({
      title,
      description: payload.description.trim(),
      location: resolveDefaultLocation(payload.location, payload.event_type),
      event_type: payload.event_type,
      visibility: payload.visibility,
      semester_id: payload.semester_id || null,
      requirement_category_id: resolvedCategoryId,
      requirement_category_slugs: slugs,
      default_credit_value: defaultCredits,
      qr_checkin_enabled: payload.qr_checkin_enabled,
      expected_revenue_cents: parseOptionalDollarsToCents(payload.expected_revenue),
      expected_cost_cents: parseOptionalDollarsToCents(payload.expected_cost),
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
    normalizedShifts.map(({ id: _unusedId, ...s }) => {
      void _unusedId;
      return {
        ...s,
        event_id: createdEvent.id,
      };
    })
  );

  if (shiftsError) {
    await supabase.from("events").delete().eq("id", createdEvent.id);
    return {
      ok: false,
      message: `Could not create shifts: ${shiftsError.message}`,
    };
  }

  revalidateEventPaths(createdEvent.id);
  return {
    ok: true,
    message: `Created "${title}" with ${normalizedShifts.length} shift${normalizedShifts.length === 1 ? "" : "s"}.`,
  };
}

export async function updateEventWithShiftsAction(payload: {
  id: string;
  title: string;
  description: string;
  location: string;
  event_type: EventType;
  visibility: EventVisibility;
  semester_id: string;
  requirement_category_id?: string;
  requirement_category_slugs?: string[];
  default_credit_value: string;
  qr_checkin_enabled: boolean;
  expected_revenue?: string;
  expected_cost?: string;
  shifts: ShiftInput[];
}): Promise<AdminEventActionResult> {
  const caller = await getCurrentProfile();
  if (!caller) return { ok: false, message: "Sign in required." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const { data: existing } = await supabase
    .from("events")
    .select("id, created_by")
    .eq("id", payload.id)
    .maybeSingle();

  if (!existing || !canApproveEvent(caller, existing.created_by)) {
    return { ok: false, message: "Not authorized to edit this event." };
  }

  const title = payload.title.trim();
  if (!title) return { ok: false, message: "Event title is required." };

  const { error: shiftErr, rows: normalizedShifts } = normalizeShifts(payload.shifts);
  if (shiftErr) return { ok: false, message: shiftErr };

  const defaultCredits =
    payload.default_credit_value.trim() !== "" &&
    !Number.isNaN(Number(payload.default_credit_value))
      ? Math.max(0, Number(payload.default_credit_value))
      : 1;

  const slugs = Array.from(
    new Set(
      (payload.requirement_category_slugs ?? [])
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    )
  );

  let resolvedCategoryId = payload.requirement_category_id?.trim() || null;
  if (!resolvedCategoryId && slugs.length > 0 && payload.semester_id) {
    const { data: catMatch } = await supabase
      .from("requirement_categories")
      .select("id")
      .eq("semester_id", payload.semester_id)
      .in("slug", slugs)
      .limit(1)
      .maybeSingle();
    resolvedCategoryId = (catMatch?.id as string | undefined) ?? null;
  }

  const { error: updateErr } = await supabase
    .from("events")
    .update({
      title,
      description: payload.description.trim(),
      location: resolveDefaultLocation(payload.location, payload.event_type),
      event_type: payload.event_type,
      visibility: payload.visibility,
      semester_id: payload.semester_id || null,
      requirement_category_id: resolvedCategoryId,
      requirement_category_slugs: slugs,
      default_credit_value: defaultCredits,
      qr_checkin_enabled: payload.qr_checkin_enabled,
      expected_revenue_cents: parseOptionalDollarsToCents(payload.expected_revenue),
      expected_cost_cents: parseOptionalDollarsToCents(payload.expected_cost),
    })
    .eq("id", payload.id);

  if (updateErr) {
    return { ok: false, message: `Could not update event: ${updateErr.message}` };
  }

  // Sync shifts: update existing shifts, insert new ones, delete removed ones
  const { data: existingShifts } = await supabase
    .from("event_shifts")
    .select("id")
    .eq("event_id", payload.id);

  const existingIds = new Set((existingShifts ?? []).map((s) => String(s.id)));
  const keptIds = new Set<string>();

  for (const s of normalizedShifts) {
    if (s.id && existingIds.has(s.id)) {
      keptIds.add(s.id);
      const { error: uErr } = await supabase
        .from("event_shifts")
        .update({
          label: s.label,
          start_time: s.start_time,
          end_time: s.end_time,
          capacity: s.capacity,
          credit_override: s.credit_override,
          sort_order: s.sort_order,
        })
        .eq("id", s.id)
        .eq("event_id", payload.id);
      if (uErr) {
        return { ok: false, message: `Shift update failed: ${uErr.message}` };
      }
    } else {
      const { error: iErr } = await supabase.from("event_shifts").insert({
        event_id: payload.id,
        label: s.label,
        start_time: s.start_time,
        end_time: s.end_time,
        capacity: s.capacity,
        credit_override: s.credit_override,
        sort_order: s.sort_order,
      });
      if (iErr) {
        return { ok: false, message: `Could not add shift: ${iErr.message}` };
      }
    }
  }

  const idsToDelete = Array.from(existingIds).filter((id) => !keptIds.has(id));
  if (idsToDelete.length > 0) {
    await supabase
      .from("event_shifts")
      .delete()
      .eq("event_id", payload.id)
      .in("id", idsToDelete);
  }

  revalidateEventPaths(payload.id);
  return {
    ok: true,
    message: `Updated "${title}" (${normalizedShifts.length} shift${normalizedShifts.length === 1 ? "" : "s"}).`,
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

  revalidateEventPaths(eventId);
  return { ok: true, message: "Event deleted." };
}
