import { COMMON_TUTORING_COURSES } from "@/lib/events/tutoring-shared";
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
    id: "default-electee-ug-service",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "electee_undergrad",
    slug: "service",
    name: "Community & Chapter Service",
    description:
      "Outreach, K-12 STEM demos, lab cleanup, and EECS community service shifts.",
    unit: "hours",
    target_value: 10,
    sort_order: 1,
  },
  {
    id: "default-electee-ug-tutoring",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "electee_undergrad",
    slug: "tutoring_db",
    name: "Tutoring & dB Cafe Shifts",
    description: "Staffing the dB Cafe lounge or tutoring core EECS coursework.",
    unit: "hours",
    target_value: 4,
    sort_order: 2,
  },
  {
    id: "default-electee-ug-social",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "electee_undergrad",
    slug: "social",
    name: "Chapter Social Events",
    description: "Electee-active mixers, game nights, and study breaks.",
    unit: "events",
    target_value: 2,
    sort_order: 3,
  },
  {
    id: "default-electee-ug-prof",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "electee_undergrad",
    slug: "professional",
    name: "Professional & Corporate Events",
    description: "Tech talks, resume reviews, and engineering leadership panels.",
    unit: "events",
    target_value: 2,
    sort_order: 4,
  },
  {
    id: "default-electee-ug-meetings",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "electee_undergrad",
    slug: "meetings",
    name: "General Meetings & Initiation",
    description:
      "Mandatory electee info session, general meetings, and formal initiation.",
    unit: "events",
    target_value: 3,
    sort_order: 5,
  },
  {
    id: "default-electee-grad-service",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "electee_grad",
    slug: "service",
    name: "Community & Chapter Service",
    description:
      "Outreach, K-12 STEM demos, tutoring, and EECS community service shifts.",
    unit: "hours",
    target_value: 6,
    sort_order: 1,
  },
  {
    id: "default-electee-grad-social",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "electee_grad",
    slug: "social",
    name: "Chapter Social & Networking Events",
    description: "Graduate-undergraduate mixers, social nights, and study breaks.",
    unit: "events",
    target_value: 1,
    sort_order: 2,
  },
  {
    id: "default-electee-grad-meetings",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "electee_grad",
    slug: "meetings",
    name: "General Meetings & Initiation",
    description:
      "Mandatory electee info session, general meetings, and formal initiation.",
    unit: "events",
    target_value: 2,
    sort_order: 3,
  },
  {
    id: "default-active-service",
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    track: "active_member",
    slug: "service",
    name: "Service & Outreach",
    description: "Ongoing chapter service, tutoring, or review session staffing.",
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
    description: "Mentoring electees and attending chapter social events.",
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
    description:
      "Participating in chapter governance and semester officer elections.",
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
      "Recognizing **scholarship, character, and attitude** among EE, CE, and CS students at the University of Michigan.",
  },
  home_about: {
    slug: "home_about",
    title: "Scholarship, Character, and Attitude in Michigan EECS",
    section_group: "home",
    eyebrow: "Who We Are",
    body_md:
      "Since 1941, **IEEE-HKN Beta Epsilon** has connected Michigan EECS students through free advising and peer tutoring, the student-run dB Cafe, outreach, and industry events.",
  },
  home_pillars: {
    slug: "home_pillars",
    title: "Three Pillars of IEEE-HKN",
    section_group: "home",
    eyebrow: "Our Mission",
    body_md:
      "- **Scholarship:** Top academic standing in EE, CE, and CS.\n- **Character:** Integrity, service, and ethical engineering leadership.\n- **Attitude:** Collaborative, welcoming North Campus community.",
  },
  home_card_tutoring: {
    slug: "home_card_tutoring",
    title: "IEEE-HKN Advising & Peer Tutoring",
    section_group: "home",
    eyebrow: "Student Services Card 1",
    body_md:
      "Free coursework help and school and career advice from IEEE-HKN advisors and tutors, matched to the courses each has taken.",
  },
  home_card_db_cafe: {
    slug: "home_card_db_cafe",
    title: "The dB Cafe",
    section_group: "home",
    eyebrow: "Student Services Card 2",
    body_md:
      "Student-run coffee, snacks, and hot ramen in the EECS Building funding chapter tutoring and outreach.",
  },
  home_card_events: {
    slug: "home_card_events",
    title: "Corporate Tech Talks & Events",
    section_group: "home",
    eyebrow: "Student Services Card 3",
    body_md:
      "Technical deep dives, recruiting mixers, and outreach workshops hosted with industry partners.",
  },
  home_cta_students: {
    slug: "home_cta_students",
    title: "Invited to Elect?",
    section_group: "home",
    eyebrow: "For Michigan EECS Students",
    body_md:
      "Check invitation thresholds, semester electing credits, and active standing targets.",
  },
  home_cta_companies: {
    slug: "home_cta_companies",
    title: "Recruit & Sponsor Beta Epsilon",
    section_group: "home",
    eyebrow: "For Corporate Partners",
    body_md:
      "Host tech talks, sponsor student services, and access our opt-in chapter Résumé Book.",
  },
  services_overview: {
    slug: "services_overview",
    title: "Serving the Michigan EECS Community",
    section_group: "services",
    eyebrow: "Student Services",
    body_md:
      "Affordable coffee and snacks, with proceeds supporting IEEE-HKN Advising & Peer Tutoring at The dB Cafe.",
  },
  services_tutoring: {
    slug: "services_tutoring",
    title: "IEEE-HKN Advising & Peer Tutoring",
    section_group: "services",
    eyebrow: "Academic Support",
    body_md:
      `**IEEE-HKN Advising & Peer Tutoring** offers free coursework help plus school and career advice from IEEE-HKN members.\n\n- Always free, no appointment needed\n- Advisors and tutors are matched to the courses they have taken\n- Expanded review blocks before midterms and finals`,
  },
  services_db_cafe: {
    slug: "services_db_cafe",
    title: "The dB Cafe",
    section_group: "services",
    eyebrow: "North Campus Lounge",
    body_md:
      "Located in the **EECS Building**, **The dB Cafe** serves coffee, snacks, and quick meals between classes.\n\nProceeds fund free IEEE-HKN Beta Epsilon tutoring, STEM outreach, and student programs.",
  },
  services_bylaws: {
    slug: "services_bylaws",
    title: "Review Sessions & Chapter Bylaws",
    section_group: "services",
    eyebrow: "Governance & Resources",
    body_md:
      "As a Voluntary Student Organization at the University of Michigan, Beta Epsilon operates under our published constitution and bylaws, reviewed annually by the Executive Board and Advisors.",
  },
  req_invitation: {
    slug: "req_invitation",
    title: "Invitation Eligibility",
    section_group: "requirements",
    eyebrow: "Step 01 · Invitation",
    body_md:
      "Invitations to elect into **IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon** are sent at the start of Fall and Winter terms based on official CoE and LSA academic standing:\n\n- **Juniors (EE, CE, CS):** Top 25% of class\n- **Seniors (EE, CE, CS):** Top 33% of class\n- **Graduate Students (ECE / CSE):** Strong graduate standing in an eligible EECS program\n\nEligible students receive an email at `@umich.edu` with Electee Info Session details.",
  },
  req_electing: {
    slug: "req_electing",
    title: "Electing Requirements",
    section_group: "requirements",
    eyebrow: "Step 02 · Electing",
    body_md:
      "- **One-Time Lifelong Dues ($140):** Covers national IEEE-HKN and chapter induction fees forever—no recurring dues. *(Reach out to an officer if financial support is needed.)*\n- **Flexible Makeup Policy:** Have a class or exam conflict? Contact an officer early for makeup options.",
  },
  req_active: {
    slug: "req_active",
    title: "Active Member Standing",
    section_group: "requirements",
    eyebrow: "Step 03 · Active Standing",
    body_md:
      "- **Lifelong Membership:** Inducted members remain IEEE-HKN members for life with zero recurring dues.\n- **Active Standing Benefits:** Grants voting rights in chapter polls and officer elections plus officer eligibility. All members are welcome at events regardless of standing.",
  },
  companies_overview: {
    slug: "companies_overview",
    title: "Partner With Michigan EECS Top Talent",
    section_group: "companies",
    eyebrow: "Corporate Relations",
    body_md:
      "**IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon** connects engineering teams directly with high-achieving EE, CE, and CS students at the University of Michigan through tech talks, coffee chats, our opt-in Résumé Book, and annual sponsorships.",
  },
  companies_faq: {
    slug: "companies_faq",
    title: "Corporate Inquiries & Contact",
    section_group: "companies",
    eyebrow: "Get In Touch",
    body_md:
      "To schedule a tech talk, sponsor Beta Epsilon, or request **Opt-In Résumé Book** access, email **hkn-officers@umich.edu** (typical response: within 2 business days).",
  },
  awards_faculty_mixer: {
    slug: "awards_faculty_mixer",
    title: "IEEE-HKN Student-Faculty Mixer",
    section_group: "services",
    eyebrow: "Flagship Chapter Tradition",
    body_md:
      "Each year, **IEEE-HKN Beta Epsilon** hosts the **Student-Faculty Mixer** in the EECS Building to connect undergraduates, graduate students, and ECE & CSE faculty outside the classroom over refreshments.",
  },
  awards_prof_of_year: {
    slug: "awards_prof_of_year",
    title: "IEEE-HKN Professor of the Year Awards",
    section_group: "services",
    eyebrow: "Student-Voted Teaching Honor",
    body_md:
      "Michigan EECS students vote annually for the **IEEE-HKN Professor of the Year** in **ECE** and **CSE**, honoring standout teaching, mentorship, and student support.",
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
    detail: "Advising, Tutoring & STEM Outreach",
    sort_order: 3,
    is_active: true,
  },
  {
    id: "metric-4",
    label: "Courses Covered",
    value: String(COMMON_TUTORING_COURSES.length),
    detail: "Core & Upper-Level EECS",
    sort_order: 4,
    is_active: true,
  },
];

