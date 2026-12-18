"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { canManageProgress } from "@/lib/auth/policy";
import { sendEmail } from "@/lib/email/mailer";
import { getPortalBaseUrl, renderHknEmailLayout } from "@/lib/email/templates";
import { createUserNotification } from "@/lib/notifications/server";

export interface ProgressActionResult {
  ok: boolean;
  message: string;
}

export async function toggleManualCheckAction(
  semesterId: string,
  categoryId: string,
  profileId: string,
  completed: boolean
): Promise<ProgressActionResult> {
  const caller = await getCurrentProfile();
  if (!caller || !canManageProgress(caller)) {
    return {
      ok: false,
      message: "Progress management permission required.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const { error } = await supabase.from("manual_requirement_checks").upsert(
    {
      semester_id: semesterId,
      requirement_category_id: categoryId,
      profile_id: profileId,
      completed,
      completed_by: caller.id,
      completed_at: new Date().toISOString(),
    },
    { onConflict: "semester_id,requirement_category_id,profile_id" }
  );

  if (error) {
    return { ok: false, message: `Checklist update failed: ${error.message}` };
  }

  // Best-effort notification + email when approving/rejecting a PDF requirement submission
  try {
    const reader = createServiceRoleClient() ?? supabase;
    const { data: submission } = await reader
      .from("requirement_submissions")
      .select("id, file_name")
      .eq("semester_id", semesterId)
      .eq("requirement_category_id", categoryId)
      .eq("profile_id", profileId)
      .maybeSingle<{ id: string; file_name: string | null }>();

    if (submission) {
      const [{ data: category }, { data: member }] = await Promise.all([
        reader
          .from("requirement_categories")
          .select("name")
          .eq("id", categoryId)
          .maybeSingle<{ name: string | null }>(),
        reader
          .from("profiles")
          .select("email, full_name, email_prefs")
          .eq("id", profileId)
          .maybeSingle<{
            email: string | null;
            full_name: string | null;
            email_prefs: Record<string, boolean> | null;
          }>(),
      ]);

      const categoryName = category?.name?.trim() || "Requirement Submission";
      const fileLabel = submission.file_name ? ` (${submission.file_name})` : "";
      const decisionLabel = completed ? "Approved" : "Needs Revision";

      await createUserNotification({
        userId: profileId,
        kind: "requirement_decision",
        title: `${categoryName}: ${decisionLabel}`,
        body: completed
          ? `Your PDF submission${fileLabel} has been verified by an officer.`
          : `Your PDF submission${fileLabel} was reset to incomplete. Please check your progress portal or contact an officer.`,
        href: "/progress",
      });

      const wantsEmails = member?.email_prefs?.requirements !== false;
      if (member?.email && wantsEmails) {
        const portalUrl = `${getPortalBaseUrl()}/progress`;
        const greeting = member.full_name ? `Hi ${member.full_name},` : "Hi,";
        const bodyLine = completed
          ? `Your IEEE-HKN requirement PDF submission for "${categoryName}"${fileLabel} has been approved and verified by an officer.`
          : `Your IEEE-HKN requirement PDF submission for "${categoryName}"${fileLabel} was not approved and has been reset to incomplete. Please review and re-upload if needed, or reach out to an officer with any questions.`;

        const paragraphs = [greeting, bodyLine];
        const subject = `IEEE-HKN Requirement ${decisionLabel}: ${categoryName}`;
        const html = renderHknEmailLayout({
          eyebrow: "IEEE-HKN Beta Epsilon · Membership Progress",
          heading: `Requirement ${decisionLabel}`,
          bodyParagraphs: paragraphs,
          ctaLabel: "View My Progress",
          ctaUrl: portalUrl,
          footerNote:
            "You can manage requirement email preferences in your IEEE-HKN profile settings.",
        });

        await sendEmail({
          to: member.email,
          subject,
          text: `${paragraphs.join("\n\n")}\n\n${portalUrl}`,
          html,
        });
      }
    }
  } catch (notifyErr) {
    console.error(
      "[admin/progress] Failed to notify member of PDF decision:",
      notifyErr instanceof Error ? notifyErr.message : String(notifyErr)
    );
  }

  revalidatePath("/admin/progress");
  revalidatePath("/progress");
  return {
    ok: true,
    message: completed
      ? "Checklist item marked verified."
      : "Checklist item reset to incomplete.",
  };
}

export async function awardAdhocCreditAction(
  formData: FormData
): Promise<ProgressActionResult> {
  const caller = await getCurrentProfile();
  if (!caller || !canManageProgress(caller)) {
    return {
      ok: false,
      message: "Progress management permission required.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const semesterId = String(formData.get("semester_id") ?? "").trim();
  const categoryId = String(formData.get("requirement_category_id") ?? "").trim();
  const profileId = String(formData.get("profile_id") ?? "").trim();
  const credits = Number(formData.get("credits") ?? 0);
  const reason = String(formData.get("reason") ?? "").trim();

  if (!semesterId || !categoryId || !profileId || !reason || Number.isNaN(credits)) {
    return {
      ok: false,
      message: "Select a member, category, numeric credits, and reason.",
    };
  }

  const { error } = await supabase.from("adhoc_credits").insert({
    semester_id: semesterId,
    requirement_category_id: categoryId,
    profile_id: profileId,
    credits,
    reason,
    awarded_by: caller.id,
  });

  if (error) {
    return { ok: false, message: `Could not award credit: ${error.message}` };
  }

  revalidatePath("/admin/progress");
  revalidatePath("/progress");
  return {
    ok: true,
    message: `Awarded ${credits} ad-hoc credit(s).`,
  };
}

export async function bulkPromoteCompletedElecteesAction(
  profileIds: string[],
  semesterName: string
): Promise<ProgressActionResult> {
  const caller = await getCurrentProfile();
  if (!caller || !canManageProgress(caller)) {
    return {
      ok: false,
      message: "Progress & member management permission required.",
    };
  }

  const cleanIds = Array.from(new Set(profileIds.map((id) => id.trim()).filter(Boolean)));
  if (cleanIds.length === 0) {
    return { ok: false, message: "No completed electees selected to promote." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const { error } = await supabase
    .from("profiles")
    .update({
      membership_status: "active_member",
      initiation_term: semesterName || null,
    })
    .in("id", cleanIds)
    .eq("membership_status", "electee");

  if (error) {
    return {
      ok: false,
      message: `Bulk promotion failed: ${error.message}`,
    };
  }

  revalidatePath("/admin/progress");
  revalidatePath("/admin/members");
  revalidatePath("/members");
  revalidatePath("/progress");
  revalidatePath("/profile");
  return {
    ok: true,
    message: `Promoted ${cleanIds.length} completed electee${cleanIds.length === 1 ? "" : "s"} to Active Member.`,
  };
}
