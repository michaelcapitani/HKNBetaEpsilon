import type { MembershipStatus } from "@/lib/auth/policy";

export type SeekingType =
  | "internship"
  | "full_time"
  | "coop"
  | "research"
  | "not_seeking";

export const SEEKING_LABELS: Record<SeekingType, string> = {
  internship: "Summer Internship",
  full_time: "Full-Time Role",
  coop: "Co-op",
  research: "Research / Grad School",
  not_seeking: "Not Actively Seeking",
};

export interface MemberResumeRow {
  profile_id: string;
  storage_path: string;
  file_name: string;
  file_size_bytes: number;
  opted_in: boolean;
  seeking_type: SeekingType;
  focus_areas: string[];
  gpa_display: string | null;
  updated_at: string;
}

export interface RecruiterShareLinkRow {
  id: string;
  token: string;
  company_name: string;
  label: string | null;
  created_by: string | null;
  expires_at: string;
  revoked_at: string | null;
  filter_majors: string[];
  filter_seeking: string[];
  created_at: string;
}

export interface RecruiterResumeEntry {
  profile_id: string;
  full_name: string;
  email: string;
  major: string | null;
  grad_term: string | null;
  membership_status: MembershipStatus;
  linkedin_url: string | null;
  github_url: string | null;
  seeking_type: SeekingType;
  focus_areas: string[];
  gpa_display: string | null;
  storage_path: string;
  file_name: string;
  updated_at: string;
}

export type PublicRecruiterResumeEntry = Omit<RecruiterResumeEntry, "storage_path">;
