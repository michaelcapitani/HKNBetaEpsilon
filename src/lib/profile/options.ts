export type AcademicStage = "undergraduate" | "masters" | "phd" | "alumni";

export type ContactVisibility =
  | "private"
  | "officers_only"
  | "hkn_members"
  | "all_umich";

export type ContactTopicKey =
  | "course_advice"
  | "tutoring_study_groups"
  | "research"
  | "internships_recruiting"
  | "general_networking";

export type ContactMethodKey = "email" | "linkedin" | "github" | "website";

export type SpecialTopicCode = "EECS 298" | "EECS 398" | "EECS 498" | "EECS 598";

export interface SpecialTopicEntry {
  code: SpecialTopicCode;
  topic: string;
}

export const FIELD_OF_STUDY_OPTIONS = [
  "Computer Engineering",
  "Electrical Engineering",
  "Computer Science",
  "Data Science",
  "Robotics",
  "Electrical and Computer Engineering",
  "Computer Science and Engineering",
] as const;

export const ACADEMIC_STAGE_OPTIONS: ReadonlyArray<{
  value: AcademicStage;
  label: string;
  description: string;
}> = [
  {
    value: "undergraduate",
    label: "Undergraduate",
    description: "Bachelor's degree student (BSE / BS / BA)",
  },
  {
    value: "masters",
    label: "Master's",
    description: "MS / MSE / MEng graduate student",
  },
  {
    value: "phd",
    label: "PhD",
    description: "Doctoral student / candidate",
  },
  {
    value: "alumni",
    label: "Alumni",
    description: "Graduated IEEE-HKN Beta Epsilon member",
  },
];

export function formatAcademicStage(stage?: string | null): string {
  const found = ACADEMIC_STAGE_OPTIONS.find((opt) => opt.value === stage);
  return found ? found.label : "Undergraduate";
}

export function resolveAcademicStage(
  stage?: string | null,
  membershipStatus?: string | null,
  electeeLevel?: string | null
): AcademicStage {
  if (
    stage === "undergraduate" ||
    stage === "masters" ||
    stage === "phd" ||
    stage === "alumni"
  ) {
    return stage;
  }
  if (membershipStatus === "alumni") return "alumni";
  if (electeeLevel === "grad") return "masters";
  return "undergraduate";
}

/**
 * Exact UMich EECS course catalog requested for member profiles.
 */
export const EECS_COURSE_NUMBERS: readonly string[] = [
  "183",
  "200",
  "201",
  "203",
  "215",
  "216",
  "230",
  "245",
  "270",
  "280",
  "281",
  "300",
  "301",
  "311",
  "312",
  "320",
  "330",
  "334",
  "351",
  "370",
  "373",
  "376",
  "388",
  "411",
  "413",
  "414",
  "418",
  "419",
  "421",
  "423",
  "425",
  "427",
  "428",
  "442",
  "445",
  "452",
  "460",
  "461",
  "470",
  "471",
  "472",
  "473",
  "478",
  "480",
  "481",
  "482",
  "482+2",
  "483",
  "484",
  "485",
  "486",
  "487",
  "489",
  "491",
  "493",
  "494",
];

export const EECS_COURSE_CATALOG: readonly string[] = EECS_COURSE_NUMBERS.map(
  (num) => `EECS ${num}`
);

export const EECS_SPECIAL_TOPIC_CODES: readonly SpecialTopicCode[] = [
  "EECS 298",
  "EECS 398",
  "EECS 498",
  "EECS 598",
];

/**
 * Courses designated as Major Design Experience (MDE) across UMich EE, CE, or CS.
 */
export const EECS_MDE_NUMBERS: ReadonlySet<string> = new Set([
  "411",
  "413",
  "423",
  "425",
  "427",
  "452",
  "461",
  "470",
  "473",
  "480",
  "494",
]);

export type EecsCourseTier = "core" | "mde" | "grad";

export function extractEecsNumber(code: string): string {
  return code.trim().toUpperCase().replace(/^EECS\s+/i, "");
}

export function getEecsCourseTier(code: string): EecsCourseTier {
  const numStr = extractEecsNumber(code);
  const numeric = Number.parseInt(numStr, 10);
  if (!Number.isNaN(numeric) && numeric >= 500) {
    return "grad";
  }
  if (EECS_MDE_NUMBERS.has(numStr)) {
    return "mde";
  }
  return "core";
}

/**
 * Returns true if an EECS course should be surfaced on the public /tutoring
 * schedule: EECS 183 + all 200-level and 300-level EECS courses.
 */
