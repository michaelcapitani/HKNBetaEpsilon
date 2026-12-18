import { describe, expect, it } from "vitest";
import {
  EECS_COURSE_CATALOG,
  formatTermString,
  getEecsCourseTier,
  isTutoringEligibleCourse,
  parseNonEecsCourses,
  parseTermString,
  sanitizeSpecialTopics,
  TERM_SEASONS,
} from "./options";

describe("profile EECS course catalog & helpers", () => {
  it("includes exact requested catalog including 183 and 482+2", () => {
    expect(EECS_COURSE_CATALOG).toContain("EECS 183");
    expect(EECS_COURSE_CATALOG).toContain("EECS 281");
    expect(EECS_COURSE_CATALOG).toContain("EECS 482+2");
    expect(EECS_COURSE_CATALOG).toContain("EECS 494");
    expect(EECS_COURSE_CATALOG).toContain("EECS 545");
    expect(EECS_COURSE_CATALOG).toContain("ROB 101");
    expect(EECS_COURSE_CATALOG).toContain("ROB 450");
    expect(EECS_COURSE_CATALOG).toContain("ROB 550");
  });

  it("classifies Core, Upper-Level, MDE, and 500+ tiers accurately", () => {
    expect(getEecsCourseTier("EECS 281")).toBe("core");
    expect(getEecsCourseTier("ROB 101")).toBe("core");
    expect(getEecsCourseTier("EECS 482")).toBe("upper");
    expect(getEecsCourseTier("ROB 422")).toBe("upper");
    expect(getEecsCourseTier("EECS 470")).toBe("mde");
    expect(getEecsCourseTier("EECS 427")).toBe("mde");
    expect(getEecsCourseTier("EECS 467")).toBe("mde");
    expect(getEecsCourseTier("EECS 494")).toBe("mde");
    expect(getEecsCourseTier("ROB 450")).toBe("mde");
    expect(getEecsCourseTier("EECS 598")).toBe("grad");
    expect(getEecsCourseTier("EECS 545")).toBe("grad");
    expect(getEecsCourseTier("ROB 550")).toBe("grad");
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

  it("parses and formats Fall/Winter/Summer term strings cleanly", () => {
    expect(TERM_SEASONS).toEqual(["Fall", "Winter", "Summer"]);
    expect(parseTermString("Fall 2026")).toEqual({ season: "Fall", year: "2026" });
    expect(parseTermString("winter 2027")).toEqual({ season: "Winter", year: "2027" });
    expect(parseTermString("Summer 2025")).toEqual({ season: "Summer", year: "2025" });
    expect(parseTermString("2028")).toEqual({ season: "", year: "2028" });
    expect(parseTermString(null)).toEqual({ season: "", year: "" });
    expect(formatTermString("Winter", "2027")).toBe("Winter 2027");
    expect(formatTermString("", "2027")).toBe("2027");
    expect(formatTermString("Fall", "")).toBe("");
  });
});
