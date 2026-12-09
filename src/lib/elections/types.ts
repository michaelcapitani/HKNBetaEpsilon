export type ElectionStatus =
  | "draft"
  | "nominations_open"
  | "voting_open"
  | "closed";

export type PositionVotingStatus = "pending" | "open" | "closed";

export type NominationStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "dropped_down";

export const STANDARD_OFFICER_SLATE: ReadonlyArray<{
  title: string;
  description: string;
  defaultEmail?: string | null;
}> = [
  {
    title: "President",
    description: "Leads executive board and chapter strategy.",
    defaultEmail: "hkn-president@umich.edu",
  },
  {
    title: "Vice President",
    description: "Oversees electee process and internal operations.",
    defaultEmail: "hkn-vp@umich.edu",
  },
  {
    title: "Secretary",
    description: "Maintains meeting minutes, roster, national reporting, and communications.",
    defaultEmail: "hkn-secretary@umich.edu",
  },
  {
    title: "Treasurer",
    description: "Manages chapter budget, dues, dB Cafe finances, and reimbursements.",
    defaultEmail: "hkn-treasurer@umich.edu",
  },
  {
    title: "Events",
    description: "Coordinates chapter-wide events, general meetings, and logistics.",
    defaultEmail: "hkn-events@umich.edu",
  },
  {
    title: "Corporate Relations Officer",
    description: "Coordinates sponsors, tech talks, and the corporate résumé book.",
    defaultEmail: "hkn-corporate@umich.edu",
  },
  {
    title: "Activities",
    description: "Plans social, brotherhood/sisterhood, and electee bonding events.",
    defaultEmail: "hkn-activities@umich.edu",
  },
  {
    title: "Projects (Service)",
    description: "Organizes peer tutoring, outreach workshops, and community service projects.",
    defaultEmail: "hkn-projects@umich.edu",
  },
  {
    title: "Webmaster (Committee)",
    description: "Maintains the chapter portal, infrastructure, and officer transitions.",
    defaultEmail: "hkn.website@umich.edu",
  },
  {
    title: "dB Cafe (Committee)",
    description: "Directs dB Cafe daily operations, inventory, POS, and staffing.",
    defaultEmail: "hkn-dbcafe@umich.edu",
  },
  {
    title: "Electee Team Leads (Committee)",
    description: "Mentors electee project teams and supports electees through semester requirements.",
    defaultEmail: "hkn-officers@umich.edu",
  },
  {
    title: "Faculty Advisor",
    description: "Provides institutional continuity, faculty mentorship, and EECS oversight.",
    defaultEmail: null,
  },
  {
    title: "Advisor",
    description: "Advises the Executive Board on chapter governance and transitions.",
    defaultEmail: "hkn-advisors@umich.edu",
  },
];

export interface ElectionRow {
  id: string;
  semester_id: string | null;
  title: string;
  description: string;
  status: ElectionStatus;
  nominations_open_at: string | null;
  nominations_close_at: string | null;
  voting_enabled: boolean;
  created_at: string;
}

export interface ElectionPositionRow {
  id: string;
  election_id: string;
  title: string;
  description: string;
  sort_order: number;
  voting_status: PositionVotingStatus;
  winner_profile_id: string | null;
}

export interface ElectionNominationRow {
  id: string;
  election_id: string;
  position_id: string;
  nominee_profile_id: string;
  nominated_by_profile_id: string | null;
  status: NominationStatus;
  statement: string | null;
  notified_at: string | null;
  responded_at: string | null;
  nominee: {
    id: string;
    full_name: string;
    email: string;
    uniqname: string | null;
  } | null;
}

export interface RawTallyRow {
  candidate_profile_id: string | null;
  is_abstain: boolean;
  vote_count: number;
}

export interface TallySummary {
  totalBallots: number;
  abstainVotes: number;
  nonAbstainVotes: number;
  candidates: Array<{
    candidate_profile_id: string;
    votes: number;
    percentOfNonAbstain: number;
  }>;
  majorityWinnerId: string | null;
  needsRunoff: boolean;
}

export type PollType = "general" | "bylaws" | "budget" | "other";
export type PollStatus = "draft" | "open" | "closed";
export type PollEligibility =
  | "active_members"
  | "all_hkn"
  | "officers_only"
  | "all_umich";
export type PollResultsVisibility =
  | "percentages_only"
  | "percentages_and_counts"
  | "winner_only";

export const POLL_TYPE_LABELS: Record<PollType, string> = {
  general: "General Vote",
  bylaws: "Bylaws Amendment",
  budget: "Budget / Funding",
  other: "Chapter Poll",
};

export const POLL_ELIGIBILITY_LABELS: Record<PollEligibility, string> = {
  active_members: "Active Members Only",
  all_hkn: "All HKN Members (Active, Electees, Alumni)",
  officers_only: "Officers & Admins Only",
  all_umich: "All Signed-In U-M Users",
};

export const POLL_RESULTS_VISIBILITY_LABELS: Record<PollResultsVisibility, string> = {
  percentages_and_counts: "Percentages & Vote Counts",
  percentages_only: "Percentages Only",
  winner_only: "Top Option / Outcome Only",
};

export interface PollRow {
  id: string;
  title: string;
  description: string;
  poll_type: PollType;
  status: PollStatus;
  eligibility: PollEligibility;
  allow_abstain: boolean;
  results_visibility: PollResultsVisibility;
  show_results_while_open: boolean;
  opened_at: string | null;
  closed_at: string | null;
  created_at: string;
}

export interface PollOptionRow {
  id: string;
  poll_id: string;
  label: string;
  description: string;
  sort_order: number;
}

export interface RawPollTallyRow {
  option_id: string | null;
  is_abstain: boolean;
  vote_count: number;
}

export interface PollTallySummary {
  totalBallots: number;
  abstainVotes: number;
  nonAbstainVotes: number;
  options: Array<{
    option_id: string;
    label: string;
    votes: number;
    percentOfNonAbstain: number;
    percentOfTotal: number;
  }>;
  leadingOptionId: string | null;
  isTie: boolean;
}
