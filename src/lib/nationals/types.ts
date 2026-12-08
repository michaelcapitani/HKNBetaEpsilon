import type { EventType } from "@/lib/events/types";

export const NATIONALS_LINKS = {
  home: "https://hkn.ieee.org/",
  chapterOps: "https://hkn.ieee.org/chapter-operations",
  betaEpsilon: "https://hkn.ieee.org/hkn-chapters/all-chapters/beta_epsilon",
  vtools: "https://vtools.ieee.org/",
} as const;

export type NationalsMilestoneKey =
  | "officer_report"
  | "induction_report"
  | "activity_reports"
  | "annual_report";

export const NATIONALS_MILESTONES: ReadonlyArray<{
  key: NationalsMilestoneKey;
  title: string;
  description: string;
  portalUrl: string;
  portalLabel: string;
}> = [
  {
    key: "officer_report",
    title: "Officer Report (IEEE vTools)",
    description:
      "Submit updated Executive Board and Advisor titles after semester/annual officer transitions.",
    portalUrl: NATIONALS_LINKS.vtools,
    portalLabel: "Open IEEE vTools",
  },
  {
    key: "induction_report",
    title: "Induction Portal Class Submission",
    description:
      "Report inductee roster, IEEE Member Numbers, and initiation payment to IEEE-HKN Nationals.",
    portalUrl: NATIONALS_LINKS.chapterOps,
    portalLabel: "Open Chapter Operations",
  },
  {
    key: "activity_reports",
    title: "Chapter Activity Reports (14-Day Window)",
    description:
      "Log chapter events, tutoring, outreach, and tech talks within 14 days of each activity.",
    portalUrl: NATIONALS_LINKS.chapterOps,
    portalLabel: "Submit Activity Report",
  },
  {
    key: "annual_report",
    title: "Annual Chapter Report",
    description:
      "Compile and submit the yearly Beta Epsilon summary and Outstanding Chapter Award package.",
    portalUrl: NATIONALS_LINKS.chapterOps,
    portalLabel: "Open Annual Report",
  },
];

export interface NationalsSemesterOption {
  id: string;
  name: string;
  is_active: boolean;
}

export interface NationalsEventReportRow {
  id: string;
  title: string;
  description: string;
  location: string;
  event_type: EventType;
  start_time: string | null;
  end_time: string | null;
  shift_count: number;
  hkn_member_count: number;
  electee_count: number;
  guest_count: number;
  total_attendees: number;
  total_volunteer_hours: number;
  nationals_reported_at: string | null;
  nationals_report_notes: string;
  days_since_event: number | null;
}

export interface NationalsElecteeRow {
  id: string;
  full_name: string;
  email: string;
  uniqname: string | null;
  major: string | null;
  grad_term: string | null;
  electee_level: string | null;
  ieee_member_number: string | null;
  initiation_term: string | null;
}

export interface NationalsOfficerRow {
  id: string;
  full_name: string;
  role_title: string;
  role_group: string;
  email: string;
}

export interface NationalsComplianceRow {
  milestone_key: NationalsMilestoneKey;
  completed_at: string | null;
  notes: string;
}

export interface NationalsHubData {
  semesters: NationalsSemesterOption[];
  selectedSemesterId: string;
  selectedSemesterName: string;
  events: NationalsEventReportRow[];
  electees: NationalsElecteeRow[];
  officers: NationalsOfficerRow[];
  compliance: Record<NationalsMilestoneKey, NationalsComplianceRow>;
}
