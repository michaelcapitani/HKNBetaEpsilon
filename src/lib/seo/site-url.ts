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
  { path: "/services", changeFrequency: "monthly" as const, priority: 0.9 },
  { path: "/tutoring", changeFrequency: "weekly" as const, priority: 0.9 },
  { path: "/db-cafe", changeFrequency: "weekly" as const, priority: 0.85 },
  { path: "/requirements", changeFrequency: "monthly" as const, priority: 0.9 },
  {
    path: "/requirements/invitation",
    changeFrequency: "monthly" as const,
    priority: 0.8,
  },
  {
    path: "/requirements/electing",
    changeFrequency: "monthly" as const,
    priority: 0.8,
  },
  {
    path: "/requirements/active-member",
    changeFrequency: "monthly" as const,
    priority: 0.8,
  },
  { path: "/events", changeFrequency: "daily" as const, priority: 0.85 },
  { path: "/leadership", changeFrequency: "monthly" as const, priority: 0.8 },
  { path: "/awards", changeFrequency: "monthly" as const, priority: 0.85 },
  { path: "/companies", changeFrequency: "monthly" as const, priority: 0.85 },
  { path: "/documents", changeFrequency: "monthly" as const, priority: 0.7 },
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
