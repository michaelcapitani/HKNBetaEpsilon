import type { RawTallyRow, TallySummary } from "./types";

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
