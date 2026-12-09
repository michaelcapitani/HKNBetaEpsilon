import { describe, expect, it } from "vitest";
import { buildProgressMatrixCsv, computeMemberProgress } from "./engine";
import {
  resolveMemberProgressTrack,
  type AdhocCreditRow,
  type ManualCheckRow,
  type ProgressEventEntry,
  type RequirementCategoryRow,
} from "./types";

const categories: RequirementCategoryRow[] = [
  {
    id: "cat-service",
    semester_id: "sem-1",
    track: "electee_undergrad",
    slug: "service",
    name: "Service Hours",
    description: "",
    unit: "hours",
    target_value: 5,
    sort_order: 1,
  },
  {
    id: "cat-dues",
    semester_id: "sem-1",
    track: "electee_undergrad",
    slug: "dues",
    name: "Initiation Dues",
    description: "",
    unit: "checklist",
    target_value: 1,
    sort_order: 2,
  },
];

const profile = {
  id: "p-1",
  full_name: "Alice, Jr.",
  email: "alice@umich.edu",
  uniqname: "alice",
  membership_status: "electee",
};

describe("dual-stage progress engine", () => {
  it("computes approved, projected, ad-hoc credits, and checklist completion", () => {
    const events: ProgressEventEntry[] = [
      {
        registration_id: "r-1",
        profile_id: "p-1",
        event_id: "e-1",
        event_title: "Tutoring",
        shift_label: "Shift 1",
        start_time: "2026-10-01T18:00:00Z",
        semester_id: "sem-1",
        requirement_category_id: "cat-service",
        rsvp_status: "registered",
        attendance_status: "approved",
        effective_credits: 2.5,
      },
      {
        registration_id: "r-2",
        profile_id: "p-1",
        event_id: "e-2",
        event_title: "Outreach",
        shift_label: "Main",
        start_time: "2026-10-10T18:00:00Z",
        semester_id: "sem-1",
        requirement_category_id: "cat-service",
        rsvp_status: "registered",
        attendance_status: "pending",
        effective_credits: 2.0,
      },
    ];

    const adhoc: AdhocCreditRow[] = [
      {
        id: "a-1",
        semester_id: "sem-1",
        requirement_category_id: "cat-service",
        profile_id: "p-1",
        credits: 1.0,
        reason: "Extra lab setup",
        created_at: "2026-10-02T12:00:00Z",
      },
    ];

    const checks: ManualCheckRow[] = [
      {
        id: "m-1",
        semester_id: "sem-1",
        requirement_category_id: "cat-dues",
        profile_id: "p-1",
        completed: true,
        notes: "Paid via Venmo",
        completed_at: "2026-10-03T12:00:00Z",
      },
    ];

    const res = computeMemberProgress(profile, categories, events, checks, adhoc);

    expect(res.categories[0].approved).toBe(3.5);
    expect(res.categories[0].projected).toBe(2.0);
    expect(res.categories[0].isComplete).toBe(false);
    expect(res.categories[0].isProjectedComplete).toBe(true);

    expect(res.categories[1].approved).toBe(1);
    expect(res.categories[1].isComplete).toBe(true);
    expect(res.categories[1].manualChecked).toBe(true);

    expect(res.allComplete).toBe(false);
    expect(res.allProjectedComplete).toBe(true);
    expect(res.completedCount).toBe(1);

    const csv = buildProgressMatrixCsv([res], categories);
    expect(csv).toContain('"Alice, Jr.",alice@umich.edu,electee,On Track,1/2,3.5,2,5,1,0,1');
  });

  it("resolves member tracks for undergrad electees, grad electees, and active members", () => {
    expect(
      resolveMemberProgressTrack({
        membership_status: "electee",
        electee_level: "undergrad",
      })
    ).toBe("electee_undergrad");
    expect(
      resolveMemberProgressTrack({
        membership_status: "electee",
        electee_level: "grad",
      })
    ).toBe("electee_grad");
    expect(
      resolveMemberProgressTrack({
        membership_status: "electee",
        electee_level: null,
      })
    ).toBe("electee_undergrad");
    expect(
      resolveMemberProgressTrack({
        membership_status: "active_member",
        electee_level: "grad",
      })
    ).toBe("active_member");
  });

  it("matches events across tracks when category slugs match", () => {
    const gradCategories: RequirementCategoryRow[] = [
      {
        id: "cat-grad-service",
        semester_id: "sem-1",
        track: "electee_grad",
        slug: "service",
        name: "Service Hours",
        description: "",
        unit: "hours",
        target_value: 3,
        sort_order: 1,
      },
    ];
    const events: ProgressEventEntry[] = [
      {
        registration_id: "r-9",
        profile_id: "p-1",
        event_id: "e-9",
        event_title: "K-12 STEM Demo",
        shift_label: "Main",
        start_time: "2026-10-15T18:00:00Z",
        semester_id: "sem-1",
        requirement_category_id: "cat-service",
        requirement_category_slug: "service",
        rsvp_status: "registered",
        attendance_status: "approved",
        effective_credits: 3,
      },
    ];

    const res = computeMemberProgress(profile, gradCategories, events, [], []);
    expect(res.categories[0].approved).toBe(3);
    expect(res.allComplete).toBe(true);
  });

  it("rolls up sub-requirements into parent categories and supports multi-slug events without double counting", () => {
    const hierarchicalCats: RequirementCategoryRow[] = [
      {
        id: "cat-service",
        semester_id: "sem-1",
        track: "electee_undergrad",
        slug: "service",
        name: "Service Hours",
        description: "",
        unit: "hours",
        target_value: 5,
        sort_order: 1,
      },
      {
        id: "cat-tutoring",
        semester_id: "sem-1",
        track: "electee_undergrad",
        slug: "tutoring",
        name: "Tutoring Shifts",
        description: "",
        unit: "hours",
        target_value: 2,
        sort_order: 2,
        parent_slug: "service",
        feature_hook: "tutoring",
      },
    ];
    const events: ProgressEventEntry[] = [
      {
        registration_id: "r-tut-1",
        profile_id: "p-1",
        event_id: "e-tut",
        event_title: "EECS Tutoring",
        shift_label: "Mon 2-4 PM",
        start_time: "2026-10-16T18:00:00Z",
        semester_id: "sem-1",
        requirement_category_id: null,
        requirement_category_slugs: ["tutoring", "service"],
        rsvp_status: "registered",
        attendance_status: "approved",
        effective_credits: 2,
      },
      {
        registration_id: "r-tut-wait",
        profile_id: "p-1",
        event_id: "e-tut-2",
        event_title: "EECS Tutoring",
        shift_label: "Wed 2-4 PM",
        start_time: "2026-10-18T18:00:00Z",
        semester_id: "sem-1",
        requirement_category_id: null,
        requirement_category_slugs: ["tutoring"],
        rsvp_status: "waitlisted",
        attendance_status: "pending",
        effective_credits: 2,
      },
    ];

    const res = computeMemberProgress(
      profile,
      hierarchicalCats,
      events,
      [],
      [],
      [],
      hierarchicalCats
    );
    // Credited once (2 hrs) to tutoring AND once (2 hrs) rolled up to service
    expect(res.categories[0].approved).toBe(2);
    expect(res.categories[1].approved).toBe(2);
    expect(res.categories[1].isComplete).toBe(true);
    // Waitlisted shift is tracked separately, not counted as confirmed projected
    expect(res.categories[1].projected).toBe(0);
    expect(res.categories[1].waitlistedEvents?.length).toBe(1);
  });
});
