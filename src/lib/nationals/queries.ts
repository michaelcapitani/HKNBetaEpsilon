import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { EventType } from "@/lib/events/types";
import type {
  NationalsComplianceRow,
  NationalsElecteeRow,
  NationalsEventReportRow,
  NationalsHubData,
  NationalsMilestoneKey,
  NationalsOfficerRow,
  NationalsSemesterOption,
} from "./types";

export { NATIONALS_LINKS, NATIONALS_MILESTONES } from "./types";
export type {
  NationalsComplianceRow,
  NationalsElecteeRow,
  NationalsEventReportRow,
  NationalsHubData,
  NationalsMilestoneKey,
  NationalsOfficerRow,
  NationalsSemesterOption,
} from "./types";

export async function getNationalsHubData(
  requestedSemesterId?: string
): Promise<NationalsHubData> {
  const emptyCompliance: Record<NationalsMilestoneKey, NationalsComplianceRow> = {
    officer_report: { milestone_key: "officer_report", completed_at: null, notes: "" },
    induction_report: { milestone_key: "induction_report", completed_at: null, notes: "" },
    activity_reports: { milestone_key: "activity_reports", completed_at: null, notes: "" },
    annual_report: { milestone_key: "annual_report", completed_at: null, notes: "" },
  };

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      semesters: [],
      selectedSemesterId: "",
      selectedSemesterName: "All Semesters",
      events: [],
      electees: [],
      officers: [],
      compliance: emptyCompliance,
    };
  }

  const { data: semRows } = await supabase
    .from("semesters")
    .select("id, name, is_active")
    .order("start_date", { ascending: false });

  const semesters: NationalsSemesterOption[] = (
    (semRows ?? []) as Record<string, unknown>[]
  ).map((s) => ({
    id: String(s.id),
    name: String(s.name ?? ""),
    is_active: Boolean(s.is_active),
  }));

  const selected =
    semesters.find((s) => s.id === requestedSemesterId) ??
    semesters.find((s) => s.is_active) ??
    semesters[0] ??
    null;

  const selectedSemesterId = selected?.id ?? "";
  const selectedSemesterName = selected?.name ?? "All Semesters";

  let eventsQuery = supabase
    .from("events")
    .select(
      "id, title, description, location, event_type, nationals_reported_at, nationals_report_notes, shifts:event_shifts(id, start_time, end_time), registrations:event_registrations(shift_id, rsvp_status, attendance_status, profile:profiles!event_registrations_profile_id_fkey(membership_status, is_officer, is_advisor))"
    )
    .order("created_at", { ascending: false });

  if (selectedSemesterId) {
    eventsQuery = eventsQuery.eq("semester_id", selectedSemesterId);
  }

  const [eventsRes, electeesRes, officersRes, complianceRes] = await Promise.all([
    eventsQuery,
    supabase
      .from("profiles")
      .select(
        "id, full_name, email, uniqname, major, grad_term, electee_level, ieee_member_number, initiation_term"
      )
      .eq("membership_status", "electee")
      .order("full_name", { ascending: true }),
    supabase
      .from("leadership_entries")
      .select("id, full_name, role_title, role_group, email")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    selectedSemesterId
      ? supabase
          .from("nationals_compliance_checks")
          .select("milestone_key, completed_at, notes")
          .eq("semester_id", selectedSemesterId)
      : Promise.resolve({ data: [] }),
  ]);

  const nowMs = Date.now();
  const events: NationalsEventReportRow[] = (
    (eventsRes.data ?? []) as Record<string, unknown>[]
  ).map((e) => {
    const shifts = Array.isArray(e.shifts)
      ? (e.shifts as Array<{ id: string; start_time: string; end_time: string }>)
      : [];
    const shiftDurationHrs = new Map<string, number>();
    let earliestStart: string | null = null;
    let latestEnd: string | null = null;

    for (const s of shifts) {
      const startMs = new Date(s.start_time).getTime();
      const endMs = new Date(s.end_time).getTime();
      const hrs =
        Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs
          ? (endMs - startMs) / (1000 * 60 * 60)
          : 1;
      shiftDurationHrs.set(s.id, hrs);
      if (!earliestStart || s.start_time < earliestStart) {
        earliestStart = s.start_time;
      }
      if (!latestEnd || s.end_time > latestEnd) {
        latestEnd = s.end_time;
      }
    }

    const regs = Array.isArray(e.registrations)
      ? (e.registrations as Array<{
          shift_id: string;
          rsvp_status: string;
          attendance_status: string;
          profile:
            | {
                membership_status?: string;
                is_officer?: boolean;
                is_advisor?: boolean;
              }
            | Array<{
                membership_status?: string;
                is_officer?: boolean;
                is_advisor?: boolean;
              }>
            | null;
        }>)
      : [];

    let hknMembers = 0;
    let electees = 0;
    let guests = 0;
    let totalHours = 0;

    for (const r of regs) {
      // Count approved attendees; if event hasn't been graded yet, fall back to registered RSVPs
      const counted =
        r.attendance_status === "approved" ||
        (r.attendance_status === "pending" && r.rsvp_status === "registered");
      if (!counted) continue;

      const prof = Array.isArray(r.profile) ? r.profile[0] : r.profile;
      const status = prof?.membership_status ?? "umich_user";
      if (status === "electee") {
        electees += 1;
      } else if (
        status === "active_member" ||
        status === "inactive_member" ||
        status === "alumni" ||
        prof?.is_officer ||
        prof?.is_advisor
      ) {
        hknMembers += 1;
      } else {
        guests += 1;
      }
      totalHours += shiftDurationHrs.get(r.shift_id) ?? 1;
    }

    const daysSinceEvent =
      latestEnd && new Date(latestEnd).getTime() <= nowMs
        ? Math.floor((nowMs - new Date(latestEnd).getTime()) / (1000 * 60 * 60 * 24))
        : null;

    return {
      id: String(e.id),
      title: String(e.title ?? ""),
      description: String(e.description ?? ""),
      location: String(e.location ?? ""),
      event_type: String(e.event_type ?? "general") as EventType,
      start_time: earliestStart,
      end_time: latestEnd,
      shift_count: shifts.length,
      hkn_member_count: hknMembers,
      electee_count: electees,
      guest_count: guests,
      total_attendees: hknMembers + electees + guests,
      total_volunteer_hours: Math.round(totalHours * 10) / 10,
      nationals_reported_at: e.nationals_reported_at
        ? String(e.nationals_reported_at)
        : null,
      nationals_report_notes: String(e.nationals_report_notes ?? ""),
      days_since_event: daysSinceEvent,
    };
  });

  const electees: NationalsElecteeRow[] = (
    (electeesRes.data ?? []) as Record<string, unknown>[]
  ).map((p) => ({
    id: String(p.id),
    full_name: String(p.full_name ?? ""),
    email: String(p.email ?? ""),
    uniqname: p.uniqname ? String(p.uniqname) : null,
    major: p.major ? String(p.major) : null,
    grad_term: p.grad_term ? String(p.grad_term) : null,
    electee_level: p.electee_level ? String(p.electee_level) : null,
    ieee_member_number: p.ieee_member_number
      ? String(p.ieee_member_number)
      : null,
    initiation_term: p.initiation_term ? String(p.initiation_term) : null,
  }));

  const officers: NationalsOfficerRow[] = (
    (officersRes.data ?? []) as Record<string, unknown>[]
  ).map((o) => ({
    id: String(o.id),
    full_name: String(o.full_name ?? ""),
    role_title: String(o.role_title ?? ""),
    role_group: String(o.role_group ?? ""),
    email: String(o.email ?? ""),
  }));

  const compliance = { ...emptyCompliance };
  for (const row of (complianceRes.data ?? []) as Record<string, unknown>[]) {
    const key = String(row.milestone_key) as NationalsMilestoneKey;
    if (key in compliance) {
      compliance[key] = {
        milestone_key: key,
        completed_at: row.completed_at ? String(row.completed_at) : null,
        notes: String(row.notes ?? ""),
      };
    }
  }

  return {
    semesters,
    selectedSemesterId,
    selectedSemesterName,
    events,
    electees,
    officers,
    compliance,
  };
}
