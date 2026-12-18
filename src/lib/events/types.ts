export type EventType =
  | "general"
  | "service"
  | "professional"
  | "social"
  | "tutoring"
  | "db_cafe"
  | "electee";

export type EventVisibility = "public" | "umich" | "hkn_only";

export type RsvpStatus = "registered" | "waitlisted" | "cancelled";

export type AttendanceStatus = "pending" | "approved" | "rejected" | "no_show";

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  general: "General",
  service: "Service",
  professional: "Professional",
  social: "Social",
  tutoring: "Advising & Peer Tutoring",
  db_cafe: "dB Cafe Shift",
  electee: "Electee",
};

export const VISIBILITY_LABELS: Record<EventVisibility, string> = {
  public: "Public",
  umich: "@umich.edu",
  hkn_only: "HKN Members Only",
};

export interface EventShiftRow {
  id: string;
  event_id: string;
  label: string;
  start_time: string;
  end_time: string;
  capacity: number | null;
  credit_override: number | null;
  checkin_code?: string | null;
  sort_order: number;
}

export interface ChapterEventRow {
  id: string;
  semester_id: string | null;
  requirement_category_id: string | null;
  requirement_category_slugs?: string[];
  title: string;
  description: string;
  location: string;
  event_type: EventType;
  visibility: EventVisibility;
  default_credit_value: number;
  created_by: string | null;
  is_published: boolean;
  qr_checkin_enabled: boolean;
  expected_revenue_cents?: number | null;
  expected_cost_cents?: number | null;
  actual_revenue_cents?: number | null;
  actual_cost_cents?: number | null;
  finance_confirmed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ShiftWithCounts extends EventShiftRow {
  registered_count: number;
  waitlisted_count: number;
  my_rsvp_status: RsvpStatus | null;
  my_attendance_status: AttendanceStatus | null;
}

export interface EventWithShifts extends ChapterEventRow {
  shifts: ShiftWithCounts[];
}

export interface EventRegistrationWithProfile {
  id: string;
  event_id: string;
  shift_id: string;
  profile_id: string;
  rsvp_status: RsvpStatus;
  attendance_status: AttendanceStatus;
  is_walkin: boolean;
  credits_awarded: number | null;
  approved_by: string | null;
  approved_at: string | null;
  notes: string | null;
  created_at: string;
  profile: {
    id: string;
    full_name: string;
    email: string;
    uniqname: string | null;
    membership_status: string;
  } | null;
}
