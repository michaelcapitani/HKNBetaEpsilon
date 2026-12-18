import {
  createPublicSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import {
  awardTrackKey,
  isAwardTrack,
  resolveMemberProgressTrack,
  type AdhocCreditRow,
  type AwardTrackRow,
  type BaseRequirementTrack,
  type ManualCheckRow,
  type MemberAwardProgress,
  type MemberProgressRow,
  type ProgressEventEntry,
  type RequirementCategoryRow,
  type RequirementSubmissionRow,
  type RequirementTrack,
  type SemesterRow,
} from "./types";
import { computeMemberProgress } from "./engine";

export async function loadSemesters(): Promise<SemesterRow[]> {
  const supabase = createPublicSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("semesters")
    .select("id, slug, name, starts_on, ends_on, is_active")
    .order("is_active", { ascending: false })
    .order("starts_on", { ascending: false });

  return (data ?? []) as SemesterRow[];
}

const AWARD_TRACK_COLUMNS =
  "id, semester_id, slug, name, description, applies_to_tracks, requires_base_completion, sort_order";
const REQUIREMENT_CATEGORY_COLUMNS =
  "id, semester_id, track, slug, name, description, unit, target_value, sort_order, requires_pdf_upload, parent_slug, feature_hook";
const MANUAL_CHECK_COLUMNS =
  "id, semester_id, requirement_category_id, profile_id, completed, notes, completed_at";
const ADHOC_CREDIT_COLUMNS =
  "id, semester_id, requirement_category_id, profile_id, credits, reason, created_at";
const SUBMISSION_COLUMNS =
  "id, semester_id, requirement_category_id, profile_id, storage_path, file_name, file_size_bytes, submitted_at, updated_at";

export async function loadAwardTracks(
  semesterId?: string
): Promise<AwardTrackRow[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  let query = supabase
    .from("award_tracks")
    .select(AWARD_TRACK_COLUMNS)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (semesterId) {
    query = query.eq("semester_id", semesterId);
  }

  const { data, error } = await query;
  if (error || !data) return [];
  return data as AwardTrackRow[];
}

export async function loadTrackProgressMatrix(options: {
  semesterId: string;
  track: RequirementTrack;
  singleProfile?: MemberProgressRow["profile"];
}): Promise<{
  categories: RequirementCategoryRow[];
  rows: MemberProgressRow[];
}> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { categories: [], rows: [] };

  let allSemCatRows: RequirementCategoryRow[] | null = null;
  let awardTrackMeta: AwardTrackRow | null = null;
  let targetProfiles: MemberProgressRow["profile"][] = [];

  if (!options.singleProfile && !isAwardTrack(options.track)) {
    const profQuery =
      options.track === "electee_undergrad" || options.track === "electee_grad"
        ? supabase
            .from("profiles")
            .select(
              "id, full_name, email, uniqname, membership_status, electee_level"
            )
            .eq("membership_status", "electee")
            .order("full_name", { ascending: true })
        : supabase
            .from("profiles")
            .select(
              "id, full_name, email, uniqname, membership_status, electee_level"
            )
            .in("membership_status", ["active_member", "inactive_member"])
            .order("full_name", { ascending: true });

    const [{ data: catRows }, { data: profRows }] = await Promise.all([
      supabase
        .from("requirement_categories")
        .select(REQUIREMENT_CATEGORY_COLUMNS)
        .eq("semester_id", options.semesterId)
        .order("sort_order", { ascending: true }),
      profQuery,
    ]);

    allSemCatRows = (catRows ?? []) as RequirementCategoryRow[];
    const loadedProfiles = (profRows ?? []) as MemberProgressRow["profile"][];
    targetProfiles =
      options.track === "electee_undergrad" || options.track === "electee_grad"
        ? loadedProfiles.filter((p) => {
            const level = p.electee_level === "grad" ? "grad" : "undergrad";
            return options.track === "electee_grad"
              ? level === "grad"
              : level === "undergrad";
          })
        : loadedProfiles;
  } else {
    const { data: catRows } = await supabase
      .from("requirement_categories")
      .select(REQUIREMENT_CATEGORY_COLUMNS)
      .eq("semester_id", options.semesterId)
      .order("sort_order", { ascending: true });
    allSemCatRows = (catRows ?? []) as RequirementCategoryRow[];

    if (isAwardTrack(options.track)) {
      const slug = options.track.slice("award:".length);
      const tracks = await loadAwardTracks(options.semesterId);
      awardTrackMeta = tracks.find((t) => t.slug === slug) ?? null;
    }

    if (options.singleProfile) {
      targetProfiles = [options.singleProfile];
    } else if (isAwardTrack(options.track)) {
      const appliesTo = new Set<BaseRequirementTrack>(
        awardTrackMeta?.applies_to_tracks ?? [
          "electee_undergrad",
          "electee_grad",
          "active_member",
        ]
      );
      const { data: profRows } = await supabase
        .from("profiles")
        .select(
          "id, full_name, email, uniqname, membership_status, electee_level"
        )
        .in("membership_status", ["electee", "active_member", "inactive_member"])
        .order("full_name", { ascending: true });

      targetProfiles = (
        (profRows ?? []) as MemberProgressRow["profile"][]
      ).filter((p) => appliesTo.has(resolveMemberProgressTrack(p)));
    }
  }

  const allSemCategories = allSemCatRows ?? [];
  const categorySlugById = new Map(
    allSemCategories.map((c) => [c.id, c.slug])
  );
  const categories = allSemCategories.filter((c) => c.track === options.track);

  if (targetProfiles.length === 0) {
    return { categories, rows: [] };
  }

  const profileIds = targetProfiles.map((p) => p.id);

  const [
    { data: regRows },
    { data: checkRows },
    { data: adhocRows },
    { data: submissionRows },
  ] = await Promise.all([
    supabase
      .from("event_registrations")
      .select(
        "id, profile_id, event_id, rsvp_status, attendance_status, credits_awarded, events!inner(id, title, semester_id, requirement_category_id, requirement_category_slugs, default_credit_value), event_shifts!inner(id, label, start_time, credit_override)"
      )
      .in("profile_id", profileIds)
      .eq("events.semester_id", options.semesterId),
    supabase
      .from("manual_requirement_checks")
      .select(MANUAL_CHECK_COLUMNS)
      .eq("semester_id", options.semesterId)
      .in("profile_id", profileIds),
    supabase
      .from("adhoc_credits")
      .select(ADHOC_CREDIT_COLUMNS)
      .eq("semester_id", options.semesterId)
      .in("profile_id", profileIds)
      .order("created_at", { ascending: false }),
    supabase
      .from("requirement_submissions")
      .select(SUBMISSION_COLUMNS)
      .eq("semester_id", options.semesterId)
      .in("profile_id", profileIds),
  ]);

  const eventEntries: ProgressEventEntry[] = (
    (regRows ?? []) as unknown as Array<{
      id: string;
      profile_id: string;
      event_id: string;
      rsvp_status: ProgressEventEntry["rsvp_status"];
      attendance_status: ProgressEventEntry["attendance_status"];
      credits_awarded: number | null;
      events:
        | {
            id: string;
            title: string;
            semester_id: string | null;
            requirement_category_id: string | null;
            requirement_category_slugs?: string[] | null;
            default_credit_value: number;
          }
        | Array<{
            id: string;
            title: string;
            semester_id: string | null;
            requirement_category_id: string | null;
            requirement_category_slugs?: string[] | null;
            default_credit_value: number;
          }>;
      event_shifts:
        | {
            id: string;
            label: string;
            start_time: string;
            credit_override: number | null;
          }
        | Array<{
            id: string;
            label: string;
            start_time: string;
            credit_override: number | null;
          }>;
    }>
  ).map((row) => {
    const evt = Array.isArray(row.events) ? row.events[0] : row.events;
    const shift = Array.isArray(row.event_shifts)
      ? row.event_shifts[0]
      : row.event_shifts;
    const effective =
      row.credits_awarded ??
      shift?.credit_override ??
      evt?.default_credit_value ??
      1;
    return {
      registration_id: row.id,
      profile_id: row.profile_id,
      event_id: row.event_id,
      event_title: evt?.title ?? "Chapter Event",
      shift_label: shift?.label ?? "Main Session",
      start_time: shift?.start_time ?? "",
      semester_id: evt?.semester_id ?? null,
      requirement_category_id: evt?.requirement_category_id ?? null,
      requirement_category_slug: evt?.requirement_category_id
        ? (categorySlugById.get(evt.requirement_category_id) ?? null)
        : null,
      requirement_category_slugs: Array.isArray(evt?.requirement_category_slugs)
        ? evt.requirement_category_slugs
        : [],
      rsvp_status: row.rsvp_status,
      attendance_status: row.attendance_status,
      effective_credits: Number(effective),
    };
  });

  const checks = (checkRows ?? []) as ManualCheckRow[];
  const adhoc = (adhocRows ?? []) as AdhocCreditRow[];
  const submissions = (submissionRows ?? []) as RequirementSubmissionRow[];

  const rows = targetProfiles.map((prof) => {
    const row = computeMemberProgress(
      prof,
      categories,
      eventEntries,
      checks,
      adhoc,
      submissions,
      allSemCategories
    );

    if (awardTrackMeta?.requires_base_completion) {
      const baseTrack = resolveMemberProgressTrack(prof);
      const baseCats = allSemCategories.filter((c) => c.track === baseTrack);
      const baseRow = computeMemberProgress(
        prof,
        baseCats,
        eventEntries,
        checks,
        adhoc,
        submissions,
        allSemCategories
      );
      return {
        ...row,
        baseComplete: baseRow.allComplete,
        allComplete: baseRow.allComplete && row.allComplete,
        allProjectedComplete:
          baseRow.allProjectedComplete && row.allProjectedComplete,
      };
    }

    return row;
  });

  return { categories, rows };
}

