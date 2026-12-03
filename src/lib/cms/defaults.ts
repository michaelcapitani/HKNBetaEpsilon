import type {
  ChapterAward,
  ImpactMetric,
  LeadershipEntry,
  RequirementCategory,
  SemesterEntry,
  SiteContentEntry,
  SponsorEntry,
} from "./types";

export const DEFAULT_ACTIVE_SEMESTER: SemesterEntry = {
  id: "default-f2026",
  slug: "f2026",
  name: "Fall 2026",
  starts_on: "2026-08-31",
  ends_on: "2026-12-18",
  is_active: true,
};

export const DEFAULT_REQUIREMENT_CATEGORIES: RequirementCategory[] = [
  {
    id: "default-electee-service",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "electee",
    slug: "service",
    name: "Community & Chapter Service",
    description: "K-12 STEM demos, lab cleanup, and outreach.",
    unit: "hours",
    target_value: 10,
    sort_order: 1,
  },
  {
    id: "default-electee-tutoring",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "electee",
    slug: "tutoring_db",
    name: "Tutoring & dB Cafe Shifts",
    description: "dB Cafe shifts or EECS tutoring.",
    unit: "hours",
    target_value: 4,
    sort_order: 2,
  },
  {
    id: "default-electee-social",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "electee",
    slug: "social",
    name: "Chapter Social Events",
    description: "Chapter mixers and study breaks.",
    unit: "events",
    target_value: 2,
    sort_order: 3,
  },
  {
    id: "default-electee-prof",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "electee",
    slug: "professional",
    name: "Professional & Corporate Events",
    description: "Tech talks, resume reviews, panels.",
    unit: "events",
    target_value: 2,
    sort_order: 4,
  },
  {
    id: "default-electee-meetings",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "electee",
    slug: "meetings",
    name: "General Meetings & Initiation",
    description: "Info session, general meetings, initiation.",
    unit: "events",
    target_value: 3,
    sort_order: 5,
  },
  {
    id: "default-active-service",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "active_member",
    slug: "service",
    name: "Service & Outreach",
    description: "Chapter service, tutoring, or reviews.",
    unit: "hours",
    target_value: 6,
    sort_order: 1,
  },
  {
    id: "default-active-social",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "active_member",
    slug: "social",
    name: "Chapter Community Events",
    description: "Electee mentoring and socials.",
    unit: "events",
    target_value: 2,
    sort_order: 2,
  },
  {
    id: "default-active-meetings",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "active_member",
    slug: "meetings",
    name: "General Meetings & Elections",
    description: "Chapter governance and elections.",
    unit: "events",
    target_value: 2,
    sort_order: 3,
  },
];

