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

export interface LeadershipSubgroup {
  label: string;
  sharedEmail: string | null;
  members: LeadershipEntry[];
}

/**
 * Extracts a clean committee name from a chair's role title so co-chairs and
 * committee officers group together (e.g. "Corporate Relations Co-Chair" -> "Corporate Relations").
 */
export function extractCommitteeName(roleTitle: string): string {
  const cleaned = roleTitle
    .trim()
    .replace(
      /\s*(committee\s+)?(co-?chairs?|chairs?|directors?|leads?|managers?|coordinators?|officers?|heads?)\s*$/i,
      ""
    )
    .trim();
  return cleaned || roleTitle.trim();
}

/**
 * Finds the shared email address when 2 or more members in a group share the
 * exact same email (case-insensitive), allowing the UI to display it once in
 * the group header rather than repeating it on every card.
 */
export function findSharedGroupEmail(
  entries: readonly LeadershipEntry[]
): string | null {
  const counts = new Map<string, { display: string; count: number }>();
  for (const entry of entries) {
    const raw = entry.email?.trim();
    if (!raw) continue;
    const key = raw.toLowerCase();
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, { display: raw, count: 1 });
    }
  }

  let best: { display: string; count: number } | null = null;
  for (const candidate of counts.values()) {
    if (candidate.count >= 2 && (!best || candidate.count > best.count)) {
      best = candidate;
    }
  }
  return best?.display ?? null;
}

/**
 * Groups sorted committee chair entries by committee name, hoisting any shared
 * committee email into the subgroup header.
 */
export function groupCommitteeChairs(
  entries: readonly LeadershipEntry[]
): LeadershipSubgroup[] {
  const sorted = sortLeadershipGroup(entries, "committee_chairs");
  const buckets = new Map<string, { label: string; members: LeadershipEntry[] }>();

  for (const entry of sorted) {
    const label = extractCommitteeName(entry.role_title);
    const key = label.toLowerCase();
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.members.push(entry);
    } else {
      buckets.set(key, { label, members: [entry] });
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => compareText(a.label, b.label))
    .map((b) => ({
      label: b.label,
      sharedEmail: findSharedGroupEmail(b.members),
      members: b.members,
    }));
}

/**
 * Groups Faculty & Chapter Advisors into Faculty Advisor(s) and Chapter Advisors
 * when both exist, hoisting any shared advisor list email into the group header.
 */
export function groupAdvisors(
  entries: readonly LeadershipEntry[]
): LeadershipSubgroup[] {
  const sorted = sortLeadershipGroup(entries, "faculty_advisors");
  const faculty = sorted.filter((e) => isFacultyAdvisorTitle(e.role_title));
  const chapter = sorted.filter((e) => !isFacultyAdvisorTitle(e.role_title));

  const groups: LeadershipSubgroup[] = [];
  if (faculty.length > 0) {
    groups.push({
      label: faculty.length === 1 ? "Faculty Advisor" : "Faculty Advisors",
      sharedEmail: findSharedGroupEmail(faculty),
      members: faculty,
    });
  }
  if (chapter.length > 0) {
    groups.push({
      label: chapter.length === 1 ? "Chapter Advisor" : "Chapter Advisors",
      sharedEmail: findSharedGroupEmail(chapter),
      members: chapter,
    });
  }
  return groups;
}
