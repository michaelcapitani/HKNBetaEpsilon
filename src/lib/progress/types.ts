export type RequirementTrack = "electee" | "active_member";
export type RequirementUnit = "hours" | "events" | "points" | "checklist";

export interface SemesterRow {
  id: string;
  slug: string;
  name: string;
  starts_on: string;
  ends_on: string;
  is_active: boolean;
}

export interface RequirementCategoryRow {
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

export interface ManualCheckRow {
  id: string;
  semester_id: string;
  requirement_category_id: string;
  profile_id: string;
  completed: boolean;
  notes: string | null;
  completed_at: string;
}

export interface AdhocCreditRow {
  id: string;
  semester_id: string;
  requirement_category_id: string;
  profile_id: string;
  credits: number;
  reason: string;
  created_at: string;
}

export interface ProgressEventEntry {
  registration_id: string;
  profile_id: string;
  event_id: string;
  event_title: string;
  shift_label: string;
  start_time: string;
  semester_id: string | null;
  requirement_category_id: string | null;
  rsvp_status: "registered" | "waitlisted" | "cancelled";
  attendance_status: "pending" | "approved" | "rejected" | "no_show";
  effective_credits: number;
}

export interface CategoryProgressSummary {
  category: RequirementCategoryRow;
  approved: number;
  projected: number;
  target: number;
  isComplete: boolean;
  isProjectedComplete: boolean;
  manualChecked: boolean;
  approvedEvents: ProgressEventEntry[];
  projectedEvents: ProgressEventEntry[];
  adhocEntries: AdhocCreditRow[];
}

export interface MemberProgressRow {
  profile: {
    id: string;
    full_name: string;
    email: string;
    uniqname: string | null;
    membership_status: string;
  };
  categories: CategoryProgressSummary[];
  completedCount: number;
  totalCategories: number;
  allComplete: boolean;
  allProjectedComplete: boolean;
}
