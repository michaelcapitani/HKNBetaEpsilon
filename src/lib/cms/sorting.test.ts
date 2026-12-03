import { describe, expect, it } from "vitest";
import type { LeadershipEntry, SponsorEntry } from "./types";
import {
  extractCommitteeName,
  findSharedGroupEmail,
  groupAdvisors,
  groupCommitteeChairs,
  isFacultyAdvisorTitle,
  sortLeadershipGroup,
  sortSponsorsInTier,
} from "./sorting";

function makeLeader(
  overrides: Partial<LeadershipEntry> & {
    id: string;
    full_name: string;
    role_title: string;
    role_group: LeadershipEntry["role_group"];
  }
): LeadershipEntry {
  return {
    role_description: "",
    email: null,
    photo_url: null,
    semester_id: null,
    sort_order: 1,
    is_active: true,
    ...overrides,
  };
}

describe("CMS leadership and sponsor sorting", () => {
  it("sorts committee chairs alphabetically by committee title, then by full name", () => {
    const entries: LeadershipEntry[] = [
      makeLeader({
        id: "1",
        full_name: "Zoe Zhang",
        role_title: "Tutoring Chair",
        role_group: "committee_chairs",
        sort_order: 1,
      }),
      makeLeader({
        id: "2",
        full_name: "Alex Chen",
        role_title: "Tutoring Chair",
        role_group: "committee_chairs",
        sort_order: 99,
      }),
      makeLeader({
        id: "3",
        full_name: "Maya Patel",
        role_title: "Corporate Relations Chair",
        role_group: "committee_chairs",
        sort_order: 50,
      }),
      makeLeader({
        id: "4",
        full_name: "Ben Kim",
        role_title: "dB Cafe Chair",
        role_group: "committee_chairs",
        sort_order: 10,
      }),
    ];

    const sorted = sortLeadershipGroup(entries, "committee_chairs");
    expect(sorted.map((e) => `${e.role_title}: ${e.full_name}`)).toEqual([
      "Corporate Relations Chair: Maya Patel",
      "dB Cafe Chair: Ben Kim",
      "Tutoring Chair: Alex Chen",
      "Tutoring Chair: Zoe Zhang",
    ]);
  });

  it("prioritizes Faculty Advisor before other Advisors when sort_order ties", () => {
    expect(isFacultyAdvisorTitle("Faculty Advisor")).toBe(true);
    expect(isFacultyAdvisorTitle("Alumni Advisor")).toBe(false);

    const entries: LeadershipEntry[] = [
      makeLeader({
        id: "1",
        full_name: "Chris Lee",
        role_title: "Alumni Advisor",
        role_group: "faculty_advisors",
        sort_order: 1,
      }),
      makeLeader({
        id: "2",
        full_name: "Prof. Jordan Smith",
        role_title: "Faculty Advisor",
        role_group: "faculty_advisors",
        sort_order: 1,
      }),
      makeLeader({
        id: "3",
        full_name: "Sam Rivera",
        role_title: "Chapter Advisor",
        role_group: "faculty_advisors",
        sort_order: 2,
      }),
    ];

    const sorted = sortLeadershipGroup(entries, "faculty_advisors");
    expect(sorted.map((e) => e.id)).toEqual(["2", "1", "3"]);
  });

  it("sorts executive board by sort_order with alphabetical tie-break", () => {
    const entries: LeadershipEntry[] = [
      makeLeader({
        id: "vp",
        full_name: "Taylor Brooks",
        role_title: "Vice President",
        role_group: "executive_board",
        sort_order: 2,
      }),
      makeLeader({
        id: "pres",
        full_name: "Jordan Kim",
        role_title: "President",
        role_group: "executive_board",
        sort_order: 1,
      }),
      makeLeader({
        id: "treas",
        full_name: "Avery Lin",
        role_title: "Treasurer",
        role_group: "executive_board",
        sort_order: 2,
      }),
    ];

    const sorted = sortLeadershipGroup(entries, "executive_board");
    expect(sorted.map((e) => e.id)).toEqual(["pres", "treas", "vp"]);
  });

  it("sorts sponsors within a tier by sort_order then company name", () => {
    const sponsors: SponsorEntry[] = [
      {
        id: "b",
        name: "Zeta Semiconductor",
        tier: "gold",
        logo_url: null,
        website_url: null,
        description: "",
        is_active: true,
        sort_order: 1,
      },
      {
        id: "a",
        name: "Alpha Robotics",
        tier: "gold",
        logo_url: null,
        website_url: null,
        description: "",
        is_active: true,
        sort_order: 1,
      },
      {
        id: "c",
        name: "Beta Photonics",
        tier: "platinum",
        logo_url: null,
        website_url: null,
        description: "",
        is_active: true,
        sort_order: 1,
      },
    ];

    expect(sortSponsorsInTier(sponsors, "gold").map((s) => s.id)).toEqual([
      "a",
      "b",
    ]);
  });

  it("extracts committee names and groups co-chairs with shared email hoisting", () => {
    expect(extractCommitteeName("Corporate Relations Co-Chair")).toBe(
      "Corporate Relations"
    );
    expect(extractCommitteeName("Service Chair")).toBe("Service");
    expect(extractCommitteeName("Webmaster")).toBe("Webmaster");

    const entries: LeadershipEntry[] = [
      makeLeader({
        id: "1",
        full_name: "Alice Smith",
        role_title: "Service Co-Chair",
        role_group: "committee_chairs",
        email: "hkn-service@umich.edu",
      }),
      makeLeader({
        id: "2",
        full_name: "Bob Jones",
        role_title: "Service Chair",
        role_group: "committee_chairs",
        email: "hkn-service@umich.edu",
      }),
      makeLeader({
        id: "3",
        full_name: "Carol Lin",
        role_title: "Corporate Relations Chair",
        role_group: "committee_chairs",
        email: "hkn-corp@umich.edu",
      }),
    ];

    const grouped = groupCommitteeChairs(entries);
    expect(grouped.map((g) => g.label)).toEqual([
      "Corporate Relations",
      "Service",
    ]);
    expect(grouped[0].sharedEmail).toBeNull();
    expect(grouped[1].sharedEmail).toBe("hkn-service@umich.edu");
    expect(grouped[1].members).toHaveLength(2);
  });

  it("splits Faculty and Chapter Advisors and hoists repeated advisor emails", () => {
    const entries: LeadershipEntry[] = [
      makeLeader({
        id: "f1",
        full_name: "Prof. Lee",
        role_title: "Faculty Advisor",
        role_group: "faculty_advisors",
        email: "proflee@umich.edu",
      }),
      makeLeader({
        id: "c1",
        full_name: "Alex",
        role_title: "Chapter Advisor",
        role_group: "faculty_advisors",
        email: "hkn-advisors@umich.edu",
      }),
      makeLeader({
        id: "c2",
        full_name: "Sam",
        role_title: "Chapter Advisor",
        role_group: "faculty_advisors",
        email: "HKN-Advisors@umich.edu",
      }),
    ];

    expect(findSharedGroupEmail(entries)).toBe("hkn-advisors@umich.edu");
    const groups = groupAdvisors(entries);
    expect(groups.map((g) => g.label)).toEqual([
      "Faculty Advisor",
      "Chapter Advisors",
    ]);
    expect(groups[0].sharedEmail).toBeNull();
    expect(groups[1].sharedEmail).toBe("hkn-advisors@umich.edu");
  });
});
