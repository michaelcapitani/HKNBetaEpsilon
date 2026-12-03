"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { formatShiftTimeRange } from "@/lib/events/calendar";
import { sendEmail } from "@/lib/email/mailer";
import {
  buildRsvpConfirmationEmail,
  buildWaitlistPromotionEmail,
} from "@/lib/email/templates";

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

  const status = String(data ?? "registered") as "registered" | "waitlisted";

  // Send branded RSVP / Waitlist confirmation email (non-blocking if mailer unconfigured)
  const { data: shiftRow } = await supabase
    .from("event_shifts")
    .select("label, start_time, end_time, events(id, title, location)")
    .eq("id", shiftId)
    .maybeSingle();

  if (shiftRow?.events) {
    const evt = Array.isArray(shiftRow.events)
      ? shiftRow.events[0]
      : shiftRow.events;
    const mail = buildRsvpConfirmationEmail({
      memberName: profile.full_name || profile.uniqname || "Member",
      eventTitle: evt.title,
      shiftLabel: shiftRow.label,
      timeRange: formatShiftTimeRange(shiftRow.start_time, shiftRow.end_time),
      location: evt.location,
      status,
      eventId: evt.id,
    });
    await sendEmail({ to: profile.email, ...mail });
  }

  revalidatePath("/events");
  if (eventId) revalidatePath(`/events/${eventId}`);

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

  // Peek first waitlisted candidate (via service role) so we can notify them if promoted
  const adminClient = createServiceRoleClient();
  let nextWaitlisted: {
    id: string;
    email: string;
    full_name: string;
  } | null = null;

  if (adminClient) {
    const { data: firstWait } = await adminClient
      .from("event_registrations")
      .select(
        "id, profile:profiles!event_registrations_profile_id_fkey(email, full_name)"
      )
      .eq("shift_id", shiftId)
      .eq("rsvp_status", "waitlisted")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (firstWait?.profile) {
      const p = Array.isArray(firstWait.profile)
        ? firstWait.profile[0]
        : firstWait.profile;
      if (p?.email) {
        nextWaitlisted = {
          id: firstWait.id,
          email: p.email,
          full_name: p.full_name ?? "",
        };
      }
    }
  }

  const { error } = await supabase.rpc("cancel_shift_rsvp", {
    p_shift_id: shiftId,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  // Check if that waitlisted member was promoted and email them automatically
  if (adminClient && nextWaitlisted) {
    const { data: afterRow } = await adminClient
      .from("event_registrations")
      .select("rsvp_status")
      .eq("id", nextWaitlisted.id)
      .maybeSingle();

    if (afterRow?.rsvp_status === "registered") {
      const { data: shiftRow } = await adminClient
        .from("event_shifts")
        .select("label, start_time, end_time, events(id, title, location)")
        .eq("id", shiftId)
        .maybeSingle();

      if (shiftRow?.events) {
        const evt = Array.isArray(shiftRow.events)
          ? shiftRow.events[0]
          : shiftRow.events;
        const mail = buildWaitlistPromotionEmail({
          memberName: nextWaitlisted.full_name || "Member",
          eventTitle: evt.title,
          shiftLabel: shiftRow.label,
          timeRange: formatShiftTimeRange(shiftRow.start_time, shiftRow.end_time),
          location: evt.location,
          eventId: evt.id,
        });
        await sendEmail({ to: nextWaitlisted.email, ...mail });
      }
    }
  }

  revalidatePath("/events");
  if (eventId) revalidatePath(`/events/${eventId}`);
  return {
    ok: true,
    message:
      "RSVP cancelled. If a waitlist existed, the next member was automatically promoted and notified.",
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
