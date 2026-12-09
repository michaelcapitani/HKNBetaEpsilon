"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { buildGoogleCalendarUrl, formatShiftTimeRange } from "@/lib/events/calendar";
import { sendEmail } from "@/lib/email/mailer";
import {
  buildRsvpConfirmationEmail,
  buildWaitlistPromotionEmail,
} from "@/lib/email/templates";

export interface EventActionResult {
  ok: boolean;
  message: string;
  gcalUrl?: string;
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

  // Fetch shift metadata for Google Calendar URL & deferred email notification
  const { data: shiftRow } = await supabase
    .from("event_shifts")
    .select("label, start_time, end_time, events(id, title, location, event_type)")
    .eq("id", shiftId)
    .maybeSingle();

  let gcalUrl: string | undefined;
  let isTutoringEvent = false;
  if (shiftRow?.events) {
    const evt = Array.isArray(shiftRow.events)
      ? shiftRow.events[0]
      : shiftRow.events;
    isTutoringEvent = evt.event_type === "tutoring";
    const shiftSuffix =
      shiftRow.label && shiftRow.label !== "Main Session"
        ? ` · ${shiftRow.label}`
        : "";
    gcalUrl = buildGoogleCalendarUrl({
      uid: shiftId,
      title: `${evt.title}${shiftSuffix}`,
      location: evt.location,
      description: "IEEE-HKN Beta Epsilon Event RSVP",
      startTime: shiftRow.start_time,
      endTime: shiftRow.end_time,
    });
    const mail = buildRsvpConfirmationEmail({
      memberName: profile.full_name || profile.uniqname || "Member",
      eventTitle: evt.title,
      shiftLabel: shiftRow.label,
      timeRange: formatShiftTimeRange(shiftRow.start_time, shiftRow.end_time),
      location: evt.location,
      status,
      eventId: evt.id,
    });
    const recipientEmail = profile.email;
    after(async () => {
      await sendEmail({ to: recipientEmail, ...mail });
    });
  }

  revalidatePath("/events");
  revalidatePath("/progress");
  if (isTutoringEvent) revalidatePath("/tutoring");
  if (eventId) revalidatePath(`/events/${eventId}`);

  return {
    ok: true,
    message:
      status === "waitlisted"
        ? "Shift is currently full — you have been added to the waitlist."
        : "RSVP confirmed! You are registered for this shift.",
    gcalUrl,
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

  const adminClient = createServiceRoleClient();

  // Prefer atomic RPC returning the exact promoted profile_id; fall back to legacy RPC if migration not yet applied
  let promotedProfileId: string | null = null;
  const { data: promotedData, error: v2Error } = await supabase.rpc(
    "cancel_shift_rsvp_with_promotion",
    { p_shift_id: shiftId }
  );

  if (v2Error) {
    if (
      v2Error.code === "PGRST202" ||
      v2Error.message.includes("cancel_shift_rsvp_with_promotion")
    ) {
      const { error: legacyError } = await supabase.rpc("cancel_shift_rsvp", {
        p_shift_id: shiftId,
      });
      if (legacyError) {
        return { ok: false, message: legacyError.message };
      }
    } else {
      return { ok: false, message: v2Error.message };
    }
  } else if (typeof promotedData === "string" && promotedData) {
    promotedProfileId = promotedData;
  }

  // Email the atomically promoted member off the critical path via after()
  if (adminClient && promotedProfileId) {
    const targetProfileId = promotedProfileId;
    after(async () => {
      const [{ data: memberRow }, { data: shiftRow }] = await Promise.all([
        adminClient
          .from("profiles")
          .select("email, full_name")
          .eq("id", targetProfileId)
          .maybeSingle(),
        adminClient
          .from("event_shifts")
          .select("label, start_time, end_time, events(id, title, location)")
          .eq("id", shiftId)
          .maybeSingle(),
      ]);

      if (memberRow?.email && shiftRow?.events) {
        const evt = Array.isArray(shiftRow.events)
          ? shiftRow.events[0]
          : shiftRow.events;
        const mail = buildWaitlistPromotionEmail({
          memberName: memberRow.full_name || "Member",
          eventTitle: evt.title,
          shiftLabel: shiftRow.label,
          timeRange: formatShiftTimeRange(shiftRow.start_time, shiftRow.end_time),
          location: evt.location,
          eventId: evt.id,
        });
        await sendEmail({ to: memberRow.email, ...mail });
      }
    });
  }

  revalidatePath("/events");
  revalidatePath("/tutoring");
  if (eventId) revalidatePath(`/events/${eventId}`);
  revalidatePath("/progress");
  return {
    ok: true,
    message:
      "RSVP cancelled. If a waitlist existed, the next member was automatically promoted and notified.",
  };
}

export async function toggleGcalAutoSyncAction(
  enabled: boolean
): Promise<EventActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sign in required." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ gcal_auto_sync: enabled })
    .eq("id", profile.id);

  if (error) {
    return { ok: false, message: `Could not update setting: ${error.message}` };
  }

  revalidatePath("/events");
  revalidatePath("/profile");
  return {
    ok: true,
    message: enabled
      ? "Google Calendar RSVP auto-sync enabled! Subscribe once below so every event you sign up for appears automatically."
      : "Google Calendar RSVP auto-sync paused.",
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

  if (eventId) {
    revalidatePath(`/events/${eventId}`);
  } else {
    revalidatePath("/events");
  }
  return {
    ok: true,
    message:
      "Check-in recorded! The event organizer can now confirm your attendance credit.",
  };
}
