"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  EVENT_TYPE_LABELS,
  VISIBILITY_LABELS,
  type EventType,
  type EventVisibility,
  type EventWithShifts,
} from "@/lib/events/types";
import { DEFAULT_TUTORING_LOCATION } from "@/lib/events/tutoring-shared";
import { formatShiftTimeRange } from "@/lib/events/calendar";
import type { RequirementFeatureHook } from "@/lib/progress/types";
import {
  createEventWithShiftsAction,
  deleteEventAction,
  updateEventWithShiftsAction,
  type ShiftInput,
} from "@/app/admin/events/actions";

interface SemesterOption {
  id: string;
  name: string;
  is_active: boolean;
}

export interface RequirementGroupOption {
  slug: string;
  label: string;
  tracks: string[];
  parent_slug: string | null;
  feature_hook: RequirementFeatureHook | null;
}

export interface EventAttendanceStats {
  registeredCount: number;
  checkedInCount: number;
  turnoutPercent: number | null;
  waitlistedCount: number;
  totalCreditsAwarded: number;
}

interface EventsAdminConsoleProps {
  events: EventWithShifts[];
  semesters: SemesterOption[];
  requirementGroups: RequirementGroupOption[];
  categorySlugById: Record<string, string>;
  attendanceStatsByEventId?: Record<string, EventAttendanceStats>;
}

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultShift(): ShiftInput {
  const start = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  return {
    label: "Main Session",
    start_time: toLocalInput(start),
    end_time: toLocalInput(end),
    capacity: "25",
    credit_override: "",
  };
}

const TUTORING_DEFAULT_TITLE = "IEEE-HKN Advising & Peer Tutoring";
const TUTORING_DEFAULT_DESCRIPTION =
  "Drop-in IEEE-HKN Advising & Peer Tutoring in the EECS Atrium. Stop by for help with EECS coursework (EECS 183, 200-, 300-level and beyond) or for advice on classes, research, internships, grad school, and careers from experienced IEEE-HKN members. No sign-up needed.";

/** 1.0 credit per hour of shift duration, rounded to 2 decimals. */
function shiftCreditHours(start: string, end: string): number | null {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return null;
  return Math.round(((e - s) / 3_600_000) * 100) / 100;
}

/** Returns default credits (first valid shift) and shifts with per-shift overrides when durations differ. */
function syncTutoringCredits(rows: ShiftInput[]): {
  defaultCredits: string | null;
  rows: ShiftInput[];
} {
  const hours = rows.map((r) => shiftCreditHours(r.start_time, r.end_time));
  const base = hours.find((h) => h !== null) ?? null;
  if (base === null) return { defaultCredits: null, rows };
  return {
    defaultCredits: base.toFixed(2).replace(/0$/, ""),
    rows: rows.map((r, i) => {
      const h = hours[i];
      return {
        ...r,
        credit_override:
          h === null || h === base ? "" : h.toFixed(2).replace(/0$/, ""),
      };
    }),
  };
}

const WEEKDAY_LABELS = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
  { day: 0, label: "Sun" },
];

