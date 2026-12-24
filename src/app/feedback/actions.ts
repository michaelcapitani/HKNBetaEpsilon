"use server";

import { randomUUID } from "crypto";
import { headers } from "next/headers";
import {
  createServerSupabaseClient,
  getCurrentProfile,
} from "@/lib/supabase/server";
import { isValidEmailFormat, normalizeEmail } from "@/lib/auth/policy";
import { notifyAdminsOfNewFeedback } from "@/lib/email/feedback-notification";

export type FeedbackCategory = "bug" | "feedback" | "feature";

export interface SubmitFeedbackResult {
  ok: boolean;
  message: string;
  fieldErrors?: Partial<
    Record<
      "category" | "message" | "page_url" | "submitter_name" | "submitter_email",
      string
    >
  >;
}

const VALID_CATEGORIES = new Set<FeedbackCategory>([
  "bug",
  "feedback",
  "feature",
]);

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_REQUESTS = 5;
const RATE_LIMIT_MAX_KEYS = 2000;

const ipSubmissionTimestamps = new Map<string, number[]>();

function isRateLimited(ipKey: string, now: number): boolean {
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const existing = (ipSubmissionTimestamps.get(ipKey) ?? []).filter(
    (ts) => ts > cutoff
  );

  if (existing.length >= RATE_LIMIT_MAX_REQUESTS) {
    ipSubmissionTimestamps.set(ipKey, existing);
    return true;
  }

  existing.push(now);
  ipSubmissionTimestamps.set(ipKey, existing);

  // Prevent unbounded memory growth across long-lived serverless instances.
  if (ipSubmissionTimestamps.size > RATE_LIMIT_MAX_KEYS) {
    for (const [k, list] of ipSubmissionTimestamps.entries()) {
      const fresh = list.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        ipSubmissionTimestamps.delete(k);
      } else {
        ipSubmissionTimestamps.set(k, fresh);
      }
      if (ipSubmissionTimestamps.size <= RATE_LIMIT_MAX_KEYS / 2) break;
    }
  }

  return false;
}

async function resolveClientIp(): Promise<string> {
  try {
    const hdrs = await headers();
    const forwarded = hdrs.get("x-forwarded-for");
    if (forwarded) {
      const first = forwarded.split(",")[0]?.trim();
      if (first) return first;
    }
    const realIp = hdrs.get("x-real-ip")?.trim();
    if (realIp) return realIp;
  } catch {
    // Fallback when headers() is unavailable
  }
  return "unknown";
}

function cleanSingleLine(
  formData: FormData,
  key: string,
  maxLength: number
): string {
  const raw = formData.get(key);
  return typeof raw === "string"
    ? raw.trim().replace(/\s+/g, " ").slice(0, maxLength)
    : "";
}

function sanitizePageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) {
    return trimmed.slice(0, 500);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    // Reject non-URL/unsafe protocols like javascript:
  }
  return null;
}

/**
 * Public & member server action to submit a bug report, general feedback,
 * or feature request into `public.site_feedback`.
 */
export async function submitSiteFeedbackAction(
  _prev: SubmitFeedbackResult | null,
  formData: FormData
): Promise<SubmitFeedbackResult> {
  // Honeypot field for naive bots — silently succeed without storing.
  const honeypot = cleanSingleLine(formData, "company_website", 100);
  if (honeypot) {
    return {
      ok: true,
      message: "Thank you — your submission has been received.",
    };
  }

  const clientIp = await resolveClientIp();
  if (isRateLimited(clientIp, Date.now())) {
    return {
      ok: false,
      message:
        "You have submitted several items recently. Please wait a few minutes before submitting again.",
    };
  }

  const rawCategory = cleanSingleLine(formData, "category", 32).toLowerCase();
  const rawMessage =
    typeof formData.get("message") === "string"
      ? (formData.get("message") as string).trim()
      : "";
  const rawPageUrl = cleanSingleLine(formData, "page_url", 500);
  const rawName = cleanSingleLine(formData, "submitter_name", 120);
  const rawEmail = cleanSingleLine(formData, "submitter_email", 254);

  const fieldErrors: NonNullable<SubmitFeedbackResult["fieldErrors"]> = {};

  if (!VALID_CATEGORIES.has(rawCategory as FeedbackCategory)) {
    fieldErrors.category = "Please select a feedback category.";
  }

  if (rawMessage.length < 5) {
    fieldErrors.message =
      "Please enter at least 5 characters describing the issue or feedback.";
  } else if (rawMessage.length > 3000) {
    fieldErrors.message = "Please keep your message under 3,000 characters.";
  }

  let normalizedEmail: string | null = null;
  if (rawEmail) {
    const candidate = normalizeEmail(rawEmail);
    if (!isValidEmailFormat(candidate)) {
      fieldErrors.submitter_email = "Please enter a valid email address.";
    } else {
      normalizedEmail = candidate;
    }
  }

  let safePageUrl: string | null = null;
  if (rawPageUrl) {
    safePageUrl = sanitizePageUrl(rawPageUrl);
    if (!safePageUrl) {
      fieldErrors.page_url =
        "Please enter a relative path (e.g. /events) or a valid https:// URL.";
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      message: "Please fix the highlighted fields and try again.",
      fieldErrors,
    };
  }

  const profile = await getCurrentProfile();
  const client = await createServerSupabaseClient();
  if (!client) {
    return {
      ok: false,
      message:
        "Feedback submission is temporarily unavailable. Please email hkn-officers@umich.edu instead.",
    };
  }

  const feedbackId = randomUUID();
  const createdAt = new Date().toISOString();

  const { error } = await client.from("site_feedback").insert({
    id: feedbackId,
    category: rawCategory as FeedbackCategory,
    message: rawMessage,
    page_url: safePageUrl,
    submitter_name: rawName || null,
    submitter_email: normalizedEmail,
    profile_id: profile?.id ?? null,
    status: "open",
  });

  if (error) {
    return {
      ok: false,
      message:
        "We could not save your feedback right now. Please try again or email hkn-officers@umich.edu.",
    };
  }

  await notifyAdminsOfNewFeedback({
    id: feedbackId,
    category: rawCategory as FeedbackCategory,
    message: rawMessage,
    pageUrl: safePageUrl,
    submitterName: rawName || null,
    submitterEmail: normalizedEmail,
    createdAt,
  });

  return {
    ok: true,
    message:
      "Thank you! Your submission has been emailed to the IEEE-HKN Beta Epsilon website administrators.",
  };
}
