import { createServiceRoleClient } from "@/lib/supabase/admin";

export interface CreateUserNotificationInput {
  userId: string;
  kind: string;
  title: string;
  body?: string | null;
  href?: string | null;
}

/**
 * Best-effort server helper to insert an in-app notification for a profile.
 * Uses the service-role client so server actions/webhooks can notify any member.
 * Logs and swallows transient failures so primary user flows are never blocked.
 */
export async function createUserNotification(
  input: CreateUserNotificationInput
): Promise<boolean> {
  const admin = createServiceRoleClient();
  if (!admin) {
    console.warn("[notifications] Service role client unavailable; skipped notification.");
    return false;
  }

  try {
    const { error } = await admin.from("user_notifications").insert({
      user_id: input.userId,
      kind: input.kind,
      title: input.title,
      body: input.body ?? null,
      href: input.href ?? null,
    });

    if (error) {
      console.error("[notifications] Failed to create notification:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error(
      "[notifications] Unexpected error creating notification:",
      err instanceof Error ? err.message : String(err)
    );
    return false;
  }
}
