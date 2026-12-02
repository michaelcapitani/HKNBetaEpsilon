import { describe, expect, it } from "vitest";
import { summarizePositionTally } from "./tally";

describe("summarizePositionTally", () => {
  it("identifies a strict majority winner (>50% of non-abstain votes)", () => {
    const summary = summarizePositionTally([
      { candidate_profile_id: "c1", is_abstain: false, vote_count: 14 },
      { candidate_profile_id: "c2", is_abstain: false, vote_count: 10 },
      { candidate_profile_id: null, is_abstain: true, vote_count: 4 },
    ]);

    expect(summary.totalBallots).toBe(28);
    expect(summary.abstainVotes).toBe(4);
    expect(summary.nonAbstainVotes).toBe(24);
    expect(summary.majorityWinnerId).toBe("c1");
    expect(summary.needsRunoff).toBe(false);
    expect(summary.candidates[0].percentOfNonAbstain).toBe(58.3);
  });

  it("flags a runoff when no candidate clears 50%", () => {
    const summary = summarizePositionTally([
      { candidate_profile_id: "c1", is_abstain: false, vote_count: 10 },
      { candidate_profile_id: "c2", is_abstain: false, vote_count: 9 },
      { candidate_profile_id: "c3", is_abstain: false, vote_count: 6 },
    ]);

    expect(summary.majorityWinnerId).toBeNull();
    expect(summary.needsRunoff).toBe(true);
  });
});
