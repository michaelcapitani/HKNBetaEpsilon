"use server";

import { headers } from "next/headers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isValidEmailFormat, normalizeEmail } from "@/lib/auth/policy";

export interface StudentTutoringSignupResult {
  ok: boolean;
  message: string;
  fieldErrors?: Partial<
    Record<"student_name" | "student_email" | "shift_id", string>
  >;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Lightweight in-memory sliding-window rate limiter per client IP
// (5 requests per 10 minutes per serverless instance).
const IP_WINDOW_MS = 10 * 60 * 1000;
const IP_MAX_ATTEMPTS = 5;
const ipBuckets = new Map<string, number[]>();

function isIpRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = ipBuckets.get(ip) ?? [];
  const recent = prev.filter((ts) => now - ts < IP_WINDOW_MS);
  if (recent.length >= IP_MAX_ATTEMPTS) {
    ipBuckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipBuckets.set(ip, recent);
  if (ipBuckets.size > 500) {
    for (const [k, list] of ipBuckets.entries()) {
      if (list.every((ts) => now - ts >= IP_WINDOW_MS)) ipBuckets.delete(k);
    }
  }
  return false;
}

function field(formData: FormData, key: string, max: number): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";
}

/**
 * Non-member sign-up for an Advising & Peer Tutoring shift.
 * FormData keys: shift_id, student_name, student_email, course_or_topic?,
 * preferred_advisor_name?, notes?. Usable as a useActionState action
 * `(prev, formData)` or directly `(null, formData)`.
 */
export async function submitStudentTutoringSignupAction(
  _prev: StudentTutoringSignupResult | null,
  formData: FormData
): Promise<StudentTutoringSignupResult> {
  const shiftId = field(formData, "shift_id", 64);
  const name = field(formData, "student_name", 120);
  const email = normalizeEmail(field(formData, "student_email", 254));
  const course = field(formData, "course_or_topic", 200);
  const advisor = field(formData, "preferred_advisor_name", 120);
  const notes =
    typeof formData.get("notes") === "string"
      ? (formData.get("notes") as string).trim().slice(0, 1000)
      : "";

  const fieldErrors: NonNullable<StudentTutoringSignupResult["fieldErrors"]> = {};
  if (!UUID_RE.test(shiftId)) fieldErrors.shift_id = "Please choose a valid shift.";
  if (!name) fieldErrors.student_name = "Please enter your name.";
  if (!email || !isValidEmailFormat(email))
    fieldErrors.student_email = "Please enter a valid email address.";
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors };
  }

  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIp = forwarded || hdrs.get("x-real-ip")?.trim() || "unknown";
  if (isIpRateLimited(clientIp)) {
    return {
      ok: false,
      message: "Too many sign-up attempts. Please wait a few minutes and try again.",
    };
  }

  const client = await createServerSupabaseClient();
  if (!client) {
    return { ok: false, message: "Sign-ups are temporarily unavailable. Please try again later." };
  }

  // Confirm the shift is an upcoming public tutoring shift.
  const { data: shift, error: shiftError } = await client
    .from("event_shifts")
    .select("id, end_time, events!inner(event_type, is_published, visibility)")
    .eq("id", shiftId)
    .maybeSingle();

  if (shiftError) {
    console.error("[tutoring-signup] shift lookup failed:", shiftError.code, shiftError.message);
    return { ok: false, message: "We couldn't verify that shift right now. Please try again." };
  }
  const evtRaw = (shift as { events?: unknown } | null)?.events;
  const evt = (Array.isArray(evtRaw) ? evtRaw[0] : evtRaw) as
    | { event_type: string; is_published: boolean; visibility: string }
    | undefined;
  if (
    !shift ||
    !evt ||
    evt.event_type !== "tutoring" ||
    !evt.is_published ||
    evt.visibility !== "public" ||
    new Date(String((shift as { end_time: string }).end_time)).getTime() < Date.now()
  ) {
    return { ok: false, message: "That shift is no longer available for sign-up." };
  }

  const { error } = await client.from("tutoring_student_signups").insert({
    shift_id: shiftId,
    student_name: name,
    student_email: email,
    preferred_advisor_name: advisor || null,
    course_or_topic: course || null,
    notes: notes || null,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        message: "You're already signed up for this shift with that email address.",
        fieldErrors: { student_email: "Already signed up for this shift." },
      };
    }
    console.error("[tutoring-signup] insert failed:", error.code, error.message);
    return { ok: false, message: "We couldn't save your sign-up. Please try again." };
  }

  return {
    ok: true,
    message: "You're signed up! Just drop by the shift — an HKN member will be happy to help.",
  };
}
