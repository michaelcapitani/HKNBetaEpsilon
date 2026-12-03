import type {
  LeadershipEntry,
  LeadershipGroup,
  SponsorEntry,
  SponsorTier,
} from "./types";

export const LEADERSHIP_GROUP_META: {
  key: LeadershipGroup;
  eyebrow: string;
  title: string;
  shortLabel: string;
  tone: "blue" | "gold" | "scarlet";
  autoSorted: boolean;
}[] = [
  {
    key: "executive_board",
    eyebrow: "Chapter Governance",
    title: "Executive Board",
    shortLabel: "Executive Board",
    tone: "blue",
    autoSorted: false,
  },
  {
    key: "committee_chairs",
    eyebrow: "Operations & Programs",
    title: "Committee Chairs",
    shortLabel: "Committee Chairs",
    tone: "gold",
    autoSorted: true,
  },
  {
    key: "faculty_advisors",
    eyebrow: "Mentorship & Institutional Continuity",
    title: "Faculty & Chapter Advisors",
    shortLabel: "Advisors",
    tone: "scarlet",
    autoSorted: false,
  },
];

export const SPONSOR_TIER_META: {
  key: SponsorTier;
  label: string;
  border: string;
}[] = [
  { key: "platinum", label: "Platinum Partners", border: "#00629B" },
  { key: "gold", label: "Gold Partners", border: "#FFC72C" },
  { key: "silver", label: "Silver Partners", border: "#64748B" },
  { key: "bronze", label: "Bronze Partners", border: "#BA0C2F" },
];

export function isFacultyAdvisorTitle(roleTitle: string): boolean {
  return /\bfaculty\s+advisor\b/i.test(roleTitle.trim());
}

function compareText(a: string, b: string): number {
  return a.trim().localeCompare(b.trim(), undefined, {
    sensitivity: "base",
    numeric: true,
  });
}

/**
 * Returns leadership entries for a single group in their canonical display order:
 * - Committee Chairs: strictly alphabetical by committee/role title, then full name.
 * - Executive Board: manual sort_order, tie-broken alphabetically by full name.
 * - Faculty & Chapter Advisors: manual sort_order, with primary Faculty Advisor
 *   prioritized on ties, then alphabetical by role title and full name.
 */
export function sortLeadershipGroup(
  entries: readonly LeadershipEntry[],
  group: LeadershipGroup
): LeadershipEntry[] {
  const filtered = entries.filter((e) => e.role_group === group);

  if (group === "committee_chairs") {
    return [...filtered].sort(
      (a, b) =>
        compareText(a.role_title, b.role_title) ||
        compareText(a.full_name, b.full_name)
    );
  }

  if (group === "faculty_advisors") {
    return [...filtered].sort((a, b) => {
      if (a.sort_order !== b.sort_order) {
        return a.sort_order - b.sort_order;
      }
      const aFaculty = isFacultyAdvisorTitle(a.role_title) ? 0 : 1;
      const bFaculty = isFacultyAdvisorTitle(b.role_title) ? 0 : 1;
      if (aFaculty !== bFaculty) return aFaculty - bFaculty;
      return (
        compareText(a.role_title, b.role_title) ||
        compareText(a.full_name, b.full_name)
      );
    });
  }

  return [...filtered].sort(
    (a, b) =>
      a.sort_order - b.sort_order || compareText(a.full_name, b.full_name)
  );
}

/**
 * Returns sponsors for a single tier in canonical display order:
 * manual sort_order ascending, tie-broken alphabetically by company name.
 */
export function sortSponsorsInTier(
  sponsors: readonly SponsorEntry[],
  tier: SponsorTier
): SponsorEntry[] {
  return sponsors
    .filter((s) => s.tier === tier)
    .sort((a, b) => a.sort_order - b.sort_order || compareText(a.name, b.name));
}
