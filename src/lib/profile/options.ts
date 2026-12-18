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

export type SpecialTopicCode =
  | "EECS 298"
  | "EECS 398"
  | "EECS 498"
  | "EECS 598"
  | "ROB 498"
  | "ROB 599";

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
 * Actively offered UMich EECS courses (offered within the last 4 years, 2022–2026).
 */
export const EECS_COURSE_NUMBERS: readonly string[] = [
  "110",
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
  "285",
  "300",
  "301",
  "311",
  "312",
  "320",
  "330",
  "334",
  "351",
  "367",
  "370",
  "373",
  "376",
  "388",
  "390",
  "402",
  "403",
  "409",
  "410",
  "411",
  "413",
  "414",
  "417",
  "418",
  "419",
  "421",
  "423",
  "425",
  "427",
  "428",
  "429",
  "430",
  "434",
  "438",
  "440",
  "441",
  "442",
  "445",
  "448",
  "452",
  "453",
  "455",
  "458",
  "460",
  "461",
  "463",
  "464",
  "465",
  "467",
  "470",
  "471",
  "472",
  "473",
  "475",
  "476",
  "477",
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
  "490",
  "491",
  "492",
  "493",
  "494",
  "495",
  "496",
  "497",
  "501",
  "502",
  "504",
  "505",
  "509",
  "511",
  "514",
  "515",
  "517",
  "520",
  "521",
  "522",
  "523",
  "525",
  "527",
  "530",
  "534",
  "538",
  "540",
  "542",
  "545",
  "547",
  "551",
  "553",
  "555",
  "556",
  "559",
  "560",
  "561",
  "562",
  "564",
  "565",
  "567",
  "568",
  "570",
  "571",
  "573",
  "574",
  "575",
  "576",
  "578",
  "579",
  "582",
  "583",
  "584",
  "585",
  "586",
  "587",
  "588",
  "589",
  "590",
  "591",
  "592",
  "595",
];

/**
 * Actively offered UMich Robotics (ROB) courses (offered within the last 4 years, 2022–2026).
 */
export const ROB_COURSE_NUMBERS: readonly string[] = [
  "101",
  "102",
  "103",
  "204",
  "310",
  "311",
  "320",
  "330",
  "340",
  "380",
  "422",
  "450",
  "501",
  "502",
  "510",
  "511",
  "530",
  "550",
];

export const ROB_COURSE_CATALOG: readonly string[] = ROB_COURSE_NUMBERS.map(
  (num) => `ROB ${num}`
);

export const EECS_COURSE_CATALOG: readonly string[] = [
  ...EECS_COURSE_NUMBERS.map((num) => `EECS ${num}`),
  ...ROB_COURSE_CATALOG,
];

export const EECS_SPECIAL_TOPIC_CODES: readonly SpecialTopicCode[] = [
  "EECS 298",
  "EECS 398",
  "EECS 498",
  "EECS 598",
  "ROB 498",
  "ROB 599",
];

/**
 * Courses designated as Major Design Experience (MDE) across UMich EE, CE, CS, or Robotics.
 */
export const EECS_MDE_NUMBERS: ReadonlySet<string> = new Set([
  "411",
  "413",
  "423",
  "425",
  "427",
  "430",
  "438",
  "452",
  "461",
  "467",
  "470",
  "473",
  "480",
  "494",
  "495",
  "497",
]);

export const ROB_MDE_NUMBERS: ReadonlySet<string> = new Set(["450"]);

export type EecsCourseTier = "core" | "upper" | "mde" | "grad";

export function extractEecsNumber(code: string): string {
  return code.trim().toUpperCase().replace(/^(?:EECS|ROB)\s+/i, "");
}

export function getEecsCourseTier(code: string): EecsCourseTier {
  const upper = code.trim().toUpperCase();
  const numStr = extractEecsNumber(upper);
  const numeric = Number.parseInt(numStr, 10);
  if (!Number.isNaN(numeric) && numeric >= 500) {
    return "grad";
  }
  if (upper.startsWith("ROB ")) {
    if (ROB_MDE_NUMBERS.has(numStr)) return "mde";
  } else if (EECS_MDE_NUMBERS.has(numStr)) {
    return "mde";
  }
  if (!Number.isNaN(numeric) && numeric >= 400) {
    return "upper";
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
