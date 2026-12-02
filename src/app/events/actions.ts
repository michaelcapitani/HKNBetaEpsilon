"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";

export interface EventActionResult {
  ok: boolean;
  message: string;
}

export async function rsvpShiftAction(
  shiftId: string,
  eventId?: string
): Promise<EventActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sign in with your @umich.edu account to RSVP." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const { data, error } = await supabase.rpc("rsvp_for_shift", {
    p_shift_id: shiftId,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/events");
  if (eventId) revalidatePath(`/events/${eventId}`);

  const status = String(data ?? "registered");
  return {
    ok: true,
    message:
      status === "waitlisted"
        ? "Shift is currently full — you have been added to the waitlist."
        : "RSVP confirmed! You are registered for this shift.",
  };
}

export async function cancelShiftRsvpAction(
  shiftId: string,
  eventId?: string
): Promise<EventActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sign in required." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const { error } = await supabase.rpc("cancel_shift_rsvp", {
    p_shift_id: shiftId,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/events");
  if (eventId) revalidatePath(`/events/${eventId}`);
  return {
    ok: true,
    message:
      "RSVP cancelled. If a waitlist existed, the next member was automatically promoted.",
  };
}

export async function qrCheckinShiftAction(
  shiftId: string,
  code: string,
  eventId?: string
): Promise<EventActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sign in required to check in." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const { error } = await supabase.rpc("qr_checkin_shift", {
    p_shift_id: shiftId,
    p_code: code.trim(),
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/events");
  if (eventId) revalidatePath(`/events/${eventId}`);
  return {
    ok: true,
    message:
      "Check-in recorded! The event organizer can now confirm your attendance credit.",
  };
}