export function EventsAdminConsole({
  events,
  semesters,
  requirementGroups,
  categorySlugById,
  attendanceStatsByEventId = {},
}: EventsAdminConsoleProps) {
  const router = useRouter();
  const activeSemesterId =
    semesters.find((s) => s.is_active)?.id ?? semesters[0]?.id ?? "";

  const [formOpen, setFormOpen] = React.useState(events.length === 0);
  const [editingEventId, setEditingEventId] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [eventType, setEventType] = React.useState<EventType>("service");
  const [visibility, setVisibility] = React.useState<EventVisibility>("public");
  const [semesterId, setSemesterId] = React.useState(activeSemesterId);
  const [selectedSlugs, setSelectedSlugs] = React.useState<string[]>(() =>
    requirementGroups.some((g) => g.slug === "service") ? ["service"] : []
  );
  const [defaultCredits, setDefaultCredits] = React.useState("1.0");
  const [qrEnabled, setQrEnabled] = React.useState(true);
  const [expectedRevenue, setExpectedRevenue] = React.useState("");
  const [expectedCost, setExpectedCost] = React.useState("");
  const [shifts, setShifts] = React.useState<ShiftInput[]>([defaultShift()]);

  // Recurring weekly shift generator
  const [showRecurring, setShowRecurring] = React.useState(false);
  const [recStartDate, setRecStartDate] = React.useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [recStartTime, setRecStartTime] = React.useState("14:00");
  const [recEndTime, setRecEndTime] = React.useState("16:00");
  const [recWeeks, setRecWeeks] = React.useState("4");
  const [recCapacity, setRecCapacity] = React.useState("4");
  const [recDays, setRecDays] = React.useState<number[]>([2, 4]);

  // Event list filters
  const [listTab, setListTab] = React.useState<"upcoming" | "past" | "all">(
    "upcoming"
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const [nowMs] = React.useState(() => Date.now());

  function resetForm() {
    setEditingEventId(null);
    setTitle("");
    setLocation("");
    setDescription("");
    setEventType("service");
    setVisibility("public");
    setSemesterId(activeSemesterId);
    setSelectedSlugs(
      requirementGroups.some((g) => g.slug === "service") ? ["service"] : []
    );
    setDefaultCredits("1.0");
    setQrEnabled(true);
    setExpectedRevenue("");
    setExpectedCost("");
    setShifts([defaultShift()]);
    setShowRecurring(false);
  }

  function startEdit(evt: EventWithShifts) {
    setEditingEventId(evt.id);
    setTitle(evt.title);
    setLocation(evt.location ?? "");
    setDescription(evt.description ?? "");
    setEventType(evt.event_type);
    setVisibility(evt.visibility);
    setSemesterId(evt.semester_id ?? activeSemesterId);
    const slugs =
      evt.requirement_category_slugs && evt.requirement_category_slugs.length > 0
        ? evt.requirement_category_slugs
        : evt.requirement_category_id &&
            categorySlugById[evt.requirement_category_id]
          ? [categorySlugById[evt.requirement_category_id]]
          : [];
    setSelectedSlugs(slugs);
    setDefaultCredits(String(evt.default_credit_value ?? 1));
    setQrEnabled(Boolean(evt.qr_checkin_enabled));
    setExpectedRevenue(
      evt.expected_revenue_cents && evt.expected_revenue_cents > 0
        ? (evt.expected_revenue_cents / 100).toFixed(2)
        : ""
    );
    setExpectedCost(
      evt.expected_cost_cents && evt.expected_cost_cents > 0
        ? (evt.expected_cost_cents / 100).toFixed(2)
        : ""
    );
    setShifts(
      evt.shifts.length > 0
        ? evt.shifts.map((s) => ({
            id: s.id,
            label: s.label,
            start_time: toLocalInput(new Date(s.start_time)),
            end_time: toLocalInput(new Date(s.end_time)),
            capacity: s.capacity !== null ? String(s.capacity) : "",
            credit_override:
              s.credit_override !== null ? String(s.credit_override) : "",
          }))
        : [defaultShift()]
    );
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function applyTutoringAutofill(force: boolean) {
    const findSlug = (candidates: string[]) =>
      requirementGroups.find((g) => candidates.includes(g.slug))?.slug;
    if (force || !title.trim()) setTitle(TUTORING_DEFAULT_TITLE);
    if (force || !location.trim()) setLocation(DEFAULT_TUTORING_LOCATION);
    if (force || !description.trim()) setDescription(TUTORING_DEFAULT_DESCRIPTION);
    setEventType("tutoring");
    setVisibility("public");
    setQrEnabled(true);
    const slug = findSlug(["tutoring", "tutoring_db", "service"]);
    if (slug && (force || selectedSlugs.length === 0 || (selectedSlugs.length === 1 && selectedSlugs[0] === "service"))) {
      setSelectedSlugs([slug]);
    }
    const blanked = shifts.map((s) =>
      force || s.capacity === "25" ? { ...s, capacity: "" } : s
    );
    const synced = syncTutoringCredits(blanked);
    setShifts(synced.rows);
    if (synced.defaultCredits) setDefaultCredits(synced.defaultCredits);
    setRecCapacity("");
  }

  function applyTemplate(
    preset: "gm" | "tutoring" | "db_cafe" | "corporate"
  ) {
    const findSlug = (candidates: string[]) =>
      requirementGroups.find((g) => candidates.includes(g.slug))?.slug;

    if (preset === "gm") {
      setTitle("General Meeting");
      setEventType("general");
      setLocation("EECS 1003");
      setVisibility("hkn_only");
      setDefaultCredits("1.0");
      setQrEnabled(true);
      const slug = findSlug(["meetings", "general_meetings"]);
      setSelectedSlugs(slug ? [slug] : []);
    } else if (preset === "tutoring") {
      applyTutoringAutofill(true);
    } else if (preset === "db_cafe") {
      setTitle("dB Cafe Shift");
      setEventType("db_cafe");
      setLocation("EECS 1222 · The dB Cafe");
      setVisibility("hkn_only");
      setDefaultCredits("1.0");
      setQrEnabled(true);
      const slug = findSlug(["db_cafe", "tutoring_db", "service"]);
      setSelectedSlugs(slug ? [slug] : []);
    } else if (preset === "corporate") {
      setTitle("Corporate Tech Talk");
      setEventType("professional");
      setLocation("EECS 1500");
      setVisibility("public");
      setDefaultCredits("1.0");
      setQrEnabled(true);
      const slug = findSlug(["professional"]);
      setSelectedSlugs(slug ? [slug] : []);
    }
  }

  function toggleRequirementSlug(group: RequirementGroupOption) {
    setSelectedSlugs((prev) => {
      const exists = prev.includes(group.slug);
      const next = exists
        ? prev.filter((s) => s !== group.slug)
        : [...prev, group.slug];

      // Auto-sync event_type when selecting a sub-requirement with a feature hook
      if (!exists && group.feature_hook === "tutoring") {
        setEventType("tutoring");
        if (!location.trim()) setLocation(DEFAULT_TUTORING_LOCATION);
      } else if (!exists && group.feature_hook === "db_cafe") {
        setEventType("db_cafe");
        if (!location.trim()) setLocation("EECS 1222 · The dB Cafe");
      }
      return next;
    });
  }

  function generateRecurringShifts() {
    if (!recStartDate || recDays.length === 0) return;
    const weeks = Math.min(12, Math.max(1, Number.parseInt(recWeeks, 10) || 4));
    const [sy, sm, sd] = recStartDate.split("-").map(Number);
    const [sh, smin] = recStartTime.split(":").map(Number);
    const [eh, emin] = recEndTime.split(":").map(Number);

    const startAnchor = new Date(sy, (sm || 1) - 1, sd || 1);
    const generated: ShiftInput[] = [];
    const daySet = new Set(recDays);

    for (let offset = 0; offset < weeks * 7; offset += 1) {
      const d = new Date(startAnchor);
      d.setDate(startAnchor.getDate() + offset);
      if (!daySet.has(d.getDay())) continue;

      const sDate = new Date(d.getFullYear(), d.getMonth(), d.getDate(), sh || 12, smin || 0);
      const eDate = new Date(d.getFullYear(), d.getMonth(), d.getDate(), eh || 14, emin || 0);
      if (eDate <= sDate) continue;

      const dayShort = sDate.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      });

      generated.push({
        label: dayShort,
        start_time: toLocalInput(sDate),
        end_time: toLocalInput(eDate),
        capacity: recCapacity,
        credit_override: "",
      });
    }

    if (generated.length > 0) {
      if (eventType === "tutoring") {
        const synced = syncTutoringCredits(generated);
        setShifts(synced.rows);
        if (synced.defaultCredits) setDefaultCredits(synced.defaultCredits);
      } else {
        setShifts(generated);
      }
      setShowRecurring(false);
    }
  }

  function addShiftRow() {
    setShifts((prev) => [
      ...prev,
      {
        ...defaultShift(),
        label: `Shift ${prev.length + 1}`,
      },
    ]);
  }

  function removeShiftRow(idx: number) {
    setShifts((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateShift(idx: number, field: keyof ShiftInput, value: string) {
    const next = shifts.map((row, i) =>
      i === idx ? { ...row, [field]: value } : row
    );
    if (
      eventType === "tutoring" &&
      (field === "start_time" || field === "end_time")
    ) {
      const synced = syncTutoringCredits(next);
      setShifts(synced.rows);
      if (synced.defaultCredits) setDefaultCredits(synced.defaultCredits);
      return;
    }
    setShifts(next);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const payload = {
        title,
        description,
        location,
        event_type: eventType,
        visibility,
        semester_id: semesterId,
        requirement_category_slugs: selectedSlugs,
        default_credit_value: defaultCredits,
        qr_checkin_enabled: qrEnabled,
        expected_revenue: expectedRevenue,
        expected_cost: expectedCost,
        shifts,
      };
      const res = editingEventId
        ? await updateEventWithShiftsAction({ id: editingEventId, ...payload })
        : await createEventWithShiftsAction(payload);

      setBanner(res);
      if (res.ok) {
        resetForm();
        setFormOpen(false);
        router.refresh();
      }
    });
  }

  function handleDelete(eventId: string, eventTitle: string) {
    if (!window.confirm(`Delete "${eventTitle}" and all its shifts/RSVPs?`)) {
      return;
    }
    startTransition(async () => {
      const res = await deleteEventAction(eventId);
      setBanner(res);
      if (res.ok) {
        if (editingEventId === eventId) resetForm();
        router.refresh();
      }
    });
  }

  const attendanceSummary = React.useMemo(() => {
    let registered = 0;
    let checkedIn = 0;
    let waitlisted = 0;
    let credits = 0;
    for (const evt of events) {
      const s = attendanceStatsByEventId[evt.id];
      if (!s) continue;
      registered += s.registeredCount;
      checkedIn += s.checkedInCount;
      waitlisted += s.waitlistedCount;
      credits += s.totalCreditsAwarded;
    }
    const avgTurnout =
      registered > 0 ? Math.round((checkedIn / registered) * 100) : null;
    return {
      registered,
      checkedIn,
      avgTurnout,
      waitlisted,
      credits: Math.round(credits * 100) / 100,
    };
  }, [events, attendanceStatsByEventId]);

  const filteredEvents = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((evt) => {
      if (
        q &&
        !evt.title.toLowerCase().includes(q) &&
        !(evt.location ?? "").toLowerCase().includes(q) &&
        !EVENT_TYPE_LABELS[evt.event_type].toLowerCase().includes(q)
      ) {
        return false;
      }

      const latestEnd = evt.shifts.reduce((max, s) => {
        const end = new Date(s.end_time).getTime();
        return end > max ? end : max;
      }, 0);
      const isPast = evt.shifts.length > 0 && latestEnd < nowMs;
      if (listTab === "upcoming") return !isPast;
      if (listTab === "past") return isPast;
      return true;
    });
  }, [events, searchQuery, listTab, nowMs]);

  return (
    <div className="space-y-8">
      {banner && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 border-l-4 px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: banner.ok
              ? "var(--status-approved)"
              : "var(--brand-scarlet)",
          }}
        >
          <div className="flex items-center gap-2">
            {banner.ok ? (
              <CheckCircle2
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--status-approved)" }}
                aria-hidden="true"
              />
            ) : (
              <XCircle
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--brand-scarlet)" }}
                aria-hidden="true"
              />
            )}
            <span>{banner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="inline-flex min-h-[44px] items-center px-2 font-tech text-xs font-bold uppercase underline shrink-0"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Collapsible Create / Edit Event Panel */}
      <section
        className="border"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div>
            <div
              className="font-tech text-xs font-bold uppercase tracking-widest"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              {editingEventId ? "Editing Event" : "Event Publisher"}
            </div>
            <h2 className="font-editorial text-2xl font-normal">
              {editingEventId ? `Edit "${title}"` : "Create Event"}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {editingEventId && (
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setFormOpen(false);
                }}
                className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider"
                style={{ borderColor: "var(--border-rule)" }}
              >
                Cancel Edit
              </button>
            )}
            <button
              type="button"
              onClick={() => setFormOpen((prev) => !prev)}
              aria-expanded={formOpen}
              className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
            >
              {formOpen ? (
                <>
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  <span>Collapse Form</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Create Event</span>
                </>
              )}
            </button>
          </div>
        </div>

        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="border-t p-6 space-y-6"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {/* Quick Templates */}
            {!editingEventId && (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Quick Templates:</span>
                </span>
                {[
                  { key: "gm" as const, label: "General Meeting" },
                  { key: "tutoring" as const, label: "Advising & Peer Tutoring" },
                  { key: "db_cafe" as const, label: "dB Cafe Shift" },
                  { key: "corporate" as const, label: "Corporate Tech Talk" },
                ].map((tpl) => (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => applyTemplate(tpl.key)}
                    className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-semibold hover:bg-[var(--bg-canvas)]"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="evt-title"
                  className="block font-ui text-xs font-semibold"
                >
                  Event Title *
                </label>
                <input
                  id="evt-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., EECS 280 Midterm Review Tutoring"
                  className="min-h-[44px] w-full border px-3 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="evt-location"
                  className="block font-ui text-xs font-semibold"
                >
                  Location
                </label>
                <input
                  id="evt-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={
                    eventType === "tutoring"
                      ? DEFAULT_TUTORING_LOCATION
                      : eventType === "db_cafe"
                        ? "EECS 1222 · The dB Cafe"
                        : "e.g., EECS 1500 / North Campus Atrium"
                  }
                  className="min-h-[44px] w-full border px-3 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="evt-type"
                  className="block font-ui text-xs font-semibold"
                >
                  Event Type
                </label>
                <div className="relative">
                  <select
                    id="evt-type"
                    value={eventType}
                    onChange={(e) => {
                      const nextType = e.target.value as EventType;
                      setEventType(nextType);
                      if (nextType === "tutoring" && !editingEventId) {
                        applyTutoringAutofill(false);
                      } else if (nextType === "db_cafe" && !location.trim()) {
                        setLocation("EECS 1222 · The dB Cafe");
                      }
                    }}
                    className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((k) => (
                      <option key={k} value={k}>
                        {EVENT_TYPE_LABELS[k]}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: "var(--text-muted)" }}
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="evt-visibility"
                  className="block font-ui text-xs font-semibold"
                >
                  Visibility
                </label>
                <div className="relative">
                  <select
                    id="evt-visibility"
                    value={visibility}
                    onChange={(e) =>
                      setVisibility(e.target.value as EventVisibility)
                    }
                    className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {(Object.keys(VISIBILITY_LABELS) as EventVisibility[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {VISIBILITY_LABELS[k]}
                        </option>
                      )
                    )}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: "var(--text-muted)" }}
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="evt-semester"
                  className="block font-ui text-xs font-semibold"
                >
                  Semester
                </label>
                <div className="relative">
                  <select
                    id="evt-semester"
                    value={semesterId}
                    onChange={(e) => setSemesterId(e.target.value)}
                    className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <option value="">No specific semester</option>
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.is_active ? " (Active)" : ""}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: "var(--text-muted)" }}
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="evt-credits"
                  className="block font-ui text-xs font-semibold"
                >
                  Default Credit Value (Hours / Events)
                </label>
                <input
                  id="evt-credits"
                  type="number"
                  step="0.25"
                  min="0"
                  value={defaultCredits}
                  onChange={(e) => setDefaultCredits(e.target.value)}
                  className="min-h-[44px] w-full min-w-0 border px-3 font-tech text-sm tabular-nums"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
            </div>

            {/* Cross-Track Multi-Requirement Selector */}
            <div className="space-y-2">
              <div className="font-ui text-xs font-semibold">
                Counts Toward Requirements (Select one or more — applies across
                all tracks)
              </div>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                Selecting e.g. <strong>Service</strong> automatically credits
                Undergrad Electees, Grad Electees, Active Members, and matching
                Award Tracks. Sub-requirements like Tutoring or dB Cafe roll up
                into their parent category automatically.
              </p>
              {requirementGroups.length === 0 ? (
                <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                  No requirement categories configured yet in /admin/semesters.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {requirementGroups.map((group) => {
                    const active = selectedSlugs.includes(group.slug);
                    return (
                      <button
                        key={group.slug}
                        type="button"
                        onClick={() => toggleRequirementSlug(group)}
                        className="inline-flex min-h-[44px] items-center gap-2 border px-3 py-1.5 text-left transition-colors"
                        style={{
                          borderColor: active
                            ? "#002855"
                            : "var(--border-rule)",
                          backgroundColor: active
                            ? "#002855"
                            : "var(--bg-canvas)",
                          color: active ? "#FFFFFF" : "var(--text-primary)",
                        }}
                      >
                        {active && (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-[#FFC72C]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="space-y-0.5">
                          <span className="block font-ui text-xs font-bold">
                            {group.label}
                          </span>
                          <span
                            className="block font-tech text-xs"
                            style={{
                              color: active
                                ? "rgba(255,255,255,0.75)"
                                : "var(--text-muted)",
                            }}
                          >
                            {group.tracks.join(" · ")}
                            {group.parent_slug
                              ? ` → rolls up to ${group.parent_slug}`
                              : ""}
                            {group.feature_hook
                              ? ` · unlocks /${group.feature_hook === "db_cafe" ? "db-cafe" : "tutoring"}`
                              : ""}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Optional Event Budget / Finance Projections */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="evt-expected-revenue"
                  className="block font-ui text-xs font-semibold"
                >
                  Expected Revenue ($) <span className="font-normal opacity-70">(Optional)</span>
                </label>
                <input
                  id="evt-expected-revenue"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={expectedRevenue}
                  onChange={(e) => setExpectedRevenue(e.target.value)}
                  className="min-h-[44px] w-full min-w-0 border px-3 font-tech text-sm tabular-nums"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="evt-expected-cost"
                  className="block font-ui text-xs font-semibold"
                >
                  Expected Cost ($) <span className="font-normal opacity-70">(Optional)</span>
                </label>
                <input
                  id="evt-expected-cost"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={expectedCost}
                  onChange={(e) => setExpectedCost(e.target.value)}
                  className="min-h-[44px] w-full min-w-0 border px-3 font-tech text-sm tabular-nums"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="evt-desc"
                className="block font-ui text-xs font-semibold"
              >
                Description
              </label>
              <textarea
                id="evt-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What should attendees bring or expect?"
                className="w-full border p-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              />
            </div>

            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs font-medium">
              <input
                type="checkbox"
                checked={qrEnabled}
                onChange={(e) => setQrEnabled(e.target.checked)}
                className="h-4 w-4"
              />
              <span>
                Enable Self-Service QR Code Check-In (generates per-shift codes
                for officers to project)
              </span>
            </label>

            {/* Shifts Builder + Recurring Shift Generator */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-tech text-xs font-bold uppercase tracking-wider tabular-nums">
                  Schedule &amp; Shifts ({shifts.length})
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRecurring((prev) => !prev)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-semibold hover:bg-[var(--bg-canvas)]"
                    style={{
                      borderColor: "var(--brand-ieee-blue)",
                      color: "var(--brand-ieee-blue)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Recurring Weekly Shifts</span>
                  </button>
                  <button
                    type="button"
                    onClick={addShiftRow}
                    className="inline-flex min-h-[44px] items-center gap-1 border px-3 font-ui text-xs font-semibold hover:bg-[var(--bg-canvas)]"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Shift</span>
                  </button>
                </div>
              </div>

              {showRecurring && (
                <div
                  className="border p-4 space-y-3"
                  style={{
                    borderColor: "var(--brand-ieee-blue)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                >
                  <div className="font-tech text-xs font-bold uppercase tracking-wider">
                    Generate Weekly Recurring Shifts
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold">Starting Date</span>
                      <input
                        type="date"
                        value={recStartDate}
                        onChange={(e) => setRecStartDate(e.target.value)}
                        className="min-h-[44px] w-full min-w-0 border px-2 font-tech text-xs tabular-nums"
                        style={{
                          borderColor: "var(--border-rule)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold">Start Time</span>
                      <input
                        type="time"
                        value={recStartTime}
                        onChange={(e) => setRecStartTime(e.target.value)}
                        className="min-h-[44px] w-full min-w-0 border px-2 font-tech text-xs tabular-nums"
                        style={{
                          borderColor: "var(--border-rule)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold">End Time</span>
                      <input
                        type="time"
                        value={recEndTime}
                        onChange={(e) => setRecEndTime(e.target.value)}
                        className="min-h-[44px] w-full min-w-0 border px-2 font-tech text-xs tabular-nums"
                        style={{
                          borderColor: "var(--border-rule)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold">Weeks (1–12)</span>
                      <input
                        type="number"
                        min="1"
                        max="12"
                        value={recWeeks}
                        onChange={(e) => setRecWeeks(e.target.value)}
                        className="min-h-[44px] w-full min-w-0 border px-2 font-tech text-xs tabular-nums"
                        style={{
                          borderColor: "var(--border-rule)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold">Capacity / Shift</span>
                      <input
                        type="number"
                        min="1"
                        value={recCapacity}
                        onChange={(e) => setRecCapacity(e.target.value)}
                        className="min-h-[44px] w-full min-w-0 border px-2 font-tech text-xs tabular-nums"
                        style={{
                          borderColor: "var(--border-rule)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {WEEKDAY_LABELS.map((d) => {
                        const active = recDays.includes(d.day);
                        return (
                          <button
                            key={d.day}
                            type="button"
                            onClick={() =>
                              setRecDays((prev) =>
                                prev.includes(d.day)
                                  ? prev.filter((x) => x !== d.day)
                                  : [...prev, d.day]
                              )
                            }
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border px-2.5 font-tech text-xs font-bold"
                            style={{
                              borderColor: active
                                ? "#002855"
                                : "var(--border-rule)",
                              backgroundColor: active
                                ? "#002855"
                                : "var(--bg-surface)",
                              color: active ? "#FFFFFF" : "var(--text-primary)",
                            }}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={generateRecurringShifts}
                      className="inline-flex min-h-[44px] items-center bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
                    >
                      Generate Shifts
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {shifts.map((shift, idx) => (
                  <div
                    key={shift.id ?? idx}
                    className="grid gap-3 border p-4 sm:grid-cols-12"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  >
                    <div className="space-y-1 sm:col-span-3">
                      <label className="block font-tech text-xs uppercase">
                        Label
                      </label>
                      <input
                        type="text"
                        required
                        value={shift.label}
                        onChange={(e) =>
                          updateShift(idx, "label", e.target.value)
                        }
                        className="min-h-[44px] w-full min-w-0 border px-2.5 text-xs"
                        style={{
                          backgroundColor: "var(--bg-canvas)",
                          borderColor: "var(--border-rule)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-3">
                      <label className="block font-tech text-xs uppercase">
                        Start
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={shift.start_time}
                        onChange={(e) =>
                          updateShift(idx, "start_time", e.target.value)
                        }
                        className="min-h-[44px] w-full min-w-0 border px-2 font-tech text-xs tabular-nums"
                        style={{
                          backgroundColor: "var(--bg-canvas)",
                          borderColor: "var(--border-rule)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-3">
                      <label className="block font-tech text-xs uppercase">
                        End
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={shift.end_time}
                        onChange={(e) =>
                          updateShift(idx, "end_time", e.target.value)
                        }
                        className="min-h-[44px] w-full min-w-0 border px-2 font-tech text-xs tabular-nums"
                        style={{
                          backgroundColor: "var(--bg-canvas)",
                          borderColor: "var(--border-rule)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-1">
                      <label className="block font-tech text-xs uppercase">
                        Cap
                      </label>
                      <input
                        type="number"
                        min="1"
                        placeholder="∞"
                        value={shift.capacity}
                        onChange={(e) =>
                          updateShift(idx, "capacity", e.target.value)
                        }
                        className="min-h-[44px] w-full min-w-0 border px-2 font-tech text-xs tabular-nums"
                        style={{
                          backgroundColor: "var(--bg-canvas)",
                          borderColor: "var(--border-rule)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-1">
                      <label className="block font-tech text-xs uppercase">
                        Cred
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        placeholder={defaultCredits}
                        value={shift.credit_override}
                        onChange={(e) =>
                          updateShift(idx, "credit_override", e.target.value)
                        }
                        className="min-h-[44px] w-full min-w-0 border px-2 font-tech text-xs tabular-nums"
                        style={{
                          backgroundColor: "var(--bg-canvas)",
                          borderColor: "var(--border-rule)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </div>

                    <div className="flex items-end justify-end sm:col-span-1">
                      {shifts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeShiftRow(idx)}
                          aria-label={`Remove shift ${idx + 1}`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border hover:opacity-80"
                          style={{
                            borderColor: "var(--border-rule)",
                            color: "var(--brand-scarlet)",
                          }}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex min-h-[44px] items-center bg-[#002855] px-6 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
              >
                {isPending
                  ? editingEventId
                    ? "Saving..."
                    : "Publishing..."
                  : editingEventId
                    ? "Save Event Changes"
                    : "Publish Event"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Attendance Analytics Summary Bar */}
      <section
        aria-label="Attendance Analytics"
        className="border p-5"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div
          className="mb-3 font-tech text-xs font-bold uppercase tracking-widest"
          style={{ color: "var(--brand-ieee-blue)" }}
        >
          Attendance Analytics
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <div>
            <div
              className="font-tech text-xs uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Registered
            </div>
            <div className="font-editorial text-2xl tabular-nums">
              {attendanceSummary.registered}
            </div>
          </div>
          <div>
            <div
              className="font-tech text-xs uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Checked-In
            </div>
            <div className="font-editorial text-2xl tabular-nums">
              {attendanceSummary.checkedIn}
            </div>
          </div>
          <div>
            <div
              className="font-tech text-xs uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Turnout %
            </div>
            <div className="font-editorial text-2xl tabular-nums">
              {attendanceSummary.avgTurnout !== null
                ? `${attendanceSummary.avgTurnout}%`
                : "—"}
            </div>
          </div>
          <div>
            <div
              className="font-tech text-xs uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Waitlisted
            </div>
            <div className="font-editorial text-2xl tabular-nums">
              {attendanceSummary.waitlisted}
            </div>
          </div>
          <div>
            <div
              className="font-tech text-xs uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Credits Awarded
            </div>
            <div className="font-editorial text-2xl tabular-nums">
              {attendanceSummary.credits.toFixed(2).replace(/\.00$/, "")}
            </div>
          </div>
        </div>
      </section>

      {/* Published Events Filter Bar & List */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "upcoming", label: "Upcoming" },
                { key: "past", label: "Past" },
                { key: "all", label: `All (${events.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setListTab(t.key)}
                className="inline-flex min-h-[44px] items-center border px-3.5 font-ui text-xs font-bold uppercase tracking-wider tabular-nums"
                style={{
                  borderColor:
                    listTab === t.key
                      ? "#002855"
                      : "var(--border-rule)",
                  backgroundColor:
                    listTab === t.key ? "#002855" : "var(--bg-canvas)",
                  color: listTab === t.key ? "#FFFFFF" : "var(--text-primary)",
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events or locations..."
              className="min-h-[44px] w-full min-w-0 border pl-9 pr-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            />
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <div
            className="border p-8 text-center text-sm"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-muted)",
            }}
          >
            No matching events found.
          </div>
        ) : (
          <div
            className="divide-y border-t border-b"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {filteredEvents.map((evt) => {
              const slugs =
                evt.requirement_category_slugs &&
                evt.requirement_category_slugs.length > 0
                  ? evt.requirement_category_slugs
                  : evt.requirement_category_id &&
                      categorySlugById[evt.requirement_category_id]
                    ? [categorySlugById[evt.requirement_category_id]]
                    : [];
              const stats = attendanceStatsByEventId[evt.id] ?? {
                registeredCount: evt.shifts.reduce(
                  (sum, s) => sum + s.registered_count,
                  0
                ),
                checkedInCount: 0,
                turnoutPercent: null,
                waitlistedCount: evt.shifts.reduce(
                  (sum, s) => sum + s.waitlisted_count,
                  0
                ),
                totalCreditsAwarded: 0,
              };
              return (
                <div
                  key={evt.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-tech text-xs uppercase tracking-wider tabular-nums">
                      <span
                        className="border px-1.5 py-0.5 font-bold"
                        style={{
                          borderColor: "var(--brand-ieee-blue)",
                          color: "var(--brand-ieee-blue)",
                        }}
                      >
                        {EVENT_TYPE_LABELS[evt.event_type]}
                      </span>
                      <span style={{ color: "var(--text-muted)" }}>
                        {VISIBILITY_LABELS[evt.visibility]}
                      </span>
                      <span style={{ color: "var(--text-muted)" }}>
                        · {evt.shifts.length} shift
                        {evt.shifts.length === 1 ? "" : "s"}
                      </span>
                      <span
                        className="border px-1.5 py-0.5 font-semibold tabular-nums"
                        style={{
                          borderColor:
                            stats.turnoutPercent !== null &&
                            stats.turnoutPercent >= 70
                              ? "var(--status-approved)"
                              : "var(--border-rule)",
                          color:
                            stats.turnoutPercent !== null &&
                            stats.turnoutPercent >= 70
                              ? "var(--status-approved)"
                              : "var(--text-secondary)",
                        }}
                      >
                        {stats.turnoutPercent !== null
                          ? `Turnout: ${stats.turnoutPercent}% (${stats.checkedInCount}/${stats.registeredCount})`
                          : `${stats.registeredCount} Registered`}
                      </span>
                      {stats.waitlistedCount > 0 && (
                        <span
                          className="border px-1.5 py-0.5 font-semibold tabular-nums"
                          style={{
                            borderColor: "var(--brand-gold)",
                            color: "var(--brand-gold-ink)",
                          }}
                        >
                          {stats.waitlistedCount} Waitlisted
                        </span>
                      )}
                      {stats.totalCreditsAwarded > 0 && (
                        <span
                          className="tabular-nums"
                          style={{ color: "var(--text-muted)" }}
                        >
                          · {stats.totalCreditsAwarded.toFixed(2).replace(/\.00$/, "")} cr
                        </span>
                      )}
                      {slugs.map((slug) => (
                        <span
                          key={slug}
                          className="border px-1.5 py-0.5"
                          style={{
                            borderColor: "var(--brand-gold)",
                            color: "var(--brand-gold-ink)",
                          }}
                        >
                          {slug}
                        </span>
                      ))}
                    </div>
                    <div className="font-editorial text-xl">{evt.title}</div>
                    {evt.shifts[0] && (
                      <div
                        className="inline-flex items-center gap-1.5 font-tech text-xs tabular-nums"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {formatShiftTimeRange(
                            evt.shifts[0].start_time,
                            evt.shifts[0].end_time
                          )}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(evt)}
                      disabled={isPending}
                      className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-surface)]"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <Link
                      href={`/events/${evt.id}`}
                      className="inline-flex min-h-[44px] items-center border px-3.5 font-ui text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-surface)]"
                      style={{
                        borderColor: "var(--brand-ieee-blue)",
                        color: "var(--brand-ieee-blue)",
                      }}
                    >
                      QR &amp; Attendance →
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(evt.id, evt.title)}
                      disabled={isPending}
                      className="inline-flex min-h-[44px] items-center border px-3 font-ui text-xs font-semibold hover:opacity-80"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--brand-scarlet)",
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
