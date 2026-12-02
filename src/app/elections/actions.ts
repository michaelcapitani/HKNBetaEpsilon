"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { isHknMember } from "@/lib/auth/policy";
import { sendEmail } from "@/lib/email/mailer";

export interface ElectionActionResult {
  ok: boolean;
  message: string;
}

export async function nominateMemberAction(
  formData: FormData
): Promise<ElectionActionResult> {
  const caller = await getCurrentProfile();
  if (!caller || !isHknMember(caller)) {
    return { ok: false, message: "Only HKN members can submit nominations." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const electionId = String(formData.get("election_id") ?? "").trim();
  const positionId = String(formData.get("position_id") ?? "").trim();
  const nomineeProfileId = String(formData.get("nominee_profile_id") ?? "").trim();

  if (!electionId || !positionId || !nomineeProfileId) {
    return { ok: false, message: "Select a position and a nominee." };
  }

  const isSelf = nomineeProfileId === caller.id;
  const { error } = await supabase.from("election_nominations").insert({
    election_id: electionId,
    position_id: positionId,
    nominee_profile_id: nomineeProfileId,
    nominated_by_profile_id: caller.id,
    status: isSelf ? "accepted" : "pending",
    responded_at: isSelf ? new Date().toISOString() : null,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        message: "That member has already been nominated for this position.",
      };
    }
    return { ok: false, message: `Nomination failed: ${error.message}` };
  }

  // Send email notification via swappable mailer webhook (non-fatal if unconfigured)
  let emailNote = "";
  if (!isSelf) {
    const [{ data: posRow }, { data: nomineeRow }] = await Promise.all([
      supabase
        .from("election_positions")
        .select("title")
        .eq("id", positionId)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("email, full_name")
        .eq("id", nomineeProfileId)
        .maybeSingle(),
    ]);

    if (nomineeRow?.email) {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://hkn.eecs.umich.edu";
      const mailRes = await sendEmail({
        to: nomineeRow.email,
        subject: `IEEE-HKN Beta Epsilon: You were nominated for ${posRow?.title ?? "an Officer Position"}`,
        text: `Hi ${nomineeRow.full_name || "there"},\n\nYou have been nominated for ${posRow?.title ?? "an officer position"} in the IEEE-HKN Beta Epsilon elections.\n\nSign in to accept or decline your nomination: ${siteUrl}/elections\n\n— IEEE-HKN Beta Epsilon Chapter`,
      });
      if (mailRes.sent) {
        emailNote = " Email notification sent.";
      }
    }
  }

  revalidatePath("/elections");
  revalidatePath("/admin/elections");
  return {
    ok: true,
    message: isSelf
      ? "Self-nomination recorded and automatically accepted."
      : `Nomination submitted!${emailNote}`,
  };
}

export async function respondToNominationAction(
  formData: FormData
): Promise<ElectionActionResult> {
  const caller = await getCurrentProfile();
  if (!caller) return { ok: false, message: "Sign in required." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const nominationId = String(formData.get("nomination_id") ?? "").trim();
  const decision = String(formData.get("decision") ?? "").trim();
  const statement = String(formData.get("statement") ?? "").trim() || null;

  if (!nominationId || (decision !== "accepted" && decision !== "declined")) {
    return { ok: false, message: "Invalid nomination response." };
  }

  const { error } = await supabase
    .from("election_nominations")
    .update({
      status: decision,
      statement: decision === "accepted" ? statement : null,
      responded_at: new Date().toISOString(),
    })
    .eq("id", nominationId)
    .eq("nominee_profile_id", caller.id);

  if (error) {
    return { ok: false, message: `Could not save response: ${error.message}` };
  }

  revalidatePath("/elections");
  revalidatePath("/admin/elections");
  return {
    ok: true,
    message:
      decision === "accepted"
        ? "Nomination accepted! You are now on the ballot."
        : "Nomination declined.",
  };
}

export async function castSecretBallotAction(
  formData: FormData
): Promise<ElectionActionResult> {
  const caller = await getCurrentProfile();
  if (!caller || !isHknMember(caller)) {
    return { ok: false, message: "Only HKN members can cast a ballot." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const positionId = String(formData.get("position_id") ?? "").trim();
  const choice = String(formData.get("choice") ?? "").trim();

  if (!positionId || !choice) {
    return { ok: false, message: "Select a candidate or Abstain." };
  }

  const isAbstain = choice === "__abstain__";
  const { error } = await supabase.rpc("cast_secret_ballot", {
    p_position_id: positionId,
    p_candidate_profile_id: isAbstain ? null : choice,
    p_is_abstain: isAbstain,
  });

  if (error) {
    if (error.message.includes("ALREADY_VOTED")) {
      return {
        ok: false,
        message: "You have already cast a secret ballot for this position.",
      };
    }
    return { ok: false, message: error.message };
  }

  revalidatePath("/elections");
  revalidatePath("/admin/elections");
  return {
    ok: true,
    message: "Secret ballot recorded anonymously. Thank you for voting!",
  };
}
