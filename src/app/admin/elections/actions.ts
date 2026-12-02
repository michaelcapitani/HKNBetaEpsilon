"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canManageElections } from "@/lib/auth/policy";
import {
  STANDARD_OFFICER_SLATE,
  type ElectionStatus,
  type PositionVotingStatus,
} from "@/lib/elections/types";

export interface AdminElectionActionResult {
  ok: boolean;
  message: string;
}

async function assertElectionManager() {
  const caller = await getCurrentProfile();
  if (!caller || !canManageElections(caller)) {
    return { caller: null, supabase: null, error: "Election management permission required." };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { caller: null, supabase: null, error: "Supabase not configured." };
  return { caller, supabase, error: null };
}

export async function createElectionAction(
  formData: FormData
): Promise<AdminElectionActionResult> {
  const check = await assertElectionManager();
  if (check.error || !check.supabase || !check.caller) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const seedStandard =
    formData.get("seed_standard") === "on" ||
    formData.get("seed_standard") === "true";

  if (!title) return { ok: false, message: "Election title is required." };

  const { data: created, error } = await check.supabase
    .from("elections")
    .insert({
      title,
      description,
      status: "nominations_open",
      nominations_open_at: new Date().toISOString(),
      nominations_close_at: new Date(
        Date.now() + 14 * 24 * 60 * 60 * 1000
      ).toISOString(),
      created_by: check.caller.id,
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, message: `Could not create election: ${error?.message}` };
  }

  if (seedStandard) {
    await check.supabase.from("election_positions").insert(
      STANDARD_OFFICER_SLATE.map((pos, idx) => ({
        election_id: created.id,
        title: pos.title,
        description: pos.description,
        sort_order: idx + 1,
      }))
    );
  }

  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  return {
    ok: true,
    message: `Created "${title}"${seedStandard ? " with 9 standard officer positions" : ""}.`,
  };
}

export async function updateElectionStatusAction(
  electionId: string,
  status: ElectionStatus
): Promise<AdminElectionActionResult> {
  const check = await assertElectionManager();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const { error } = await check.supabase
    .from("elections")
    .update({ status })
    .eq("id", electionId);

  if (error) {
    return { ok: false, message: `Status update failed: ${error.message}` };
  }

  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  return { ok: true, message: `Election phase updated to ${status.replace("_", " ")}.` };
}

export async function updatePositionVotingAction(
  positionId: string,
  votingStatus: PositionVotingStatus,
  winnerProfileId?: string | null
): Promise<AdminElectionActionResult> {
  const check = await assertElectionManager();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const payload: Record<string, unknown> = { voting_status: votingStatus };
  if (votingStatus === "pending") {
    payload.winner_profile_id = null;
  } else if (winnerProfileId !== undefined) {
    payload.winner_profile_id = winnerProfileId;
  }

  const { error } = await check.supabase
    .from("election_positions")
    .update(payload)
    .eq("id", positionId);

  if (error) {
    return { ok: false, message: `Position update failed: ${error.message}` };
  }

  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  return {
    ok: true,
    message:
      votingStatus === "open"
        ? "Secret ballot opened for this position."
        : votingStatus === "pending"
          ? "Position returned to Nominations (voting paused)."
          : winnerProfileId
            ? "Ballot closed and winner recorded."
            : "Ballot closed.",
  };
}

export async function dropDownCandidateAction(
  electionId: string,
  targetPositionId: string,
  nomineeProfileId: string
): Promise<AdminElectionActionResult> {
  const check = await assertElectionManager();
  if (check.error || !check.supabase || !check.caller) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const { error } = await check.supabase.from("election_nominations").upsert(
    {
      election_id: electionId,
      position_id: targetPositionId,
      nominee_profile_id: nomineeProfileId,
      nominated_by_profile_id: check.caller.id,
      status: "dropped_down",
      responded_at: new Date().toISOString(),
    },
    { onConflict: "position_id,nominee_profile_id" }
  );

  if (error) {
    return { ok: false, message: `Drop-down failed: ${error.message}` };
  }

  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  return {
    ok: true,
    message: "Candidate dropped down onto the selected position ballot.",
  };
}
