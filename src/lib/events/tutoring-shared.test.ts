import { describe, expect, it } from "vitest";
import { groupTutoringShiftsByWindow } from "./tutoring-shared";

describe("groupTutoringShiftsByWindow", () => {
  it("groups shifts by America/Detroit calendar day even across UTC midnight", () => {
    // 2026-04-08T03:00:00Z is 2026-04-07 11:00 PM EDT in Ann Arbor
    const referenceDate = new Date("2026-04-08T03:00:00Z");

    const shifts = [
      // 2026-04-07 11:30 PM EDT -> still Today in Ann Arbor (even though 03:30Z is Apr 8 UTC)
      { id: "late-today", shift: { start_time: "2026-04-08T03:30:00Z" } },
      // 2026-04-08 2:00 PM EDT -> Tomorrow (This Week) in Ann Arbor
      { id: "tomorrow", shift: { start_time: "2026-04-08T18:00:00Z" } },
      // 2026-04-13 3:00 PM EDT -> +6 days (This Week)
      { id: "day-6", shift: { start_time: "2026-04-13T19:00:00Z" } },
      // 2026-04-14 3:00 PM EDT -> +7 days (Later Upcoming)
      { id: "day-7", shift: { start_time: "2026-04-14T19:00:00Z" } },
    ];

    const groups = groupTutoringShiftsByWindow(shifts, referenceDate);

    expect(groups.map((g) => g.key)).toEqual(["today", "week", "later"]);
    expect(groups[0].items.map((x) => x.id)).toEqual(["late-today"]);
    expect(groups[1].items.map((x) => x.id)).toEqual(["tomorrow", "day-6"]);
    expect(groups[2].items.map((x) => x.id)).toEqual(["day-7"]);
  });

  it("handles empty inputs and invalid timestamps safely", () => {
    const ref = new Date("2026-04-08T16:00:00Z");
    expect(groupTutoringShiftsByWindow([], ref)).toEqual([]);

    const groups = groupTutoringShiftsByWindow(
      [{ id: "bad", shift: { start_time: "not-a-date" } }],
      ref
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("later");
    expect(groups[0].items[0].id).toBe("bad");
  });
});
