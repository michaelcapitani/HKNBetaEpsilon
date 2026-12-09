export type BaseRequirementTrack =
  | "electee_undergrad"
  | "electee_grad"
  | "active_member";

export type RequirementTrack = BaseRequirementTrack | `award:${string}`;
export type RequirementUnit = "hours" | "events" | "points" | "checklist";

export const REQUIREMENT_TRACK_OPTIONS: ReadonlyArray<{
  value: BaseRequirementTrack;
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

export function isBaseRequirementTrack(
  value: string | undefined
): value is BaseRequirementTrack {
  return (
    value === "electee_undergrad" ||
    value === "electee_grad" ||
    value === "active_member"
  );
}

export function isAwardTrack(
  value: string | undefined
): value is `award:${string}` {
  return typeof value === "string" && value.startsWith("award:") && value.length > 6;
}

export function isRequirementTrack(
  value: string | undefined
): value is RequirementTrack {
  return isBaseRequirementTrack(value) || isAwardTrack(value);
}

export function awardTrackKey(slug: string): `award:${string}` {
  return `award:${slug}`;
}

export function formatRequirementTrack(
  track: RequirementTrack,
  awardTracks?: readonly AwardTrackRow[]
): string {
  const base = REQUIREMENT_TRACK_OPTIONS.find((opt) => opt.value === track);
  if (base) return base.shortLabel;
  if (isAwardTrack(track) && awardTracks) {
    const slug = track.slice("award:".length);
    const found = awardTracks.find((a) => a.slug === slug);
    if (found) return found.name;
  }
  return track.replace(/^award:/, "");
}

export function resolveMemberProgressTrack(profile: {
  membership_status: string;
  electee_level?: string | null;
}): BaseRequirementTrack {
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

export interface AwardTrackRow {
  id: string;
  semester_id: string;
  slug: string;
  name: string;
  description: string;
  applies_to_tracks: BaseRequirementTrack[];
  requires_base_completion: boolean;
  sort_order: number;
}

export type RequirementFeatureHook = "tutoring" | "db_cafe";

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
  parent_slug?: string | null;
  feature_hook?: RequirementFeatureHook | null;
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
  requirement_category_slugs?: string[];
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
  waitlistedEvents?: ProgressEventEntry[];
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
  baseComplete?: boolean;
}

export interface MemberAwardProgress {
  award: AwardTrackRow;
  progress: MemberProgressRow;
  baseComplete: boolean;
  baseProjectedComplete: boolean;
  earned: boolean;
  onTrack: boolean;
}
