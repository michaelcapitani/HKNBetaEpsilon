import type { MembershipStatus } from "@/lib/auth/policy";

export interface DirectoryMember {
  id: string;
  full_name: string;
  avatar_url: string | null;
  membership_status: MembershipStatus;
  academic_stage?: string | null;
  is_officer: boolean;
  officer_title: string | null;
  officer_description: string | null;
  is_advisor: boolean;
  major: string | null;
  grad_term: string | null;
  initiation_term: string | null;
  bio: string | null;
  interests: string[];
  eecs_courses_taken?: string[];
  eecs_special_topics?: Array<{ code: string; topic: string }>;
  non_eecs_courses?: string[];
  tutoring_courses?: string[];
  awards?: Array<{ id: string; title: string; term: string; description: string }>;
  officer_history?: Array<{ id: string; role_title: string; term: string; notes: string }>;
  open_to_contact: boolean;
  contact_visibility?: string | null;
  contact_topics?: string[];
  contact_methods?: string[];
  email: string | null;
  uniqname: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  website_url: string | null;
  is_self: boolean;
}

export interface ElecteeRequestRow {
  id: string;
  profile_id: string;
  email: string;
  full_name: string;
  major: string | null;
  grad_term: string | null;
  note: string | null;
  status: "pending" | "approved" | "rejected";
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface AllowedEmailRow {
  email: string;
  default_status: MembershipStatus;
  grant_admin: boolean;
  grant_advisor: boolean;
  notes: string | null;
  created_at: string;
}

export interface CsvImportRow {
  email: string;
  uniqname: string | null;
  full_name: string;
  membership_status: MembershipStatus;
  major: string | null;
  grad_term: string | null;
  initiation_term: string | null;
  open_to_contact: false;
}

export interface CsvParseError {
  line: number;
  message: string;
}

export interface CsvParseResult {
  rows: CsvImportRow[];
  errors: CsvParseError[];
}
