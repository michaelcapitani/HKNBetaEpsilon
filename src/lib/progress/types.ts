export type RequirementTrack =
  | "electee_undergrad"
  | "electee_grad"
  | "active_member";
export type RequirementUnit = "hours" | "events" | "points" | "checklist";

export const REQUIREMENT_TRACK_OPTIONS: ReadonlyArray<{
  value: RequirementTrack;
  label: string;
  shortLabel: string;
}> = [
  {
    value: "electee_undergrad",
    label: "Undergrad Electee Track",
    shortLabel: "Undergrad Electee",
  },
  {
    value: "electee_grad",
    label: "Grad Electee Track",
    shortLabel: "Grad Electee",
  },
  {
    value: "active_member",
    label: "Active Member Track",
    shortLabel: "Active Member",
  },
];

export function isRequirementTrack(value: string | undefined): value is RequirementTrack {
  return (
    value === "electee_undergrad" ||
    value === "electee_grad" ||
    value === "active_member"
  );
}

export function formatRequirementTrack(track: RequirementTrack): string {
  return (
    REQUIREMENT_TRACK_OPTIONS.find((opt) => opt.value === track)?.shortLabel ??
    track
  );
}

export function resolveMemberProgressTrack(profile: {
  membership_status: string;
  electee_level?: string | null;
}): RequirementTrack {
  if (profile.membership_status === "electee") {
    return profile.electee_level === "grad"
      ? "electee_grad"
      : "electee_undergrad";
  }
  return "active_member";
}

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
  requires_pdf_upload?: boolean;
}

export interface RequirementSubmissionRow {
  id: string;
  semester_id: string;
  requirement_category_id: string;
  profile_id: string;
  storage_path: string;
  file_name: string;
  file_size_bytes: number;
  submitted_at: string;
  updated_at: string;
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
  requirement_category_slug?: string | null;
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
  submission?: RequirementSubmissionRow | null;
}

export interface MemberProgressRow {
  profile: {
    id: string;
    full_name: string;
    email: string;
    uniqname: string | null;
    membership_status: string;
    electee_level?: string | null;
  };
  categories: CategoryProgressSummary[];
  completedCount: number;
  totalCategories: number;
  allComplete: boolean;
  allProjectedComplete: boolean;
}