export function isTutoringEligibleCourse(code: string): boolean {
  const upper = code.trim().toUpperCase();
  if (!upper.startsWith("EECS ")) return false;
  const num = Number.parseInt(extractEecsNumber(upper), 10);
  if (Number.isNaN(num)) return false;
  return num === 183 || (num >= 200 && num < 400);
}

export function parseNonEecsCourses(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,;\n]+/)) {
    const cleaned = part.trim().replace(/\s+/g, " ");
    if (!cleaned) continue;
    const key = cleaned.toUpperCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
    if (result.length >= 40) break;
  }
  return result;
}

export function sanitizeSpecialTopics(input: unknown): SpecialTopicEntry[] {
  if (!Array.isArray(input)) return [];
  const validCodes = new Set<string>(EECS_SPECIAL_TOPIC_CODES);
  const seen = new Set<string>();
  const result: SpecialTopicEntry[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const rawCode = String((item as { code?: unknown }).code ?? "")
      .trim()
      .toUpperCase();
    const topic = String((item as { topic?: unknown }).topic ?? "")
      .trim()
      .slice(0, 100);
    if (!validCodes.has(rawCode) || !topic) continue;
    const key = `${rawCode}::${topic.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ code: rawCode as SpecialTopicCode, topic });
    if (result.length >= 20) break;
  }
  return result;
}

export const CONTACT_VISIBILITY_OPTIONS: ReadonlyArray<{
  value: ContactVisibility;
  label: string;
  description: string;
}> = [
  {
    value: "private",
    label: "Private (Do Not Contact)",
    description:
      "Contact details remain hidden from other members (only chapter officers managing rosters can see your email).",
  },
  {
    value: "officers_only",
    label: "Chapter Officers Only",
    description:
      "Only current IEEE-HKN officers and advisors can view your selected contact methods.",
  },
  {
    value: "hkn_members",
    label: "IEEE-HKN Members",
    description:
      "Visible to signed-in IEEE-HKN electees, active members, officers, and alumni in the Member Directory.",
  },
  {
    value: "all_umich",
    label: "All Signed-In @umich.edu Students",
    description:
      "Visible to any signed-in University of Michigan student looking up the chapter directory.",
  },
];

export const CONTACT_TOPIC_OPTIONS: ReadonlyArray<{
  value: ContactTopicKey;
  label: string;
}> = [
  { value: "course_advice", label: "Course Advice & Scheduling" },
  { value: "tutoring_study_groups", label: "Tutoring & Study Groups" },
  { value: "research", label: "Research & Grad School" },
  { value: "internships_recruiting", label: "Internships & Recruiting" },
  { value: "general_networking", label: "General Networking & Coffee Chats" },
];

export const CONTACT_METHOD_OPTIONS: ReadonlyArray<{
  value: ContactMethodKey;
  label: string;
}> = [
  { value: "email", label: "Michigan Email (@umich.edu)" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "github", label: "GitHub" },
  { value: "website", label: "Personal Website" },
];

export function formatContactTopic(key: string): string {
  const found = CONTACT_TOPIC_OPTIONS.find((opt) => opt.value === key);
  return found ? found.label : key;
}

export function formatContactVisibility(vis?: string | null): string {
  const found = CONTACT_VISIBILITY_OPTIONS.find((opt) => opt.value === vis);
  return found ? found.label : "Private";
}

export const TERM_SEASONS = ["Fall", "Winter", "Summer"] as const;
export type TermSeason = (typeof TERM_SEASONS)[number];

export const TERM_YEAR_OPTIONS: readonly string[] = Array.from(
  { length: 2036 - 1960 + 1 },
  (_, idx) => String(2036 - idx)
);

export function parseTermString(term?: string | null): {
  season: string;
  year: string;
} {
  const raw = (term ?? "").trim();
  if (!raw) return { season: "", year: "" };

  const seasonMatch = raw.match(/\b(fall|winter|summer)\b/i);
  const yearMatch = raw.match(/\b(19\d{2}|20\d{2})\b/);

  const rawSeason = seasonMatch?.[1]?.toLowerCase() ?? "";
  const season =
    rawSeason === "fall"
      ? "Fall"
      : rawSeason === "winter"
        ? "Winter"
        : rawSeason === "summer"
          ? "Summer"
          : "";
  const year = yearMatch?.[1] ?? "";

  return { season, year };
}

export function formatTermString(season: string, year: string): string {
  const cleanSeason = season.trim();
  const cleanYear = year.trim();
  if (cleanSeason && cleanYear) return `${cleanSeason} ${cleanYear}`;
  if (cleanYear) return cleanYear;
  return "";
}
