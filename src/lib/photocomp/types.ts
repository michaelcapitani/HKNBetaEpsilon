export type PhotocompRoundStatus = "draft" | "open" | "closed" | "archived";
export type PhotocompModerationStatus = "pending" | "approved" | "hidden";

export const PHOTOCOMP_CATEGORIES: readonly string[] = [
  "Events",
  "dB Cafe",
  "Tutoring",
  "Social",
  "Outreach",
  "General",
];

export const PHOTOCOMP_MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB per photo
export const PHOTOCOMP_MAX_BATCH_FILES = 30;
export const PHOTOCOMP_DEFAULT_MAX_PER_MEMBER = 100;

export interface PhotocompRoundRow {
  id: string;
  semester_id: string | null;
  title: string;
  description: string;
  status: PhotocompRoundStatus;
  max_photos_per_member: number | null;
  opens_at: string | null;
  closes_at: string | null;
  created_at: string;
}

export interface PhotocompSubmissionRow {
  id: string;
  round_id: string;
  submitted_by: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  caption: string;
  category: string;
  moderation_status: PhotocompModerationStatus;
  is_winner: boolean;
  winner_label: string;
  created_at: string;
  submitter_name: string;
  submitter_uniqname: string | null;
  signed_url: string | null;
}
