"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Plus, Trash2, XCircle } from "lucide-react";
import {
  EVENT_TYPE_LABELS,
  VISIBILITY_LABELS,
  type EventType,
  type EventVisibility,
  type EventWithShifts,
} from "@/lib/events/types";
import { DEFAULT_TUTORING_LOCATION } from "@/lib/events/tutoring-shared";
import { formatShiftTimeRange } from "@/lib/events/calendar";
import {
  createEventWithShiftsAction,
  deleteEventAction,
  type ShiftInput,
} from "@/app/admin/events/actions";

interface SemesterOption {
  id: string;
  name: string;
  is_active: boolean;
}

interface CategoryOption {
  id: string;
  name: string;
  audience: string;
}

interface EventsAdminConsoleProps {
  events: EventWithShifts[];
  semesters: SemesterOption[];
  categories: CategoryOption[];
}

function defaultShift(): ShiftInput {
  const start = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  const toLocalInput = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  return {
    label: "Main Session",
    start_time: toLocalInput(start),
    end_time: toLocalInput(end),
    capacity: "25",
    credit_override: "",
  };
}

export function EventsAdminConsole({
  events,
  semesters,
  categories,
}: EventsAdminConsoleProps) {
  const activeSemesterId =
    semesters.find((s) => s.is_active)?.id ?? semesters[0]?.id ?? "";

  const [title, setTitle] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [eventType, setEventType] = React.useState<EventType>("service");
  const [visibility, setVisibility] = React.useState<EventVisibility>("public");
  const [semesterId, setSemesterId] = React.useState(activeSemesterId);
  const [categoryId, setCategoryId] = React.useState("");
  const [defaultCredits, setDefaultCredits] = React.useState("1.0");
  const [qrEnabled, setQrEnabled] = React.useState(true);
  const [shifts, setShifts] = React.useState<ShiftInput[]>([defaultShift()]);
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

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
    setShifts((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  }

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createEventWithShiftsAction({
        title,
        description,
        location,
        event_type: eventType,
        visibility,
        semester_id: semesterId,
        requirement_category_id: categoryId,
        default_credit_value: defaultCredits,
        qr_checkin_enabled: qrEnabled,
        shifts,
      });
      setBanner(res);
      if (res.ok) {
        setTitle("");
        setLocation("");
        setDescription("");
        setShifts([defaultShift()]);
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
    });
  }

  return (
    <div className="space-y-10">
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
            className="font-tech text-xs font-bold uppercase underline"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Multi-Shift Event Creator Form */}
      <form
        onSubmit={handleCreate}
        className="border p-6 space-y-6"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="space-y-1">
          <div
            className="font-tech text-xs font-bold uppercase tracking-widest"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            New Chapter Event
          </div>
          <h2 className="font-editorial text-2xl">
            Create Multi-Shift Event
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="evt-title"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Event Title *
            </label>
            <input
              id="evt-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Robotics Outreach Workshop"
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
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Location
            </label>
            <input
              id="evt-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., EECS 2901 · HKN Lounge"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="evt-desc"
            className="block font-tech text-xs font-bold uppercase"
            style={{ color: "var(--text-muted)" }}
          >
            Description
          </label>
          <textarea
            id="evt-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Details, what to bring, or volunteer expectations..."
            className="w-full border p-3 text-sm"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
            }}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <label
              htmlFor="evt-type"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Event Type
            </label>
            <select
              id="evt-type"
              value={eventType}
              onChange={(e) => {
                const next = e.target.value as EventType;
                setEventType(next);
                const trimmed = location.trim();
                if (
                  next === "tutoring" &&
                  (!trimmed || trimmed === "EECS 1222 · The dB Cafe")
                ) {
                  setLocation(DEFAULT_TUTORING_LOCATION);
                } else if (
                  next === "db_cafe" &&
                  (!trimmed || trimmed === DEFAULT_TUTORING_LOCATION)
                ) {
                  setLocation("EECS 1222 · The dB Cafe");
                }
              }}
              className="min-h-[44px] w-full border px-3 text-xs"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            >
              {(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((key) => (
                <option key={key} value={key}>
                  {EVENT_TYPE_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="evt-visibility"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Visibility
            </label>
            <select
              id="evt-visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as EventVisibility)}
              className="min-h-[44px] w-full border px-3 text-xs"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            >
              {(Object.keys(VISIBILITY_LABELS) as EventVisibility[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {VISIBILITY_LABELS[key]}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="evt-semester"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Semester
            </label>
            <select
              id="evt-semester"
              value={semesterId}
              onChange={(e) => setSemesterId(e.target.value)}
              className="min-h-[44px] w-full border px-3 text-xs"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            >
              <option value="">No Semester</option>
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.is_active ? "(Active)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="evt-category"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Requirement Category
            </label>
            <select
              id="evt-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-[44px] w-full border px-3 text-xs"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            >
              <option value="">None (Unlinked)</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.audience})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="evt-credits"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Default Credits
            </label>
            <input
              id="evt-credits"
              type="number"
              step="0.25"
              min="0"
              value={defaultCredits}
              onChange={(e) => setDefaultCredits(e.target.value)}
              className="min-h-[44px] w-full border px-3 font-tech text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            />
          </div>
        </div>

        {/* Dynamic Multi-Shift Rows */}
        <div className="space-y-3 border-t pt-5" style={{ borderColor: "var(--border-rule)" }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-tech text-xs font-bold uppercase tracking-wider">
              Shifts ({shifts.length})
            </span>
            <button
              type="button"
              onClick={addShiftRow}
              className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase tracking-wider"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Shift</span>
            </button>
          </div>

          <div className="space-y-3">
            {shifts.map((shift, idx) => (
              <div
                key={idx}
                className="grid gap-3 border p-4 sm:grid-cols-2 lg:grid-cols-6"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                <div className="space-y-1">
                  <label className="block font-tech text-[11px] uppercase">
                    Shift Label
                  </label>
                  <input
                    type="text"
                    required
                    value={shift.label}
                    onChange={(e) => updateShift(idx, "label", e.target.value)}
                    className="min-h-[44px] w-full border px-2 text-xs"
                    style={{ borderColor: "var(--border-rule)" }}
                  />
                </div>

                <div className="space-y-1 lg:col-span-2">
                  <label className="block font-tech text-[11px] uppercase">
                    Start Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={shift.start_time}
                    onChange={(e) =>
                      updateShift(idx, "start_time", e.target.value)
                    }
                    className="min-h-[44px] w-full border px-2 font-tech text-xs"
                    style={{ borderColor: "var(--border-rule)" }}
                  />
                </div>

                <div className="space-y-1 lg:col-span-2">
                  <label className="block font-tech text-[11px] uppercase">
                    End Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={shift.end_time}
                    onChange={(e) =>
                      updateShift(idx, "end_time", e.target.value)
                    }
                    className="min-h-[44px] w-full border px-2 font-tech text-xs"
                    style={{ borderColor: "var(--border-rule)" }}
                  />
                </div>

                <div className="flex items-end gap-2">
                  <div className="flex-1 space-y-1">
                    <label className="block font-tech text-[11px] uppercase">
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
                      className="min-h-[44px] w-full border px-2 font-tech text-xs"
                      style={{ borderColor: "var(--border-rule)" }}
                    />
                  </div>
                  {shifts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeShiftRow(idx)}
                      aria-label={`Remove shift ${idx + 1}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border"
                      style={{
                        borderColor: "var(--brand-scarlet)",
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

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={qrEnabled}
              onChange={(e) => setQrEnabled(e.target.checked)}
              className="h-4 w-4"
            />
            <span>Enable On-Site QR / Check-In Code</span>
          </label>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-[44px] items-center px-6 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
            style={{
              backgroundColor: "#002855",
              borderBottom: "3px solid #FFC72C",
            }}
          >
            {isPending ? "Publishing..." : "Publish Event"}
          </button>
        </div>
      </form>

      {/* Existing Events Management List */}
      <div className="space-y-4">
        <h2 className="font-editorial text-2xl">
          Manage Chapter Events ({events.length})
        </h2>

        <div
          className="divide-y border-t border-b"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {events.map((evt) => {
            const totalRegistered = evt.shifts.reduce(
              (sum, s) => sum + s.registered_count,
              0
            );
            return (
              <div
                key={evt.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="font-semibold text-sm">{evt.title}</div>
                  <div
                    className="font-tech text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {EVENT_TYPE_LABELS[evt.event_type]} · {evt.shifts.length}{" "}
                    shift(s) · {totalRegistered} registered
                    {evt.shifts[0]
                      ? ` · ${formatShiftTimeRange(evt.shifts[0].start_time, evt.shifts[0].end_time)}`
                      : ""}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/events/${evt.id}`}
                    className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider"
                    style={{
                      borderColor: "var(--border-rule)",
                      color: "var(--brand-ieee-blue)",
                    }}
                  >
                    Attendance & QR →
                  </Link>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDelete(evt.id, evt.title)}
                    className="inline-flex min-h-[44px] items-center border px-3 font-ui text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                    style={{
                      borderColor: "var(--brand-scarlet)",
                      color: "var(--brand-scarlet)",
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}

          {events.length === 0 && (
            <p
              className="py-8 text-center text-sm"
              style={{ color: "var(--text-muted)" }}
            >
              No events created yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
