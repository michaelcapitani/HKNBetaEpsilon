"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canApproveEvent, normalizeEmail } from "@/lib/auth/policy";
import type { AttendanceStatus } from "@/lib/events/types";

export interface AttendanceActionResult {
  ok: boolean;
  message: string;
}

const VALID_ATTENDANCE: ReadonlySet<AttendanceStatus> = new Set([
  "pending",
  "approved",
  "rejected",
  "no_show",
]);

async function assertCanApprove(eventId: string) {
  const caller = await getCurrentProfile();
  if (!caller) return { caller: null, supabase: null, error: "Sign in required." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { caller: null, supabase: null, error: "Supabase not configured." };

  const { data: evt } = await supabase
    .from("events")
    .select("id, created_by, default_credit_value")
    .eq("id", eventId)
    .maybeSingle();

  if (!evt) return { caller: null, supabase: null, error: "Event not found." };

  if (!canApproveEvent(caller, evt.created_by)) {
    return {
      caller: null,
      supabase: null,
      error: "Only the event creator, Admins, or Attendance Approvers can modify attendance.",
    };
  }

  return { caller, supabase, evt, error: null };
}

export async function updateAttendanceAction(
  formData: FormData
): Promise<AttendanceActionResult> {
  const eventId = String(formData.get("event_id") ?? "").trim();
  const registrationId = String(formData.get("registration_id") ?? "").trim();
  const status = String(
    formData.get("attendance_status") ?? ""
  ).trim() as AttendanceStatus;
  const rawCredits = String(formData.get("credits_awarded") ?? "").trim();

  if (!eventId || !registrationId || !VALID_ATTENDANCE.has(status)) {
    return { ok: false, message: "Invalid attendance update payload." };
  }

  const check = await assertCanApprove(eventId);
  if (check.error || !check.supabase || !check.caller) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const parsedCredits =
    rawCredits !== "" && !Number.isNaN(Number(rawCredits))
      ? Math.max(0, Number(rawCredits))
      : null;

  const { error } = await check.supabase
    .from("event_registrations")
    .update({
      attendance_status: status,
      credits_awarded:
        status === "approved"
          ? (parsedCredits ?? Number(check.evt?.default_credit_value ?? 1))
          : parsedCredits,
      approved_by: check.caller.id,
      approved_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", registrationId)
    .eq("event_id", eventId);

  if (error) {
    return { ok: false, message: `Update failed: ${error.message}` };
  }

  revalidatePath(`/events/${eventId}`);
  revalidatePath("/events");
  revalidatePath("/progress");
  revalidatePath("/admin/progress");
  return { ok: true, message: `Attendance marked as ${status.replace("_", " ")}.` };
}

export async function bulkApproveShiftAttendanceAction(
  eventId: string,
  shiftId: string,
  creditOverrideRaw: string
): Promise<AttendanceActionResult> {
  const check = await assertCanApprove(eventId);
  if (check.error || !check.supabase || !check.caller) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const { data: shiftMatch } = await check.supabase
    .from("event_shifts")
    .select("id")
    .eq("id", shiftId)
    .eq("event_id", eventId)
    .maybeSingle();

  if (!shiftMatch) {
    return { ok: false, message: "Selected shift does not belong to this event." };
  }

  const parsedCredits =
    creditOverrideRaw.trim() !== "" && !Number.isNaN(Number(creditOverrideRaw))
      ? Math.max(0, Number(creditOverrideRaw))
      : Number(check.evt?.default_credit_value ?? 1);

  const { error } = await check.supabase
    .from("event_registrations")
    .update({
      attendance_status: "approved",
      credits_awarded: parsedCredits,
      approved_by: check.caller.id,
      approved_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("event_id", eventId)
    .eq("shift_id", shiftId)
    .eq("rsvp_status", "registered");

  if (error) {
    return { ok: false, message: `Bulk approval failed: ${error.message}` };
  }

  revalidatePath(`/events/${eventId}`);
  revalidatePath("/events");
  revalidatePath("/progress");
  revalidatePath("/admin/progress");
  return {
    ok: true,
    message: `Approved all registered attendees on this shift (${parsedCredits.toFixed(1)} credit(s)).`,
  };
}

export async function addWalkinAttendeeAction(
  formData: FormData
): Promise<AttendanceActionResult> {
  const eventId = String(formData.get("event_id") ?? "").trim();
  const shiftId = String(formData.get("shift_id") ?? "").trim();
  const rawIdentifier = String(formData.get("identifier") ?? "").trim();
  const rawCredits = String(formData.get("credits_awarded") ?? "").trim();

  if (!eventId || !shiftId || !rawIdentifier) {
    return { ok: false, message: "Enter a member uniqname or email address." };
  }

  const check = await assertCanApprove(eventId);
  if (check.error || !check.supabase || !check.caller) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const { data: shiftMatch } = await check.supabase
    .from("event_shifts")
    .select("id")
    .eq("id", shiftId)
    .eq("event_id", eventId)
    .maybeSingle();

  if (!shiftMatch) {
    return { ok: false, message: "Selected shift does not belong to this event." };
  }

  const email = rawIdentifier.includes("@")
    ? normalizeEmail(rawIdentifier)
    : `${normalizeEmail(rawIdentifier)}@umich.edu`;

  const { data: targetProfile } = await check.supabase
    .from("profiles")
    .select("id, full_name, email")
    .eq("email", email)
    .maybeSingle();

  if (!targetProfile) {
    return {
      ok: false,
      message: `No profile found for "${email}". Ask the student to sign in once or pre-seed them in /admin/members.`,
    };
  }

  const parsedCredits =
    rawCredits !== "" && !Number.isNaN(Number(rawCredits))
      ? Math.max(0, Number(rawCredits))
      : Number(check.evt?.default_credit_value ?? 1);

  const { error } = await check.supabase.from("event_registrations").upsert(
    {
      event_id: eventId,
      shift_id: shiftId,
      profile_id: targetProfile.id,
      rsvp_status: "registered",
      attendance_status: "approved",
      is_walkin: true,
      credits_awarded: parsedCredits,
      approved_by: check.caller.id,
      approved_at: new Date().toISOString(),
      notes: "Added as walk-in by organizer",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "shift_id,profile_id" }
  );

  if (error) {
    return { ok: false, message: `Could not add walk-in: ${error.message}` };
  }

  revalidatePath(`/events/${eventId}`);
  revalidatePath("/events");
  revalidatePath("/progress");
  revalidatePath("/admin/progress");
  return {
    ok: true,
    message: `Added ${targetProfile.full_name || targetProfile.email} as an approved walk-in (${parsedCredits.toFixed(1)} credit(s)).`,
  };
}
