import { describe, expect, it } from "vitest";
import {
  isProfileEligibleForPoll,
  summarizePollTally,
  summarizePositionTally,
} from "./tally";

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

describe("summarizePollTally & isProfileEligibleForPoll", () => {
  it("computes percentages, leading option, and handles zero-vote options", () => {
    const summary = summarizePollTally(
      [
        { option_id: "yes", is_abstain: false, vote_count: 15 },
        { option_id: "no", is_abstain: false, vote_count: 5 },
        { option_id: null, is_abstain: true, vote_count: 5 },
      ],
      [
        { id: "yes", label: "Approve", sort_order: 1 },
        { id: "no", label: "Reject", sort_order: 2 },
        { id: "defer", label: "Defer", sort_order: 3 },
      ]
    );

    expect(summary.totalBallots).toBe(25);
    expect(summary.nonAbstainVotes).toBe(20);
    expect(summary.abstainVotes).toBe(5);
    expect(summary.leadingOptionId).toBe("yes");
    expect(summary.isTie).toBe(false);
    expect(summary.options[0].percentOfNonAbstain).toBe(75);
    expect(summary.options[1].percentOfNonAbstain).toBe(25);
    expect(summary.options[2].votes).toBe(0);
  });

  it("enforces voter eligibility tiers accurately", () => {
    const electee = {
      membership_status: "electee" as const,
      is_officer: false,
      is_advisor: false,
      is_admin: false,
    };
    const active = {
      membership_status: "active_member" as const,
      is_officer: false,
      is_advisor: false,
      is_admin: false,
    };
    const officer = {
      membership_status: "active_member" as const,
      is_officer: true,
      is_advisor: false,
      is_admin: false,
    };

    expect(isProfileEligibleForPoll(electee, "active_members")).toBe(false);
    expect(isProfileEligibleForPoll(electee, "all_hkn")).toBe(true);
    expect(isProfileEligibleForPoll(active, "active_members")).toBe(true);
    expect(isProfileEligibleForPoll(active, "officers_only")).toBe(false);
    expect(isProfileEligibleForPoll(officer, "officers_only")).toBe(true);
  });
});
