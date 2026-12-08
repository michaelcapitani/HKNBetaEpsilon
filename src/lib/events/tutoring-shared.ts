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

export interface PublicTutorInfo {
  full_name: string;
  avatar_url: string | null;
  tutoring_courses: string[];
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
