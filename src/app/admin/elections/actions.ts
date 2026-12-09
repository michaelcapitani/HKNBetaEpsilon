"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canManageElections } from "@/lib/auth/policy";
import {
  STANDARD_OFFICER_SLATE,
  type ElectionStatus,
  type PollEligibility,
  type PollResultsVisibility,
  type PollStatus,
  type PollType,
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
    message: `Created "${title}"${seedStandard ? ` with ${STANDARD_OFFICER_SLATE.length} standard leadership positions` : ""}.`,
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

export async function deleteElectionAction(
  electionId: string
): Promise<AdminElectionActionResult> {
  const check = await assertElectionManager();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  if (!electionId) {
    return { ok: false, message: "Election ID is required." };
  }

  const { error } = await check.supabase
    .from("elections")
    .delete()
    .eq("id", electionId);

  if (error) {
    return { ok: false, message: `Could not delete election: ${error.message}` };
  }

  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  return {
    ok: true,
    message: "Election deleted permanently.",
  };
}

export async function createPollAction(
  formData: FormData
): Promise<AdminElectionActionResult> {
  const check = await assertElectionManager();
  if (check.error || !check.supabase || !check.caller) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const pollType = (String(formData.get("poll_type") ?? "general").trim() ||
    "general") as PollType;
  const eligibility = (String(
    formData.get("eligibility") ?? "active_members"
  ).trim() || "active_members") as PollEligibility;
  const resultsVisibility = (String(
    formData.get("results_visibility") ?? "percentages_and_counts"
  ).trim() || "percentages_and_counts") as PollResultsVisibility;
  const initialStatus = (String(formData.get("status") ?? "open").trim() ||
    "open") as PollStatus;
  const allowAbstain =
    formData.get("allow_abstain") === "on" ||
    formData.get("allow_abstain") === "true";
  const showResultsWhileOpen =
    formData.get("show_results_while_open") === "on" ||
    formData.get("show_results_while_open") === "true";

  const rawOptions = String(formData.get("options_text") ?? "");
  const options = rawOptions
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (!title) {
    return { ok: false, message: "Poll title / question is required." };
  }
  if (options.length < 2) {
    return {
      ok: false,
      message: "Enter at least 2 voting options (one per line).",
    };
  }

  const now = new Date().toISOString();
  const { data: created, error } = await check.supabase
    .from("polls")
    .insert({
      title,
      description,
      poll_type: pollType,
      status: initialStatus,
      eligibility,
      allow_abstain: allowAbstain,
      results_visibility: resultsVisibility,
      show_results_while_open: showResultsWhileOpen,
      created_by: check.caller.id,
      opened_at: initialStatus === "open" ? now : null,
      closed_at: initialStatus === "closed" ? now : null,
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, message: `Could not create poll: ${error?.message}` };
  }

  const { error: optError } = await check.supabase.from("poll_options").insert(
    options.map((label, idx) => ({
      poll_id: created.id,
      label,
      sort_order: idx + 1,
    }))
  );

  if (optError) {
    await check.supabase.from("polls").delete().eq("id", created.id);
    return {
      ok: false,
      message: `Could not save poll options: ${optError.message}`,
    };
  }

  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  return {
    ok: true,
    message: `Created poll "${title}" with ${options.length} options.`,
  };
}

export async function updatePollStatusAction(
  pollId: string,
  status: PollStatus
): Promise<AdminElectionActionResult> {
  const check = await assertElectionManager();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { status };
  if (status === "open") patch.opened_at = now;
  if (status === "closed") patch.closed_at = now;

  const { error } = await check.supabase
    .from("polls")
    .update(patch)
    .eq("id", pollId);

  if (error) {
    return { ok: false, message: `Could not update poll status: ${error.message}` };
  }

  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  return {
    ok: true,
    message: `Poll status updated to ${status}.`,
  };
}

export async function updatePollDisplayAction(
  pollId: string,
  resultsVisibility: PollResultsVisibility,
  showResultsWhileOpen: boolean
): Promise<AdminElectionActionResult> {
  const check = await assertElectionManager();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const { error } = await check.supabase
    .from("polls")
    .update({
      results_visibility: resultsVisibility,
      show_results_while_open: showResultsWhileOpen,
    })
    .eq("id", pollId);

  if (error) {
    return { ok: false, message: `Could not update display settings: ${error.message}` };
  }

  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  return {
    ok: true,
    message: "Poll results display settings updated.",
  };
}

export async function deletePollAction(
  pollId: string
): Promise<AdminElectionActionResult> {
  const check = await assertElectionManager();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const { error } = await check.supabase
    .from("polls")
    .delete()
    .eq("id", pollId);

  if (error) {
    return { ok: false, message: `Could not delete poll: ${error.message}` };
  }

  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  return {
    ok: true,
    message: "Poll deleted permanently.",
  };
}