export const DEFAULT_SITE_CONTENT: Record<string, SiteContentEntry> = {
  home_hero: {
    slug: "home_hero",
    title: "IEEE-Eta Kappa Nu · Beta Epsilon Chapter",
    section_group: "home",
    eyebrow: "University of Michigan · Est. 1941",
    body_md:
      "**IEEE-HKN** Beta Epsilon honors top Michigan EE, CE, and CS students for scholarship, character, and attitude.",
  },
  home_about: {
    slug: "home_about",
    title: "Scholarship, Character, and Attitude in Michigan EECS",
    section_group: "home",
    eyebrow: "Who We Are",
    body_md:
      "Founded in 1941, IEEE-HKN Beta Epsilon runs free EECS tutoring, the dB Cafe, STEM outreach, and industry events.",
  },
  home_pillars: {
    slug: "home_pillars",
    title: "Three Pillars of IEEE-HKN",
    section_group: "home",
    eyebrow: "Our Mission",
    body_md:
      "- **Scholarship:** Academic excellence in EE, CE, and CS.\n- **Character:** Integrity, service, and ethical leadership.\n- **Attitude:** Collaborative North Campus community.",
  },
  services_overview: {
    slug: "services_overview",
    title: "Serving the Michigan EECS Community",
    section_group: "services",
    eyebrow: "Student Services",
    body_md:
      "IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon provides free tutoring, exam reviews, and the dB Cafe for all Michigan EECS students.",
  },
  services_tutoring: {
    slug: "services_tutoring",
    title: "Free EECS Peer Tutoring",
    section_group: "services",
    eyebrow: "Academic Support",
    body_md:
      "Free drop-in tutoring in the **EECS Building** for **EECS 203, 215, 216, 270, 280, 281, 311, 312, 370**.\n\n- No appointment needed\n- Staffed by IEEE-HKN members and electees\n- Midterm reviews on Events",
  },
  services_db_cafe: {
    slug: "services_db_cafe",
    title: "The dB Cafe",
    section_group: "services",
    eyebrow: "North Campus Lounge",
    body_md:
      "Our student-run **EECS Building** lounge sells coffee, tea, snacks, and quick meals. All proceeds fund IEEE-HKN student services, outreach, and scholarships.",
  },
  services_bylaws: {
    slug: "services_bylaws",
    title: "Review Sessions & Chapter Bylaws",
    section_group: "services",
    eyebrow: "Governance & Resources",
    body_md:
      "IEEE-HKN runs exam reviews and study guides for core EECS courses.\n\nAs a University of Michigan Voluntary Student Organization (VSO), Beta Epsilon follows published bylaws reviewed annually.",
  },
  req_invitation: {
    slug: "req_invitation",
    title: "Invitation Eligibility",
    section_group: "requirements",
    eyebrow: "Step 01 · Invitation",
    body_md:
      "**IEEE-Eta Kappa Nu (IEEE-HKN)** Beta Epsilon invites eligible students each Fall and Winter based on College of Engineering and LSA standing:\n\n- **Juniors (EE, CE, CS):** Top 25%\n- **Seniors (EE, CE, CS):** Top 33%\n- **Graduates (ECE / CSE):** Strong academic standing\n\nInvitees are emailed at `@umich.edu` with Electee Info Session details.",
  },
  req_electing: {
    slug: "req_electing",
    title: "Electing Requirements",
    section_group: "requirements",
    eyebrow: "Step 02 · Electing",
    body_md:
      "Complete one semester of service and chapter events to join **IEEE-HKN**. Alongside credit targets, electees complete:\n- Info Session & Officer Interview\n- One-time initiation dues\n- Induction Ceremony",
  },
  req_active: {
    slug: "req_active",
    title: "Active Member Standing",
    section_group: "requirements",
    eyebrow: "Step 03 · Active Standing",
    body_md:
      "**Active Members** can vote in elections, hold office, and earn active recognition by completing light service and mentoring electees.",
  },
  companies_overview: {
    slug: "companies_overview",
    title: "Partner With Michigan EECS Top Talent",
    section_group: "companies",
    eyebrow: "Corporate Relations",
    body_md:
      "**IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon** connects engineering teams with top U-M EE, CE, and CS students.\n\n- **Tech Talks:** Evening sessions on hardware, AI/ML, or systems.\n- **Recruiting & Coffee Chats:** Meet members before career fairs.\n- **Opt-In Résumé Book:** Expiring recruiter access to member résumés.\n- **Annual Sponsorship:** Fund tutoring, K-12 outreach, and the dB Cafe.",
  },
  companies_faq: {
    slug: "companies_faq",
    title: "Corporate Inquiries & Contact",
    section_group: "companies",
    eyebrow: "Get In Touch",
    body_md:
      "Email **hkn-officers@umich.edu** to schedule a tech talk, request **Opt-In Résumé Book** access, or discuss sponsorship. We reply within two business days.",
  },
};

export const DEFAULT_IMPACT_METRICS: ImpactMetric[] = [
  {
    id: "metric-1",
    label: "Chapter Founded",
    value: "1941",
    detail: "Beta Epsilon at U-M",
    sort_order: 1,
    is_active: true,
  },
  {
    id: "metric-2",
    label: "Active Members & Electees",
    value: "140+",
    detail: "EE, CE & CS Scholars",
    sort_order: 2,
    is_active: true,
  },
  {
    id: "metric-3",
    label: "Annual Service Hours",
    value: "2,400+",
    detail: "Tutoring & STEM Outreach",
    sort_order: 3,
    is_active: true,
  },
  {
    id: "metric-4",
    label: "EECS Courses Tutored",
    value: "18",
    detail: "Core & Upper-Level EECS",
    sort_order: 4,
    is_active: true,
  },
];

export const DEFAULT_CHAPTER_AWARDS: ChapterAward[] = [
  {
    id: "award-1",
    title: "IEEE-HKN Outstanding Chapter Award",
    award_year: "2024–2025",
    category: "outstanding_chapter",
    description:
      "IEEE-Eta Kappa Nu award for administration, services, and outreach.",
    sort_order: 1,
    is_active: true,
  },
  {
    id: "award-2",
    title: "IEEE-HKN Key Chapter Recognition",
    award_year: "2023–2024",
    category: "key_chapter",
    description:
      "Recognized for member engagement, transitions, and academics.",
    sort_order: 2,
    is_active: true,
  },
];

