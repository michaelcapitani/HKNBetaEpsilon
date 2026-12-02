import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  AdhocCreditRow,
  ManualCheckRow,
  MemberProgressRow,
  ProgressEventEntry,
  RequirementCategoryRow,
  RequirementTrack,
  SemesterRow,
} from "./types";
import { computeMemberProgress } from "./engine";

export async function loadSemesters(): Promise<SemesterRow[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("semesters")
    .select("id, slug, name, starts_on, ends_on, is_active")
    .order("is_active", { ascending: false })
    .order("starts_on", { ascending: false });

  return (data ?? []) as SemesterRow[];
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

  const { data: catRows } = await supabase
    .from("requirement_categories")
    .select("*")
    .eq("semester_id", options.semesterId)
    .eq("track", options.track)
    .order("sort_order", { ascending: true });

  const categories = (catRows ?? []) as RequirementCategoryRow[];

  let targetProfiles: MemberProgressRow["profile"][] = [];
  if (options.singleProfile) {
    targetProfiles = [options.singleProfile];
  } else {
    const statusFilter =
      options.track === "electee" ? ["electee"] : ["active_member", "inactive_member"];
    const { data: profRows } = await supabase
      .from("profiles")
      .select("id, full_name, email, uniqname, membership_status")
      .in("membership_status", statusFilter)
      .order("full_name", { ascending: true });

    targetProfiles = (profRows ?? []) as MemberProgressRow["profile"][];
  }

  if (targetProfiles.length === 0) {
    return { categories, rows: [] };
  }

  const profileIds = targetProfiles.map((p) => p.id);

  const [{ data: regRows }, { data: checkRows }, { data: adhocRows }] =
    await Promise.all([
      supabase
        .from("event_registrations")
        .select(
          "id, profile_id, event_id, rsvp_status, attendance_status, credits_awarded, events!inner(id, title, semester_id, requirement_category_id, default_credit_value), event_shifts!inner(id, label, start_time, credit_override)"
        )
        .in("profile_id", profileIds)
        .eq("events.semester_id", options.semesterId),
      supabase
        .from("manual_requirement_checks")
        .select("*")
        .eq("semester_id", options.semesterId)
        .in("profile_id", profileIds),
      supabase
        .from("adhoc_credits")
        .select("*")
        .eq("semester_id", options.semesterId)
        .in("profile_id", profileIds)
        .order("created_at", { ascending: false }),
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
            default_credit_value: number;
          }
        | Array<{
            id: string;
            title: string;
            semester_id: string | null;
            requirement_category_id: string | null;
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
      rsvp_status: row.rsvp_status,
      attendance_status: row.attendance_status,
      effective_credits: Number(effective),
    };
  });

  const checks = (checkRows ?? []) as ManualCheckRow[];
  const adhoc = (adhocRows ?? []) as AdhocCreditRow[];

  const rows = targetProfiles.map((prof) =>
    computeMemberProgress(prof, categories, eventEntries, checks, adhoc)
  );

  return { categories, rows };
}
