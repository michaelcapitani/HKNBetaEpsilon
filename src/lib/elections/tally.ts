import type {
  PollEligibility,
  PollOptionRow,
  PollTallySummary,
  RawPollTallyRow,
  RawTallyRow,
  TallySummary,
} from "./types";
import type { UserProfile } from "@/lib/auth/policy";

/**
 * Computes official secret ballot tally summary.
 * Majority winner requires strictly > 50% of non-abstain votes.
 */
export function summarizePositionTally(rows: readonly RawTallyRow[]): TallySummary {
  let abstainVotes = 0;
  const candidateMap = new Map<string, number>();

  for (const row of rows) {
    const count = Number(row.vote_count ?? 0);
    if (row.is_abstain || !row.candidate_profile_id) {
      abstainVotes += count;
    } else {
      candidateMap.set(
        row.candidate_profile_id,
        (candidateMap.get(row.candidate_profile_id) ?? 0) + count
      );
    }
  }

  const nonAbstainVotes = Array.from(candidateMap.values()).reduce(
    (sum, n) => sum + n,
    0
  );
  const totalBallots = nonAbstainVotes + abstainVotes;

  const candidates = Array.from(candidateMap.entries())
    .map(([candidate_profile_id, votes]) => ({
      candidate_profile_id,
      votes,
      percentOfNonAbstain:
        nonAbstainVotes > 0 ? Math.round((votes / nonAbstainVotes) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.votes - a.votes);

  const leader = candidates[0];
  const majorityWinnerId =
    leader && nonAbstainVotes > 0 && leader.votes * 2 > nonAbstainVotes
      ? leader.candidate_profile_id
      : null;

  const needsRunoff = candidates.length > 1 && majorityWinnerId === null && nonAbstainVotes > 0;

  return {
    totalBallots,
    abstainVotes,
    nonAbstainVotes,
    candidates,
    majorityWinnerId,
    needsRunoff,
  };
}

export function isProfileEligibleForPoll(
  profile: Pick<
    UserProfile,
    "membership_status" | "is_officer" | "is_advisor" | "is_admin"
  > | null,
  eligibility: PollEligibility
): boolean {
  if (!profile) return false;
  switch (eligibility) {
    case "active_members":
      return profile.membership_status === "active_member";
    case "all_hkn":
      return (
        profile.membership_status === "electee" ||
        profile.membership_status === "active_member" ||
        profile.membership_status === "inactive_member" ||
        profile.membership_status === "alumni" ||
        profile.is_officer ||
        profile.is_advisor
      );
    case "officers_only":
      return profile.is_officer || profile.is_admin;
    case "all_umich":
      return true;
    default:
      return false;
  }
}

export function summarizePollTally(
  rows: readonly RawPollTallyRow[],
  options: readonly Pick<PollOptionRow, "id" | "label" | "sort_order">[]
): PollTallySummary {
  let abstainVotes = 0;
  const countByOption = new Map<string, number>();

  for (const row of rows) {
    const count = Number(row.vote_count ?? 0);
    if (row.is_abstain || !row.option_id) {
      abstainVotes += count;
    } else {
      countByOption.set(
        row.option_id,
        (countByOption.get(row.option_id) ?? 0) + count
      );
    }
  }

  const nonAbstainVotes = Array.from(countByOption.values()).reduce(
    (sum, n) => sum + n,
    0
  );
  const totalBallots = nonAbstainVotes + abstainVotes;

  const summarized = [...options]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((opt) => {
      const votes = countByOption.get(opt.id) ?? 0;
      return {
        option_id: opt.id,
        label: opt.label,
        votes,
        percentOfNonAbstain:
          nonAbstainVotes > 0
            ? Math.round((votes / nonAbstainVotes) * 1000) / 10
            : 0,
        percentOfTotal:
          totalBallots > 0
            ? Math.round((votes / totalBallots) * 1000) / 10
            : 0,
      };
    });

  const sortedByVotes = [...summarized].sort((a, b) => b.votes - a.votes);
  const top = sortedByVotes[0];
  const second = sortedByVotes[1];
  const hasVotes = Boolean(top && top.votes > 0);
  const isTie = Boolean(hasVotes && second && second.votes === top.votes);
  const leadingOptionId = hasVotes && !isTie ? top.option_id : null;

  return {
    totalBallots,
    abstainVotes,
    nonAbstainVotes,
    options: summarized,
    leadingOptionId,
    isTie,
  };
}