export const DEFAULT_LEADERSHIP_ENTRIES: LeadershipEntry[] = [
  {
    id: "lead-1",
    full_name: "Chapter President",
    role_title: "President",
    role_group: "executive_board",
    role_description:
      "Leads the Executive Board and IEEE-HKN/EECS chapter relations.",
    email: "hkn-officers@umich.edu",
    photo_url: null,
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    sort_order: 1,
    is_active: true,
  },
  {
    id: "lead-2",
    full_name: "Vice President",
    role_title: "Vice President",
    role_group: "executive_board",
    role_description:
      "Oversees electee onboarding, requirements, and initiation.",
    email: "hkn-officers@umich.edu",
    photo_url: null,
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    sort_order: 2,
    is_active: true,
  },
  {
    id: "lead-3",
    full_name: "Treasurer",
    role_title: "Treasurer",
    role_group: "executive_board",
    role_description:
      "Manages finances, dB Cafe budget, dues, and sponsorships.",
    email: "hkn-officers@umich.edu",
    photo_url: null,
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    sort_order: 3,
    is_active: true,
  },
  {
    id: "lead-4",
    full_name: "Secretary",
    role_title: "Secretary",
    role_group: "executive_board",
    role_description:
      "Maintains records, minutes, membership reporting, and communications.",
    email: "hkn-officers@umich.edu",
    photo_url: null,
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    sort_order: 4,
    is_active: true,
  },
  {
    id: "lead-5",
    full_name: "Corporate Relations Chair",
    role_title: "Corporate Relations Chair",
    role_group: "committee_chairs",
    role_description:
      "Runs tech talks, sponsorships, and the Résumé Book.",
    email: "hkn-officers@umich.edu",
    photo_url: null,
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    sort_order: 1,
    is_active: true,
  },
  {
    id: "lead-6",
    full_name: "Service & Outreach Chair",
    role_title: "Service & Outreach Chair",
    role_group: "committee_chairs",
    role_description:
      "Schedules EECS tutoring, K-12 outreach, and service.",
    email: "hkn-officers@umich.edu",
    photo_url: null,
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    sort_order: 2,
    is_active: true,
  },
  {
    id: "lead-7",
    full_name: "dB Cafe Operations Chair",
    role_title: "dB Cafe Chair",
    role_group: "committee_chairs",
    role_description:
      "Runs daily dB Cafe inventory and staffing.",
    email: "hkn-officers@umich.edu",
    photo_url: null,
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    sort_order: 3,
    is_active: true,
  },
  {
    id: "lead-8",
    full_name: "Webmaster & Systems Chair",
    role_title: "Webmaster",
    role_group: "committee_chairs",
    role_description:
      "Maintains the chapter portal and transition tooling.",
    email: "hkn-officers@umich.edu",
    photo_url: null,
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    sort_order: 4,
    is_active: true,
  },
  {
    id: "lead-9",
    full_name: "EECS Faculty Advisor",
    role_title: "Faculty Advisor",
    role_group: "faculty_advisors",
    role_description:
      "Advises chapter officers and supports continuity.",
    email: "hkn-officers@umich.edu",
    photo_url: null,
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    sort_order: 1,
    is_active: true,
  },
];

export const DEFAULT_SPONSORS: SponsorEntry[] = [
  {
    id: "sponsor-1",
    name: "Become a Platinum Partner",
    tier: "platinum",
    logo_url: null,
    website_url: "mailto:hkn-officers@umich.edu",
    description:
      "Event visibility, tech talks, and Résumé Book access.",
    is_active: true,
    sort_order: 1,
  },
  {
    id: "sponsor-2",
    name: "Become a Gold Partner",
    tier: "gold",
    logo_url: null,
    website_url: "mailto:hkn-officers@umich.edu",
    description:
      "Sponsor Wall placement and campus recruiting.",
    is_active: true,
    sort_order: 1,
  },
  {
    id: "sponsor-3",
    name: "Become a Silver Partner",
    tier: "silver",
    logo_url: null,
    website_url: "mailto:hkn-officers@umich.edu",
    description:
      "Supports free tutoring, reviews, and STEM outreach.",
    is_active: true,
    sort_order: 1,
  },
];
