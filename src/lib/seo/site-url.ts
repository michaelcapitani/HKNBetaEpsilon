export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw && /^https?:\/\//i.test(raw)) {
    return raw.replace(/\/+$/, "");
  }
  return "https://hkn.eecs.umich.edu";
}

export const SITE_NAME = "IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter";
export const SITE_SHORT_NAME = "IEEE-HKN Beta Epsilon";
export const SITE_DESCRIPTION =
  "Official website and member portal for IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter, the EECS honor society at the University of Michigan.";

export const PUBLIC_SITEMAP_ROUTES = [
  { path: "/", changeFrequency: "weekly" as const, priority: 1.0 },
  { path: "/tutoring", changeFrequency: "weekly" as const, priority: 0.9 },
  { path: "/db-cafe", changeFrequency: "weekly" as const, priority: 0.85 },
  { path: "/requirements", changeFrequency: "monthly" as const, priority: 0.9 },
  { path: "/events", changeFrequency: "daily" as const, priority: 0.85 },
  { path: "/leadership", changeFrequency: "monthly" as const, priority: 0.85 },
  { path: "/awards", changeFrequency: "monthly" as const, priority: 0.85 },
  { path: "/companies", changeFrequency: "monthly" as const, priority: 0.85 },
  { path: "/feedback", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/privacy", changeFrequency: "yearly" as const, priority: 0.3 },
  { path: "/terms", changeFrequency: "yearly" as const, priority: 0.3 },
];

export const DISALLOWED_CRAWL_PATHS = [
  "/admin",
  "/api",
  "/auth",
  "/members",
  "/profile",
  "/onboarding",
  "/progress",
  "/elections",
  "/photocomp",
  "/reimbursements",
  "/db-cafe/pos",
  "/recruiter",
  "/login",
  "/dev",
];

export function buildOrganizationJsonLd(siteUrl = getSiteUrl()) {
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: SITE_NAME,
    alternateName: [
      "IEEE-HKN Beta Epsilon",
      "HKN Michigan",
      "Eta Kappa Nu Beta Epsilon Chapter",
    ],
    url: siteUrl,
    logo: `${siteUrl}/brand/ieee-hkn-crest.png`,
    sameAs: [
      "https://www.linkedin.com/in/hkn-uofm",
      "https://www.linkedin.com/company/hkn-umich",
      "https://www.instagram.com/hkn_umich/",
    ],
    description: SITE_DESCRIPTION,
    email: "mailto:hkn-officers@umich.edu",
    parentOrganization: {
      "@type": "Organization",
      name: "IEEE-Eta Kappa Nu (IEEE-HKN)",
      url: "https://hkn.ieee.org",
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: "1301 Beal Avenue, EECS Building",
      addressLocality: "Ann Arbor",
      addressRegion: "MI",
      postalCode: "48109",
      addressCountry: "US",
    },
  };
}

export function buildTutoringJsonLd(siteUrl = getSiteUrl()) {
  const pageUrl = `${siteUrl}/tutoring`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: "Free UMich HKN Advising & Peer Tutoring",
        serviceType: "Academic Advising & Peer Tutoring",
        url: pageUrl,
        description:
          "Free one-on-one coursework help and school and career advice from IEEE-HKN advisors and peer tutors at the University of Michigan, covering EECS courses such as EECS 183, 203, 215, 216, 270, 280, 281, 301, 311, 312, 370, and 376, hosted by IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter.",
        provider: {
          "@type": "EducationalOrganization",
          name: SITE_NAME,
          url: siteUrl,
        },
        areaServed: {
          "@type": "Place",
          name: "University of Michigan North Campus, Ann Arbor, MI",
        },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
          availability: "https://schema.org/InStock",
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "Is HKN Advising & Peer Tutoring at the University of Michigan free?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Advising & Peer Tutoring is always 100% free for University of Michigan students, with no appointment or registration required.",
            },
          },
          {
            "@type": "Question",
            name: "Which courses can IEEE-HKN advisors and tutors help with?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Each advisor or tutor helps with the courses they have taken, including core University of Michigan Electrical Engineering, Computer Engineering, and Computer Science courses such as EECS 183, EECS 203, EECS 215, EECS 216, EECS 270, EECS 280, EECS 281, EECS 301, EECS 311, EECS 312, EECS 370, and EECS 376.",
            },
          },
          {
            "@type": "Question",
            name: "Where is HKN Advising & Peer Tutoring held on North Campus?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Sessions are held in the EECS Building Atrium (1301 Beal Avenue, Ann Arbor, MI) and designated North Campus study rooms. Live shift times and rooms are listed on the tutoring schedule.",
            },
          },
          {
            "@type": "Question",
            name: "Do I need an appointment for HKN Advising & Peer Tutoring?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No appointment is required. Check the live schedule on hkn.eecs.umich.edu/tutoring to see which tutors are covering your course and drop in during their shift.",
            },
          },
        ],
      },
    ],
  };
}

