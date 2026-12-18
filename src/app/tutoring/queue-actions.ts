"use server";

import { revalidatePath } from "next/cache";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import {
  createServerSupabaseClient,
  getCurrentProfile,
} from "@/lib/supabase/server";

export type TutoringQueueStatus =
  | "scheduled"
  | "waiting"
  | "in_session"
  | "completed"
  | "cancelled";

const ALLOWED_QUEUE_STATUSES: ReadonlySet<TutoringQueueStatus> = new Set([
  "scheduled",
  "waiting",
  "in_session",
  "completed",
  "cancelled",
]);

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface UpdateTutoringQueueStatusResult {
  ok: boolean;
  message?: string;
  queueStatus?: TutoringQueueStatus;
  checked_in_at?: string | null;
  completed_at?: string | null;
}

export async function updateTutoringQueueStatusAction({
  signupId,
  queueStatus,
}: {
  signupId: string;
  queueStatus: TutoringQueueStatus;
}): Promise<UpdateTutoringQueueStatusResult> {
  if (!UUID_RE.test(signupId)) {
    return { ok: false, message: "Invalid sign-up ID." };
  }
  if (!ALLOWED_QUEUE_STATUSES.has(queueStatus)) {
    return { ok: false, message: "Invalid queue status." };
  }

  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sign in required." };
  }

  const isAuthorized = Boolean(
    profile.is_officer ||
      profile.is_admin ||
      profile.is_advisor ||
      profile.membership_status === "active_member" ||
      profile.membership_status === "electee"
  );

  if (!isAuthorized) {
    return {
      ok: false,
      message: "Only IEEE-HKN tutors, members, electees, and officers can manage the check-in queue.",
    };
  }

  const client = createServiceRoleClient() ?? (await createServerSupabaseClient());
  if (!client) {
    return { ok: false, message: "Database is temporarily unavailable." };
  }

  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = {
    queue_status: queueStatus,
  };
  if (queueStatus === "waiting") {
    payload.checked_in_at = nowIso;
  } else if (queueStatus === "completed") {
    payload.completed_at = nowIso;
  }

  const { data, error } = await client
    .from("tutoring_student_signups")
    .update(payload)
    .eq("id", signupId)
    .select("id, queue_status, checked_in_at, completed_at")
    .maybeSingle();

  if (error) {
    const msg = error.message.toLowerCase();
    if (
      error.code === "42703" ||
      error.code === "PGRST204" ||
      msg.includes("queue_status")
    ) {
      return {
        ok: false,
        message: "Queue tracking columns have not been migrated in the database yet.",
      };
    }
    return { ok: false, message: `Could not update queue status: ${error.message}` };
  }

  if (!data) {
    return { ok: false, message: "Sign-up record not found." };
  }

  revalidatePath("/tutoring");

  return {
    ok: true,
    queueStatus: data.queue_status as TutoringQueueStatus,
    checked_in_at: (data.checked_in_at as string | null) ?? null,
    completed_at: (data.completed_at as string | null) ?? null,
  };
}