export const DEFAULT_CHAPTER_AWARDS: ChapterAward[] = [
  {
    id: "award-1",
    title: "IEEE-HKN Key Chapter Award",
    award_year: "2014–2025",
    category: "key_chapter",
    description:
      "10× national recognition for strong governance, consistent reporting, and active student engagement.",
    sort_order: 1,
    is_active: true,
  },
  {
    id: "award-2",
    title: "IEEE-HKN Outstanding Chapter Award",
    award_year: "2019–2024",
    category: "outstanding_chapter",
    description:
      "6 consecutive years among top IEEE-HKN chapters worldwide for advising, tutoring, service, and leadership.",
    sort_order: 2,
    is_active: true,
  },
];

export interface LeadershipRolePreset {
  role_title: string;
  role_group: LeadershipEntry["role_group"];
  email: string | null;
  role_description: string;
  sort_order: number;
}

export const STANDARD_LEADERSHIP_ROLE_PRESETS: ReadonlyArray<LeadershipRolePreset> =
  [
    {
      role_title: "President",
      role_group: "executive_board",
      email: "hkn-president@umich.edu",
      role_description:
        "Leads chapter vision, coordinates the Executive Board, and represents Beta Epsilon with IEEE-HKN headquarters and EECS.",
      sort_order: 1,
    },
    {
      role_title: "Vice President",
      role_group: "executive_board",
      email: "hkn-vp@umich.edu",
      role_description:
        "Oversees electee onboarding, requirement tracking, and initiation logistics each semester.",
      sort_order: 2,
    },
    {
      role_title: "Secretary",
      role_group: "executive_board",
      email: "hkn-secretary@umich.edu",
      role_description:
        "Maintains chapter records, meeting minutes, official membership reporting, and communications.",
      sort_order: 3,
    },
    {
      role_title: "Treasurer",
      role_group: "executive_board",
      email: "hkn-treasurer@umich.edu",
      role_description:
        "Manages chapter finances, dB Cafe operations budget, dues, and reimbursements.",
      sort_order: 4,
    },
    {
      role_title: "Events",
      role_group: "executive_board",
      email: "hkn-events@umich.edu",
      role_description:
        "Coordinates chapter-wide events, general meetings, room reservations, and logistics.",
      sort_order: 5,
    },
    {
      role_title: "Corporate Relations Officer",
      role_group: "executive_board",
      email: "hkn-corporate@umich.edu",
      role_description:
        "Coordinates tech talks, recruiter partnerships, sponsor tiers, and the opt-in Résumé Book.",
      sort_order: 6,
    },
    {
      role_title: "Activities",
      role_group: "executive_board",
      email: "hkn-activities@umich.edu",
      role_description:
        "Plans social events, electee-active mixers, and chapter community programming.",
      sort_order: 7,
    },
    {
      role_title: "Projects (Service)",
      role_group: "executive_board",
      email: "hkn-projects@umich.edu",
      role_description:
        "Organizes IEEE-HKN Advising & Peer Tutoring, K-12 STEM outreach workshops, and chapter service projects.",
      sort_order: 8,
    },
    {
      role_title: "Webmaster",
      role_group: "committee_chairs",
      email: "hkn.website@umich.edu",
      role_description:
        "Maintains the chapter website, member portal, infrastructure, and officer transition tooling.",
      sort_order: 1,
    },
    {
      role_title: "dB Cafe",
      role_group: "committee_chairs",
      email: "hkn-dbcafe@umich.edu",
      role_description:
        "Directs daily operations, inventory, POS, and student staffing for the North Campus dB Cafe.",
      sort_order: 2,
    },
    {
      role_title: "Electee Team Leads",
      role_group: "committee_chairs",
      email: "hkn-officers@umich.edu",
      role_description:
        "Mentors electee project teams and supports electees through semester requirements.",
      sort_order: 3,
    },
    {
      role_title: "Faculty Advisor",
      role_group: "faculty_advisors",
      email: null,
      role_description:
        "Provides institutional continuity, faculty mentorship, and administrative oversight for Beta Epsilon.",
      sort_order: 1,
    },
    {
      role_title: "Advisor",
      role_group: "faculty_advisors",
      email: "hkn-advisors@umich.edu",
      role_description:
        "Advises the Executive Board on chapter governance, continuity, and officer transitions.",
      sort_order: 2,
    },
  ];