export async function loadMemberSemesterProgress(options: {
  semesterId: string;
  baseTrack: BaseRequirementTrack;
  profile: MemberProgressRow["profile"];
}): Promise<{
  progress: MemberProgressRow | null;
  awardTracksProgress: MemberAwardProgress[];
}> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { progress: null, awardTracksProgress: [] };

  const [
    { data: allSemCatRows },
    { data: allAwardRows },
    { data: regRows },
    { data: checkRows },
    { data: adhocRows },
    { data: submissionRows },
  ] = await Promise.all([
    supabase
      .from("requirement_categories")
      .select(REQUIREMENT_CATEGORY_COLUMNS)
      .eq("semester_id", options.semesterId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("award_tracks")
      .select(AWARD_TRACK_COLUMNS)
      .eq("semester_id", options.semesterId)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("event_registrations")
      .select(
        "id, profile_id, event_id, rsvp_status, attendance_status, credits_awarded, events!inner(id, title, semester_id, requirement_category_id, requirement_category_slugs, default_credit_value), event_shifts!inner(id, label, start_time, credit_override)"
      )
      .eq("profile_id", options.profile.id)
      .eq("events.semester_id", options.semesterId),
    supabase
      .from("manual_requirement_checks")
      .select(MANUAL_CHECK_COLUMNS)
      .eq("semester_id", options.semesterId)
      .eq("profile_id", options.profile.id),
    supabase
      .from("adhoc_credits")
      .select(ADHOC_CREDIT_COLUMNS)
      .eq("semester_id", options.semesterId)
      .eq("profile_id", options.profile.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("requirement_submissions")
      .select(SUBMISSION_COLUMNS)
      .eq("semester_id", options.semesterId)
      .eq("profile_id", options.profile.id),
  ]);

  const allSemCategories = (allSemCatRows ?? []) as RequirementCategoryRow[];
  const categorySlugById = new Map(
    allSemCategories.map((c) => [c.id, c.slug])
  );

  const eventEntries: ProgressEventEntry[] = (
    (regRows ?? []) as unknown as Array<{
      id: string;
      profile_id: string;
      event_id: string;
      rsvp_status: ProgressEventEntry["rsvp_status"];
      attendance_status: ProgressEventEntry["attendance_status"];
      credits_awarded: number | null;
      events:
        | {
            id: string;
            title: string;
            semester_id: string | null;
            requirement_category_id: string | null;
            requirement_category_slugs?: string[] | null;
            default_credit_value: number;
          }
        | Array<{
            id: string;
            title: string;
            semester_id: string | null;
            requirement_category_id: string | null;
            requirement_category_slugs?: string[] | null;
            default_credit_value: number;
          }>;
      event_shifts:
        | {
            id: string;
            label: string;
            start_time: string;
            credit_override: number | null;
          }
        | Array<{
            id: string;
            label: string;
            start_time: string;
            credit_override: number | null;
          }>;
    }>
  ).map((row) => {
    const evt = Array.isArray(row.events) ? row.events[0] : row.events;
    const shift = Array.isArray(row.event_shifts)
      ? row.event_shifts[0]
      : row.event_shifts;
    const effective =
      row.credits_awarded ??
      shift?.credit_override ??
      evt?.default_credit_value ??
      1;
    return {
      registration_id: row.id,
      profile_id: row.profile_id,
      event_id: row.event_id,
      event_title: evt?.title ?? "Chapter Event",
      shift_label: shift?.label ?? "Main Session",
      start_time: shift?.start_time ?? "",
      semester_id: evt?.semester_id ?? null,
      requirement_category_id: evt?.requirement_category_id ?? null,
      requirement_category_slug: evt?.requirement_category_id
        ? (categorySlugById.get(evt.requirement_category_id) ?? null)
        : null,
      requirement_category_slugs: Array.isArray(evt?.requirement_category_slugs)
        ? evt.requirement_category_slugs
        : [],
      rsvp_status: row.rsvp_status,
      attendance_status: row.attendance_status,
      effective_credits: Number(effective),
    };
  });

  const checks = (checkRows ?? []) as ManualCheckRow[];
  const adhoc = (adhocRows ?? []) as AdhocCreditRow[];
  const submissions = (submissionRows ?? []) as RequirementSubmissionRow[];

  const baseCategories = allSemCategories.filter(
    (c) => c.track === options.baseTrack
  );
  const baseProgress = computeMemberProgress(
    options.profile,
    baseCategories,
    eventEntries,
    checks,
    adhoc,
    submissions,
    allSemCategories
  );

  const allAwards = (allAwardRows ?? []) as AwardTrackRow[];
  const applicableAwards = allAwards.filter((a) =>
    a.applies_to_tracks.includes(options.baseTrack)
  );

  const awardTracksProgress: MemberAwardProgress[] = applicableAwards.map(
    (award) => {
      const awardCats = allSemCategories.filter(
        (c) => c.track === awardTrackKey(award.slug)
      );
      const rawAwardRow = computeMemberProgress(
        options.profile,
        awardCats,
        eventEntries,
        checks,
        adhoc,
        submissions,
        allSemCategories
      );

      const baseComplete = baseProgress.allComplete;
      const baseProjectedComplete = baseProgress.allProjectedComplete;
      const extraComplete =
        rawAwardRow.totalCategories === 0
          ? true
          : rawAwardRow.completedCount === rawAwardRow.totalCategories;
      const extraProjected =
        rawAwardRow.totalCategories === 0
          ? true
          : rawAwardRow.categories.every((c) => c.isProjectedComplete);

      const earned = award.requires_base_completion
        ? baseComplete && extraComplete
        : extraComplete;
      const onTrack = award.requires_base_completion
        ? baseProjectedComplete && extraProjected
        : extraProjected;

      const progressRow: MemberProgressRow = award.requires_base_completion
        ? {
            ...rawAwardRow,
            baseComplete,
            allComplete: baseComplete && rawAwardRow.allComplete,
            allProjectedComplete:
              baseProjectedComplete && rawAwardRow.allProjectedComplete,
          }
        : rawAwardRow;

      return {
        award,
        progress: progressRow,
        baseComplete,
        baseProjectedComplete,
        earned,
        onTrack,
      };
    }
  );

  return { progress: baseProgress, awardTracksProgress };
}

export async function loadMemberAwardTracksProgress(options: {
  semesterId: string;
  baseTrack: BaseRequirementTrack;
  baseProgress: MemberProgressRow | null;
  profile: MemberProgressRow["profile"];
}): Promise<MemberAwardProgress[]> {
  const allAwards = await loadAwardTracks(options.semesterId);
  const applicable = allAwards.filter((a) =>
    a.applies_to_tracks.includes(options.baseTrack)
  );
  if (applicable.length === 0) return [];

  const settled = await Promise.all(
    applicable.map(async (award): Promise<MemberAwardProgress | null> => {
      const { rows } = await loadTrackProgressMatrix({
        semesterId: options.semesterId,
        track: awardTrackKey(award.slug),
        singleProfile: options.profile,
      });
      const progress = rows[0];
      if (!progress) return null;

      const baseComplete = options.baseProgress?.allComplete ?? false;
      const baseProjectedComplete =
        options.baseProgress?.allProjectedComplete ?? false;
      const extraComplete =
        progress.totalCategories === 0
          ? true
          : progress.completedCount === progress.totalCategories;
      const extraProjected =
        progress.totalCategories === 0
          ? true
          : progress.categories.every((c) => c.isProjectedComplete);

      const earned = award.requires_base_completion
        ? baseComplete && extraComplete
        : extraComplete;
      const onTrack = award.requires_base_completion
        ? baseProjectedComplete && extraProjected
        : extraProjected;

      return {
        award,
        progress,
        baseComplete,
        baseProjectedComplete,
        earned,
        onTrack,
      };
    })
  );

  return settled.filter((r): r is MemberAwardProgress => r !== null);
}
