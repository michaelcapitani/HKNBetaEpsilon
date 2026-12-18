import type {
  AdhocCreditRow,
  CategoryProgressSummary,
  ManualCheckRow,
  MemberProgressRow,
  ProgressEventEntry,
  RequirementCategoryRow,
  RequirementSubmissionRow,
} from "./types";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function collectDescendantSlugs(
  parentSlug: string,
  allCategories: readonly RequirementCategoryRow[]
): Set<string> {
  const result = new Set<string>([parentSlug]);
  let added = true;
  while (added) {
    added = false;
    for (const cat of allCategories) {
      if (cat.parent_slug && result.has(cat.parent_slug) && !result.has(cat.slug)) {
        result.add(cat.slug);
        added = true;
      }
    }
  }
  return result;
}

function getEntrySlugs(entry: ProgressEventEntry): string[] {
  const slugs = new Set<string>();
  if (entry.requirement_category_slug) {
    slugs.add(entry.requirement_category_slug);
  }
  if (Array.isArray(entry.requirement_category_slugs)) {
    for (const s of entry.requirement_category_slugs) {
      if (s) slugs.add(s);
    }
  }
  return Array.from(slugs);
}

export function computeMemberProgress(
  profile: MemberProgressRow["profile"],
  categories: readonly RequirementCategoryRow[],
  eventEntries: readonly ProgressEventEntry[],
  manualChecks: readonly ManualCheckRow[],
  adhocCredits: readonly AdhocCreditRow[],
  submissions: readonly RequirementSubmissionRow[] = [],
  allSemesterCategories: readonly RequirementCategoryRow[] = categories
): MemberProgressRow {
  const summaries: CategoryProgressSummary[] = categories.map((category) => {
    const target = Number(category.target_value ?? 0);
    const matchingSlugs = collectDescendantSlugs(
      category.slug,
      allSemesterCategories
    );

    const check = manualChecks.find(
      (c) =>
        c.profile_id === profile.id &&
        c.requirement_category_id === category.id &&
        c.completed
    );

    const catAdhoc = adhocCredits.filter(
      (a) =>
        a.profile_id === profile.id &&
        a.requirement_category_id === category.id
    );

    const seenRegIds = new Set<string>();
    const catEvents = eventEntries.filter((e) => {
      if (e.profile_id !== profile.id) return false;
      const entrySlugs = getEntrySlugs(e);
      const matches =
        e.requirement_category_id === category.id ||
        entrySlugs.some((slug) => matchingSlugs.has(slug));
      if (!matches) return false;
      if (seenRegIds.has(e.registration_id)) return false;
      seenRegIds.add(e.registration_id);
      return true;
    });

    const approvedEvents = catEvents.filter(
      (e) => e.attendance_status === "approved"
    );
    const projectedEvents = catEvents.filter(
      (e) =>
        e.rsvp_status === "registered" && e.attendance_status === "pending"
    );
    const waitlistedEvents = catEvents.filter(
      (e) => e.rsvp_status === "waitlisted" && e.attendance_status === "pending"
    );

    const adhocSum = catAdhoc.reduce((sum, a) => sum + Number(a.credits), 0);
    const approvedEventsSum = approvedEvents.reduce(
      (sum, e) => sum + Number(e.effective_credits),
      0
    );
    const projectedEventsSum = projectedEvents.reduce(
      (sum, e) => sum + Number(e.effective_credits),
      0
    );

    const approved =
      category.unit === "checklist"
        ? check
          ? Math.max(target, 1)
          : round2(approvedEventsSum + adhocSum)
        : round2(approvedEventsSum + adhocSum + (check ? target : 0));

    const projected =
      category.unit === "checklist" ? 0 : round2(projectedEventsSum);

    const isComplete = approved >= target;
    const isProjectedComplete = approved + projected >= target;

    const submission =
      submissions.find(
        (s) =>
          s.profile_id === profile.id &&
          s.requirement_category_id === category.id
      ) ?? null;

    return {
      category,
      approved,
      projected,
      target,
      isComplete,
      isProjectedComplete,
      manualChecked: Boolean(check),
      approvedEvents,
      projectedEvents,
      waitlistedEvents,
      adhocEntries: catAdhoc,
      submission,
    };
  });

  const completedCount = summaries.filter((s) => s.isComplete).length;
  const totalCategories = summaries.length;
  const allComplete = totalCategories > 0 && completedCount === totalCategories;
  const allProjectedComplete =
    totalCategories > 0 && summaries.every((s) => s.isProjectedComplete);

  return {
    profile,
    categories: summaries,
    completedCount,
    totalCategories,
    allComplete,
    allProjectedComplete,
  };
}

function escapeCsvCell(value: string | number): string {
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildProgressMatrixCsv(
  rows: readonly MemberProgressRow[],
  categories: readonly RequirementCategoryRow[]
): string {
  const headers: string[] = [
    "Full Name",
    "Email",
    "Status",
    "Overall Standing",
    "Completed Categories",
  ];

  for (const cat of categories) {
    headers.push(`${cat.name} (Approved)`);
    headers.push(`${cat.name} (Projected)`);
    headers.push(`${cat.name} (Target)`);
  }

  const lines: string[] = [headers.map(escapeCsvCell).join(",")];

  for (const row of rows) {
    const standing = row.allComplete
      ? "Complete"
      : row.allProjectedComplete
        ? "On Track"
        : "In Progress";

    const cells: Array<string | number> = [
      row.profile.full_name || row.profile.uniqname || row.profile.email,
      row.profile.email,
      row.profile.membership_status,
      standing,
      `${row.completedCount}/${row.totalCategories}`,
    ];

    for (const cat of categories) {
      const summary = row.categories.find((c) => c.category.id === cat.id);
      cells.push(summary?.approved ?? 0);
      cells.push(summary?.projected ?? 0);
      cells.push(summary?.target ?? cat.target_value);
    }

    lines.push(cells.map(escapeCsvCell).join(","));
  }

  return `${lines.join("\r\n")}\r\n`;
}