export function buildCompaniesJsonLd(siteUrl = getSiteUrl()) {
  const pageUrl = `${siteUrl}/companies`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: "University of Michigan EECS Corporate Recruiting Events & Sponsorships",
        serviceType: "University Recruiting & Student Organization Partnerships",
        url: pageUrl,
        description:
          "Partner with IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter at the University of Michigan to host on-campus tech talks, recruiting info sessions, coffee chats, and access our opt-in EECS Résumé Book.",
        provider: {
          "@type": "EducationalOrganization",
          name: SITE_NAME,
          url: siteUrl,
          email: "mailto:hkn-officers@umich.edu",
        },
        areaServed: {
          "@type": "Place",
          name: "University of Michigan, Ann Arbor, MI",
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "How can my company host a tech talk or recruiting event with UMich EECS students?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Email hkn-officers@umich.edu to coordinate a tech talk, recruiting info session, engineering workshop, or coffee chat on North Campus. IEEE-HKN Beta Epsilon handles room logistics and chapter-wide student promotion.",
            },
          },
          {
            "@type": "Question",
            name: "How do companies access the University of Michigan IEEE-HKN EECS Résumé Book?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Corporate partners receive a secure, zero-login link to browse and download resumes from opt-in Electrical Engineering, Computer Engineering, and Computer Science honor society members.",
            },
          },
          {
            "@type": "Question",
            name: "Which University of Michigan majors are in IEEE-HKN Beta Epsilon?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "IEEE-HKN Beta Epsilon represents top academic performers across Electrical Engineering (EE), Computer Engineering (CE), Computer Science (CS), and Data Science at the University of Michigan.",
            },
          },
        ],
      },
    ],
  };
}

export interface PublicEventJsonLdInput {
  id: string;
  title: string;
  description?: string | null;
  location?: string | null;
  shifts?: Array<{ start_time: string; end_time: string }>;
}

export function buildEventJsonLd(
  event: PublicEventJsonLdInput,
  siteUrl = getSiteUrl()
) {
  const shifts = event.shifts ?? [];
  if (shifts.length === 0) return null;

  const sortedStarts = [...shifts]
    .map((s) => s.start_time)
    .filter(Boolean)
    .sort();
  const sortedEnds = [...shifts]
    .map((s) => s.end_time)
    .filter(Boolean)
    .sort();

  const startDate = sortedStarts[0];
  const endDate = sortedEnds[sortedEnds.length - 1];
  if (!startDate) return null;

  const eventUrl = `${siteUrl}/events/${event.id}`;
  const locationName =
    event.location?.trim() || "EECS Building, University of Michigan";

  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    url: eventUrl,
    startDate,
    ...(endDate ? { endDate } : {}),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    description:
      event.description?.replace(/\s+/g, " ").trim() ||
      `${event.title} hosted by IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter at the University of Michigan.`,
    image: [`${siteUrl}/opengraph-image`],
    location: {
      "@type": "Place",
      name: locationName,
      address: {
        "@type": "PostalAddress",
        streetAddress: "1301 Beal Avenue, EECS Building",
        addressLocality: "Ann Arbor",
        addressRegion: "MI",
        postalCode: "48109",
        addressCountry: "US",
      },
    },
    organizer: {
      "@type": "EducationalOrganization",
      name: SITE_NAME,
      url: siteUrl,
    },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      url: eventUrl,
    },
  };
}