export const DEFAULT_LEADERSHIP_ENTRIES: LeadershipEntry[] =
  STANDARD_LEADERSHIP_ROLE_PRESETS.map((preset, idx) => ({
    id: `lead-${idx + 1}`,
    full_name: preset.role_title,
    role_title: preset.role_title,
    role_group: preset.role_group,
    role_description: preset.role_description,
    email: preset.email,
    photo_url: null,
    semester_id: DEFAULT_ACTIVE_SEMESTER.id,
    sort_order: preset.sort_order,
    is_active: true,
  }));

export const DEFAULT_SPONSORS: SponsorEntry[] = [
  {
    id: "sponsor-1",
    name: "Become a Platinum Partner",
    tier: "platinum",
    logo_url: null,
    website_url: "mailto:hkn-officers@umich.edu",
    description:
      "Premier visibility across Beta Epsilon events, tech talks, and the opt-in Résumé Book.",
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
      "Featured sponsor wall recognition and dedicated campus recruiting engagement.",
    is_active: true,
    sort_order: 2,
  },
  {
    id: "sponsor-3",
    name: "Become a Silver Partner",
    tier: "silver",
    logo_url: null,
    website_url: "mailto:hkn-officers@umich.edu",
    description:
      "Direct support for free advising, peer tutoring, review sessions, and STEM outreach.",
    is_active: true,
    sort_order: 3,
  },
];
