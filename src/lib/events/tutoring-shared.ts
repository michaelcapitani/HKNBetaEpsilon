export const DEFAULT_TUTORING_LOCATION = "EECS Atrium";

export const COMMON_TUTORING_COURSES: readonly string[] = [
  "EECS 183",
  "EECS 200",
  "EECS 201",
  "EECS 203",
  "EECS 215",
  "EECS 216",
  "EECS 230",
  "EECS 245",
  "EECS 270",
  "EECS 280",
  "EECS 281",
  "EECS 300",
  "EECS 301",
  "EECS 311",
  "EECS 312",
  "EECS 320",
  "EECS 351",
  "EECS 370",
  "EECS 373",
  "EECS 376",
  "EECS 388",
];

export function parseTutoringCourses(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,;\n]+/)) {
    const cleaned = part.trim().replace(/\s+/g, " ").toUpperCase();
    if (!cleaned) continue;
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
    }
    if (result.length >= 25) break;
  }
  return result;
}

export interface PublicSpecialTopic {
  code: string;
  topic: string;
}

/** Safe public projection of an HKN advisor/tutor. Never includes email/uniqname. */
export interface PublicTutorInfo {
  profile_id: string;
  full_name: string;
  avatar_url: string | null;
  academic_stage: string | null;
  major: string | null;
  grad_term: string | null;
  bio: string | null;
  interests: string[];
  contact_topics: string[];
  eecs_courses_taken: string[];
  eecs_special_topics: PublicSpecialTopic[];
  non_eecs_courses: string[];
  linkedin_url: string | null;
  github_url: string | null;
  website_url: string | null;
  /** @deprecated alias of eecs_courses_taken (all levels). */
  tutoring_courses: string[];
}

const MAJOR_ABBREVIATIONS: Record<string, string> = {
  "computer engineering": "CE",
  "electrical engineering": "EE",
  "computer science": "CS",
  "electrical and computer engineering": "ECE",
  "computer science and engineering": "CSE",
  "data science": "DS",
};

function degreeLabel(stage: string | null | undefined): string | null {
  switch ((stage ?? "").toLowerCase()) {
    case "undergraduate":
    case "undergrad":
      return "Bachelor's";
    case "masters":
    case "master's":
      return "Master's";
    case "phd":
      return "PhD";
    case "alumni":
      return "Alumni";
    default:
      return null;
  }
}

/**
 * e.g. ("undergraduate","Computer Engineering") -> "Bachelor's in Computer Engineering";
 * with { abbreviate: true } -> "Bachelor's in CE".
 */
export function formatDegreeAndMajor(
  stage: string | null | undefined,
  major: string | null | undefined,
  options: { abbreviate?: boolean } = {}
): string {
  const degree = degreeLabel(stage);
  const m = (major ?? "").trim();
  const shownMajor =
    m && options.abbreviate
      ? (MAJOR_ABBREVIATIONS[m.toLowerCase()] ?? m)
      : m;
  if (degree && shownMajor) {
    return degree === "Alumni" ? `Alumni, ${shownMajor}` : `${degree} in ${shownMajor}`;
  }
  return degree ?? shownMajor;
}

const TERM_END_MONTH: Record<string, number> = {
  winter: 3, // April (0-indexed)
  spring: 5,
  summer: 7,
  fall: 11,
};

function parseGradTermEnd(gradTerm: string): Date | null {
  const m = /(winter|spring|summer|fall)\s*(\d{4})/i.exec(gradTerm);
  if (!m) return null;
  return new Date(Number(m[2]), TERM_END_MONTH[m[1].toLowerCase()] + 1, 0);
}

/**
 * Class standing from academic stage + expected graduation term (e.g. "Winter 2027").
 * Undergrads: Senior (<=12 months left), Junior (<=24), Sophomore (<=36), else Freshman.
 * Returns "Undergraduate" when an undergrad has no parsable grad term.
 */
export function deriveClassStanding(
  stage: string | null | undefined,
  gradTerm: string | null | undefined,
  now: Date = new Date()
): string {
  switch ((stage ?? "").toLowerCase()) {
    case "masters":
    case "master's":
      return "Master's";
    case "phd":
      return "PhD";
    case "alumni":
      return "Alumni";
  }
  const end = gradTerm ? parseGradTermEnd(gradTerm) : null;
  if (!end) return "Undergraduate";
  const monthsLeft =
    (end.getFullYear() - now.getFullYear()) * 12 + (end.getMonth() - now.getMonth());
  if (monthsLeft <= 12) return "Senior";
  if (monthsLeft <= 24) return "Junior";
  if (monthsLeft <= 36) return "Sophomore";
  return "Freshman";
}

export interface PublicTutoringShift {
  shift_id: string;
  event_id: string;
  event_title: string;
  shift_label: string;
  location: string;
  description: string;
  start_time: string;
  end_time: string;
  capacity: number | null;
  tutors: PublicTutorInfo[];
  covered_courses: string[];
}

const DETROIT_DATE_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Detroit",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toDetroitDayNumber(date: Date): number {
  const parts = DETROIT_DATE_FMT.formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value ?? "1970");
  const month = Number(parts.find((p) => p.type === "month")?.value ?? "1");
  const day = Number(parts.find((p) => p.type === "day")?.value ?? "1");
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

/**
 * Groups tutoring shifts into "Happening Today", "This Week", and "Later Upcoming"
 * using America/Detroit calendar day boundaries so SSR (UTC) and Ann Arbor browsers
 * produce identical buckets with zero hydration mismatch.
 */
export function groupTutoringShiftsByWindow<
  T extends { shift: { start_time: string } },
>(items: T[], referenceDate: Date) {
  const todayDay = toDetroitDayNumber(referenceDate);
  const today: T[] = [];
  const week: T[] = [];
  const later: T[] = [];

  for (const item of items) {
    const shiftDate = new Date(item.shift.start_time);
    if (Number.isNaN(shiftDate.getTime())) {
      later.push(item);
      continue;
    }
    const diffDays = toDetroitDayNumber(shiftDate) - todayDay;
    if (diffDays === 0) today.push(item);
    else if (diffDays > 0 && diffDays < 7) week.push(item);
    else later.push(item);
  }

  return [
    { key: "today" as const, label: "Happening Today", items: today },
    { key: "week" as const, label: "This Week", items: week },
    { key: "later" as const, label: "Later Upcoming", items: later },
  ].filter((g) => g.items.length > 0);
}
