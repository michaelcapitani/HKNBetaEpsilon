import { describe, expect, it } from "vitest";
import {
  EECS_COURSE_CATALOG,
  getEecsCourseTier,
  isTutoringEligibleCourse,
  parseNonEecsCourses,
  sanitizeSpecialTopics,
} from "./options";

describe("profile EECS course catalog & helpers", () => {
  it("includes exact requested catalog including 183 and 482+2", () => {
    expect(EECS_COURSE_CATALOG).toContain("EECS 183");
    expect(EECS_COURSE_CATALOG).toContain("EECS 281");
    expect(EECS_COURSE_CATALOG).toContain("EECS 482+2");
    expect(EECS_COURSE_CATALOG).toContain("EECS 494");
    expect(EECS_COURSE_CATALOG.length).toBe(56);
  });

  it("classifies Core/Upper, MDE, and 500+ tiers accurately", () => {
    expect(getEecsCourseTier("EECS 281")).toBe("core");
    expect(getEecsCourseTier("EECS 482")).toBe("core");
    expect(getEecsCourseTier("EECS 470")).toBe("mde");
    expect(getEecsCourseTier("EECS 427")).toBe("mde");
    expect(getEecsCourseTier("EECS 494")).toBe("mde");
    expect(getEecsCourseTier("EECS 598")).toBe("grad");
    expect(getEecsCourseTier("EECS 545")).toBe("grad");
  });

  it("filters tutoring-eligible courses to EECS 183, 200-level, and 300-level only", () => {
    expect(isTutoringEligibleCourse("EECS 183")).toBe(true);
    expect(isTutoringEligibleCourse("EECS 203")).toBe(true);
    expect(isTutoringEligibleCourse("EECS 376")).toBe(true);
    expect(isTutoringEligibleCourse("EECS 470")).toBe(false);
    expect(isTutoringEligibleCourse("EECS 482+2")).toBe(false);
    expect(isTutoringEligibleCourse("EECS 598")).toBe(false);
    expect(isTutoringEligibleCourse("MATH 214")).toBe(false);
  });

  it("sanitizes special topics and parses non-EECS courses cleanly", () => {
    const topics = sanitizeSpecialTopics([
      { code: "EECS 498", topic: "Applied GPU Programming" },
      { code: "EECS 498", topic: "applied gpu programming" },
      { code: "EECS 999", topic: "Invalid" },
      { code: "EECS 598", topic: "  " },
    ]);
    expect(topics).toEqual([
      { code: "EECS 498", topic: "Applied GPU Programming" },
    ]);

    expect(parseNonEecsCourses("MATH 214, rob 101, MATH 214; STATS 412")).toEqual([
      "MATH 214",
      "rob 101",
      "STATS 412",
    ]);
  });
});
