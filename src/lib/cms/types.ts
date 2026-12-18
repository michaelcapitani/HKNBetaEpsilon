export type ContentSectionGroup = "home" | "services" | "requirements" | "companies";

export interface SiteContentEntry {
  slug: string;
  title: string;
  section_group: ContentSectionGroup;
  eyebrow: string;
  body_md: string;
  updated_at?: string;
}

export interface SemesterEntry {
  id: string;
  slug: string;
  name: string;
  starts_on: string;
  ends_on: string;
  is_active: boolean;
}

export type RequirementTrack =
  | "electee_undergrad"
  | "electee_grad"
  | "active_member";
export type RequirementUnit = "hours" | "events" | "points" | "checklist";

export interface RequirementCategory {
  id: string;
  semester_id: string;
  track: RequirementTrack;
  slug: string;
  name: string;
  description: string;
  unit: RequirementUnit;
  target_value: number;
  sort_order: number;
}

export type LeadershipGroup =
  | "executive_board"
  | "committee_chairs"
  | "faculty_advisors";

export interface LeadershipEntry {
  id: string;
  full_name: string;
  role_title: string;
  role_group: LeadershipGroup;
  role_description: string;
  email: string | null;
  photo_url: string | null;
  profile_avatar_url?: string | null;
  profile_major?: string | null;
  profile_grad_term?: string | null;
  profile_matched?: boolean;
  semester_id: string | null;
  sort_order: number;
  is_active: boolean;
}

export type SponsorTier = "platinum" | "gold" | "silver" | "bronze";

export interface SponsorEntry {
  id: string;
  name: string;
  tier: SponsorTier;
  logo_url: string | null;
  website_url: string | null;
  description: string;
  is_active: boolean;
  sort_order: number;
}

export interface ImpactMetric {
  id: string;
  label: string;
  value: string;
  detail: string;
  sort_order: number;
  is_active: boolean;
}

export type AwardCategory = "outstanding_chapter" | "key_chapter" | "other";

export interface ChapterAward {
  id: string;
  title: string;
  award_year: string;
  category: AwardCategory;
  description: string;
  sort_order: number;
  is_active: boolean;
}
