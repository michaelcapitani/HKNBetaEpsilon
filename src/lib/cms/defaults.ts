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
      "The Beta Epsilon Chapter of **IEEE-Eta Kappa Nu (IEEE-HKN)** recognizes scholarship, character, and attitude among Electrical Engineering, Computer Engineering, and Computer Science students at the University of Michigan.",
  },
  home_about: {
    slug: "home_about",
    title: "Scholarship, Character, and Attitude in Michigan EECS",
    section_group: "home",
    eyebrow: "Who We Are",
    body_md:
      "Founded in Ann Arbor in 1941, IEEE-HKN Beta Epsilon connects top-performing undergraduate and graduate EECS students through peer tutoring, the student-run dB Cafe, community outreach, and direct industry partnerships.",
  },
  home_pillars: {
    slug: "home_pillars",
    title: "Three Pillars of IEEE-HKN",
    section_group: "home",
    eyebrow: "Our Mission",
    body_md:
      "- **Scholarship:** Recognizing academic excellence in Electrical Engineering, Computer Engineering, and Computer Science.\n- **Character:** Upholding integrity, service to fellow students, and ethical engineering leadership.\n- **Attitude:** Fostering a welcoming, collaborative community across North Campus.",
  },
  home_card_tutoring: {
    slug: "home_card_tutoring",
    title: "EECS Peer Tutoring & Exam Reviews",
    section_group: "home",
    eyebrow: "Student Services Card 1",
    body_md:
      "Free drop-in tutoring and pre-exam review sessions in the EECS Atrium across core EE, CE, and CS courses staffed by Beta Epsilon scholars.",
  },
  home_card_db_cafe: {
    slug: "home_card_db_cafe",
    title: "The dB Cafe",
    section_group: "home",
    eyebrow: "Student Services Card 2",
    body_md:
      "Student-run snacks, drinks, and hot ramen in the EECS Building funding chapter outreach and academic services.",
  },
  home_card_events: {
    slug: "home_card_events",
    title: "Corporate Tech Talks & Events",
    section_group: "home",
    eyebrow: "Student Services Card 3",
    body_md:
      "Engineering deep dives, recruiting mixers, and community outreach workshops hosted with industry partners on North Campus.",
  },
  home_cta_students: {
    slug: "home_cta_students",
    title: "Invited to Elect?",
    section_group: "home",
    eyebrow: "For Michigan EECS Students",
    body_md:
      "Review invitation criteria, semester electing credit targets, and active member standing requirements.",
  },
  home_cta_companies: {
    slug: "home_cta_companies",
    title: "Recruit & Sponsor Beta Epsilon",
    section_group: "home",
    eyebrow: "For Corporate Partners",
    body_md:
      "Host engineering tech talks, sponsor student services, and access our opt-in chapter Résumé Book.",
  },
  services_overview: {
    slug: "services_overview",
    title: "Serving the Michigan EECS Community",
    section_group: "services",
    eyebrow: "Student Services",
    body_md:
      "Every semester, IEEE-HKN Beta Epsilon members dedicate hundreds of hours to free academic support, affordable North Campus study fuel, and exam review sessions open to all Michigan EECS students.",
  },
  services_tutoring: {
    slug: "services_tutoring",
    title: "Free EECS Peer Tutoring",
    section_group: "services",
    eyebrow: "Academic Support",
    body_md:
      "Drop-in peer tutoring is hosted in the **EECS Atrium** throughout the semester for core courses including **EECS 183, 200, 201, 203, 215, 216, 230, 245, 270, 280, 281, 300, 301, 311, 312, 320, 351, 370, 373, 376, and 388**.\n\n- No appointment required during posted office hours\n- Staffed by IEEE-HKN electees and active members who have excelled in the courses\n- Check the Events calendar for expanded pre-midterm review blocks",
  },
  services_db_cafe: {
    slug: "services_db_cafe",
    title: "The dB Cafe",
    section_group: "services",
    eyebrow: "North Campus Lounge",
    body_md:
      "Located in the **EECS Building**, the student-run **dB Cafe** offers coffee, tea, snacks, and quick meals at student-friendly prices between lectures and lab sections.\n\nAll proceeds directly fund IEEE-HKN Beta Epsilon student services, outreach kits, and chapter scholarships.",
  },
  services_bylaws: {
    slug: "services_bylaws",
    title: "Review Sessions & Chapter Bylaws",
    section_group: "services",
    eyebrow: "Governance & Resources",
    body_md:
      "As a Voluntary Student Organization at the University of Michigan, Beta Epsilon operates under our published chapter constitution and bylaws, reviewed annually by the Executive Board and Advisors.",
  },
  req_invitation: {
    slug: "req_invitation",
    title: "Invitation Eligibility",
    section_group: "requirements",
    eyebrow: "Step 01 · Invitation",
    body_md:
      "Invitations to elect into **IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon** are extended at the beginning of each Fall and Winter semester based on official academic standing verified with the College of Engineering and LSA.\n\n- **Juniors (EE, CE, CS):** Top quarter (25%) of the class\n- **Seniors (EE, CE, CS):** Top third (33%) of the class\n- **Graduate Students (ECE / CSE):** Strong graduate academic standing in an eligible EECS program\n\nEligible students receive an official invitation email at their `@umich.edu` address with instructions to attend the semester Electee Information Session.",
  },
  req_electing: {
    slug: "req_electing",
    title: "Electing Requirements",
    section_group: "requirements",
    eyebrow: "Step 02 · Electing",
    body_md:
      "- **Lifelong Membership & Dues:** One-time initiation payment of $140 covers national IEEE-HKN and chapter fees—you will never be asked to pay dues again. *(If dues pose a financial burden, please reach out to an officer; we are happy to work with you.)*\n- **Flexible Makeup Policy:** We understand engineering schedules can be demanding—if you have a class or exam conflict, reach out to an officer early in the semester for makeup options.",
  },
  req_active: {
    slug: "req_active",
    title: "Active Member Standing",
    section_group: "requirements",
    eyebrow: "Step 03 · Active Standing",
    body_md:
      "- **Lifelong Membership:** Once inducted, you are a lifelong member of IEEE-HKN with zero recurring dues.\n- **Active vs. Inactive Standing:** Active standing grants eligibility to vote in chapter polls and officer elections and to hold officer positions. All initiated members are always welcome at chapter events regardless of standing.",
  },
  companies_overview: {
    slug: "companies_overview",
    title: "Partner With Michigan EECS Top Talent",
    section_group: "companies",
    eyebrow: "Corporate Relations",
    body_md:
      "**IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon** connects engineering leaders and recruiters directly with high-achieving Electrical Engineering, Computer Engineering, and Computer Science students at the University of Michigan.\n\n### Engagement Opportunities\n- **Tech Talks & Engineering Deep Dives:** Host a focused evening session with EECS students on hardware, embedded systems, AI/ML, or distributed systems.\n- **Recruiting Info Sessions & Coffee Chats:** Meet electees and active members ahead of campus career fairs.\n- **Opt-In Chapter Résumé Book:** Receive curated, expiring recruiter access to filter and download résumés from members actively seeking internships and full-time roles.\n- **Annual Sponsorship Tiers:** Support student tutoring, K-12 STEM outreach, and the dB Cafe while featuring your brand on our Sponsor Wall.",
  },
  companies_faq: {
    slug: "companies_faq",
    title: "Corporate Inquiries & Contact",
    section_group: "companies",
    eyebrow: "Get In Touch",
    body_md:
      "Interested in hosting a tech talk, sponsoring Beta Epsilon, or requesting access to this semester's **Opt-In Résumé Book**?\n\nReach our Corporate Relations team directly at **hkn-officers@umich.edu**. We typically respond within two business days with current semester availability and sponsorship packages.",
  },
  awards_faculty_mixer: {
    slug: "awards_faculty_mixer",
    title: "IEEE-HKN Student-Faculty Mixer",
    section_group: "services",
    eyebrow: "Flagship Chapter Tradition",
    body_md:
      "Every year, **IEEE-HKN Beta Epsilon** hosts the **Student-Faculty Mixer** in the EECS Building, bringing together undergraduate students, graduate students, and ECE & CSE faculty outside the lecture hall.\n\n- Connect informally with professors over food and refreshments\n- Discuss research opportunities, graduate school, and career paths in EE, CE, and CS\n- Celebrate teaching excellence and build community across Michigan EECS",
  },
  awards_prof_of_year: {
    slug: "awards_prof_of_year",
    title: "HKN Professor of the Year Awards",
    section_group: "services",
    eyebrow: "Student-Voted Teaching Honor",
    body_md:
      "Each year, Beta Epsilon invites Michigan EECS students to nominate and vote for the **HKN Professor of the Year** in both **Electrical & Computer Engineering (ECE)** and **Computer Science & Engineering (CSE)**.\n\nThe award recognizes faculty who go above and beyond in teaching, mentorship, and student support—and is regularly featured by the U-M ECE and CSE departments.",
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
      "Recognized by IEEE-Eta Kappa Nu for excellence in chapter administration, student services, and community outreach.",
    sort_order: 1,
    is_active: true,
  },
  {
    id: "award-2",
    title: "IEEE-HKN Key Chapter Recognition",
    award_year: "2023–2024",
    category: "key_chapter",
    description:
      "Honored for sustained membership engagement, active leadership transitions, and academic impact.",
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
        "Organizes EECS peer tutoring, K-12 STEM outreach workshops, and chapter service projects.",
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
    sort_order: 1,
  },
  {
    id: "sponsor-3",
    name: "Become a Silver Partner",
    tier: "silver",
    logo_url: null,
    website_url: "mailto:hkn-officers@umich.edu",
    description:
      "Direct support for free EECS tutoring, review sessions, and STEM outreach.",
    is_active: true,
    sort_order: 1,
  },
];
