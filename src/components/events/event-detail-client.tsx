"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  Download,
  QrCode,
  Receipt,
  UserPlus,
  XCircle,
} from "lucide-react";

const QrProjectorCard = dynamic(
  () =>
    import("@/components/events/qr-projector-card").then(
      (mod) => mod.QrProjectorCard
    ),
  { ssr: false }
);
import type {
  EventRegistrationWithProfile,
  EventWithShifts,
} from "@/lib/events/types";
import {
  buildGoogleCalendarUrl,
  formatShiftTimeRange,
} from "@/lib/events/calendar";
import { CapacityBar } from "@/components/ui/capacity-bar";
import { StatusLabel } from "@/components/ui/status-label";
import {
  cancelShiftRsvpAction,
  qrCheckinShiftAction,
  rsvpShiftAction,
} from "@/app/events/actions";
import {
  addWalkinAttendeeAction,
  bulkApproveShiftAttendanceAction,
  updateAttendanceAction,
} from "@/app/events/[id]/actions";

interface EventDetailClientProps {
  event: EventWithShifts;
  registrations: EventRegistrationWithProfile[];
  shiftSecrets: Record<string, string>;
  isSignedIn: boolean;
  canApprove: boolean;
  initialShiftId?: string;
  initialCheckinCode?: string;
}

export function EventDetailClient({
  event,
  registrations,
  shiftSecrets,
  isSignedIn,
  canApprove,
  initialShiftId,
  initialCheckinCode,
}: EventDetailClientProps) {
  const defaultShiftId =
    (initialShiftId && event.shifts.some((s) => s.id === initialShiftId)
      ? initialShiftId
      : event.shifts[0]?.id) ?? "";

  const [selectedShiftId, setSelectedShiftId] = React.useState(defaultShiftId);
  const [checkinCode, setCheckinCode] = React.useState(initialCheckinCode ?? "");
  const [bulkCredits, setBulkCredits] = React.useState(
    String(event.default_credit_value)
  );
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [nowMs] = React.useState(() => Date.now());

  const activeShift =
    event.shifts.find((s) => s.id === selectedShiftId) ?? event.shifts[0];

  const shiftRegistrations = React.useMemo(
    () =>
      registrations.filter(
        (r) => r.shift_id === activeShift?.id && r.rsvp_status !== "cancelled"
      ),
    [registrations, activeShift?.id]
  );

  function handleRsvp(shiftId: string) {
    startTransition(async () => {
      const res = await rsvpShiftAction(shiftId, event.id);
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleCancel(shiftId: string) {
    startTransition(async () => {
      const res = await cancelShiftRsvpAction(shiftId, event.id);
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleQrCheckin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!activeShift) return;
    startTransition(async () => {
      const res = await qrCheckinShiftAction(
        activeShift.id,
        checkinCode,
        event.id
      );
      setBanner(res);
      if (res.ok) {
        setCheckinCode("");
        router.refresh();
      }
    });
  }

  function handleBulkApprove() {
    if (!activeShift) return;
    startTransition(async () => {
      const res = await bulkApproveShiftAttendanceAction(
        event.id,
        activeShift.id,
        bulkCredits
      );
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleWalkinSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await addWalkinAttendeeAction(formData);
      setBanner(res);
      if (res.ok) form.reset();
    });
  }

  function escapeCsvCell(value: string | number | null | undefined): string {
    let str = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function handleExportRosterCsv() {
    const shiftMap = new Map(event.shifts.map((s) => [s.id, s.label]));
    const headers = [
      "Shift",
      "Full Name",
      "Uniqname",
      "Email",
      "RSVP Status",
      "Attendance Status",
      "Credits Awarded",
      "Walk-In",
      "Notes",
    ];
    const rowsToExport = registrations.filter(
      (r) => r.rsvp_status !== "cancelled"
    );
    const lines = [headers.map(escapeCsvCell).join(",")];
    for (const reg of rowsToExport) {
      lines.push(
        [
          shiftMap.get(reg.shift_id) ?? "",
          reg.profile?.full_name || reg.profile?.uniqname || reg.profile?.email || "Member",
          reg.profile?.uniqname ?? "",
          reg.profile?.email ?? "",
          reg.rsvp_status,
          reg.attendance_status,
          reg.credits_awarded ?? "",
          reg.is_walkin ? "Yes" : "No",
          reg.notes ?? "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
    const csv = `${lines.join("\r\n")}\r\n`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeSlug = event.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
    a.download = `hkn-roster-${safeSlug || event.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleSingleAttendance(
    regId: string,
    status: "approved" | "rejected" | "no_show",
    creditsValue: string
  ) {
    const formData = new FormData();
    formData.set("event_id", event.id);
    formData.set("registration_id", regId);
    formData.set("attendance_status", status);
    formData.set("credits_awarded", creditsValue);
    startTransition(async () => {
      const res = await updateAttendanceAction(formData);
      setBanner(res);
    });
  }

  return (
    <div className="space-y-10">
      {/* Guest QR Scan Prompt: preserves ?shift=...&checkin=... across Google login */}
      {!isSignedIn && initialCheckinCode && (
        <div
          className="flex flex-wrap items-center justify-between gap-4 border-l-4 p-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--brand-gold)",
          }}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>QR Check-In Ready ({initialCheckinCode})</span>
            </div>
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              Sign in with your <code className="font-tech">@umich.edu</code>{" "}
              Google account to complete your check-in.
            </p>
          </div>
          <Link
            href={`/login?next=${encodeURIComponent(
              `/events/${event.id}?shift=${defaultShiftId}&checkin=${initialCheckinCode}`
            )}`}
            className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
          >
            Sign In to Check In →
          </Link>
        </div>
      )}
      {isSignedIn && event.qr_checkin_enabled && activeShift && (
        <div
          className="flex flex-wrap items-center justify-between gap-4 border-l-4 p-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--brand-ieee-blue)",
          }}
        >
          <div className="flex items-center gap-2.5 text-sm">
            <QrCode
              className="h-4 w-4 shrink-0"
              style={{ color: "var(--brand-ieee-blue)" }}
              aria-hidden="true"
            />
            <span>
              <strong>QR Check-In Active</strong> for {activeShift.label} — enter
              the officer check-in code below to log your attendance.
            </span>
          </div>
          <a
            href="#qr-checkin-box"
            className="inline-flex min-h-[44px] items-center bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
          >
            Check In Now ↓
          </a>
        </div>
      )}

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
            className="inline-flex min-h-[44px] shrink-0 items-center px-2 font-tech text-xs font-bold uppercase underline"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Shifts & RSVP Section */}
      <section className="space-y-4">
        <h2 className="font-editorial text-2xl">Shifts & Registration</h2>
        <div
          className="divide-y border"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {event.shifts.map((shift) => {
            const isRegistered = shift.my_rsvp_status === "registered";
            const isWaitlisted = shift.my_rsvp_status === "waitlisted";
            const isEnded = new Date(shift.end_time).getTime() < nowMs;
            const isFull =
              shift.capacity !== null &&
              shift.registered_count >= shift.capacity;

            const gcalUrl = buildGoogleCalendarUrl({
              uid: shift.id,
              title:
                shift.label !== "Main Session"
                  ? `${event.title} (${shift.label})`
                  : event.title,
              location: event.location,
              description: event.description,
              startTime: shift.start_time,
              endTime: shift.end_time,
            });

            return (
              <div
                key={shift.id}
                className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-base">{shift.label}</span>
                    {isRegistered && (
                      <StatusLabel tone="approved" label="Registered" />
                    )}
                    {isWaitlisted && (
                      <StatusLabel tone="pending" label="Waitlisted" />
                    )}
                    {shift.my_attendance_status === "approved" && (
                      <StatusLabel tone="info" label="Credit Approved" />
                    )}
                  </div>
                  <div
                    className="font-tech text-xs tabular-nums"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {formatShiftTimeRange(shift.start_time, shift.end_time)} ·{" "}
                    {Number(
                      shift.credit_override ?? event.default_credit_value
                    ).toFixed(1)}{" "}
                    credit(s)
                  </div>
                  {shift.capacity !== null ? (
                    <div className="max-w-xs pt-1">
                      <CapacityBar
                        filled={shift.registered_count}
                        capacity={shift.capacity}
                      />
                    </div>
                  ) : (
                    <div
                      className="font-tech text-xs tabular-nums"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {shift.registered_count} registered · Open capacity
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={gcalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-semibold uppercase"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>GCal</span>
                  </a>
                  <a
                    href={`/api/calendar/event/${shift.id}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-semibold uppercase"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>.ics</span>
                  </a>
                  {isEnded ? (
                    <StatusLabel tone="neutral" label="Shift Ended" />
                  ) : isSignedIn ? (
                    isRegistered || isWaitlisted ? (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleCancel(shift.id)}
                        className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                        style={{
                          borderColor: "var(--brand-scarlet)",
                          color: "var(--brand-scarlet)",
                        }}
                      >
                        Cancel RSVP
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRsvp(shift.id)}
                        className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                      >
                        {isFull ? "Join Waitlist" : "RSVP"}
                      </button>
                    )
                  ) : (
                    <Link
                      href={`/login?next=/events/${event.id}`}
                      className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
                    >
                      Sign In to RSVP
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Member QR / Code Check-In Box */}
      {isSignedIn && event.qr_checkin_enabled && activeShift && (
        <section
          id="qr-checkin-box"
          className="border p-5 space-y-4 scroll-mt-24"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
            <QrCode className="h-4 w-4" aria-hidden="true" />
            <span>On-Site QR / Check-In Code</span>
          </div>
          <form
            onSubmit={handleQrCheckin}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            {event.shifts.length > 1 && (
              <div className="space-y-1">
                <label
                  htmlFor="checkin-shift"
                  className="block font-tech text-xs uppercase"
                  style={{ color: "var(--text-muted)" }}
                >
                  Shift
                </label>
                <div className="relative">
                  <select
                    id="checkin-shift"
                    value={selectedShiftId}
                    onChange={(e) => setSelectedShiftId(e.target.value)}
                    className="min-h-[44px] appearance-none border pl-3 pr-10 text-sm"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {event.shifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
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
            )}

            <div className="flex-1 max-w-xs space-y-1">
              <label
                htmlFor="checkin-code"
                className="block font-tech text-xs uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                8-Character Event Code
              </label>
              <input
                id="checkin-code"
                type="text"
                required
                value={checkinCode}
                onChange={(e) => setCheckinCode(e.target.value.toUpperCase())}
                placeholder="e.g., A1B2C3D4"
                className="min-h-[44px] w-full border px-3 font-tech text-sm uppercase tracking-widest"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
            >
              Check In Now
            </button>
          </form>
        </section>
      )}

      {/* Event Creator Attendance Approval Console */}
      {canApprove && activeShift && (
        <section
          className="border-t-2 pt-8 space-y-6"
          style={{ borderColor: "var(--brand-gold)" }}
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <div
                className="font-tech text-xs font-bold uppercase tracking-widest"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                Organizer Attendance Console
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-normal">
                Attendance Approval, Walk-Ins & Credit Overrides
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportRosterCsv}
                disabled={registrations.filter((r) => r.rsvp_status !== "cancelled").length === 0}
                className="inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 font-ui text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-surface)] disabled:opacity-50"
                style={{
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                <Download className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Export Roster CSV</span>
              </button>
              <Link
                href={`/reimbursements?event=${encodeURIComponent(event.id)}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 font-ui text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-surface)]"
                style={{
                  borderColor: "var(--brand-gold)",
                  color: "var(--brand-gold-ink)",
                }}
              >
                <Receipt className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Submit Reimbursement</span>
              </Link>
            </div>
          </div>

          {/* Shift Switcher for multi-shift events */}
          {event.shifts.length > 1 && (
            <div
              role="tablist"
              aria-label="Select shift to manage attendance"
              className="flex flex-wrap gap-4 border-b"
              style={{ borderColor: "var(--border-rule)" }}
            >
              {event.shifts.map((shift) => {
                const active = shift.id === activeShift.id;
                return (
                  <button
                    key={shift.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedShiftId(shift.id)}
                    className="inline-flex min-h-[44px] items-center border-b-2 font-ui text-xs font-bold uppercase tracking-wider"
                    style={{
                      borderColor: active ? "var(--brand-gold)" : "transparent",
                      color: active ? "var(--text-primary)" : "var(--text-muted)",
                    }}
                  >
                    {shift.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Scannable QR Projector Card + Bulk Approve */}
          <div className="grid gap-4 lg:grid-cols-2">
            {shiftSecrets[activeShift.id] && (
              <QrProjectorCard
                eventId={event.id}
                eventTitle={event.title}
                shiftId={activeShift.id}
                shiftLabel={activeShift.label}
                checkinCode={shiftSecrets[activeShift.id]}
              />
            )}

            <div
              className="border p-5 space-y-3"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <div className="font-tech text-xs font-bold uppercase tracking-wider tabular-nums">
                Bulk Approve All Registered ({shiftRegistrations.length})
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  value={bulkCredits}
                  onChange={(e) => setBulkCredits(e.target.value)}
                  aria-label="Bulk credit override"
                  className="min-h-[44px] w-24 border px-3 font-tech text-sm tabular-nums"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                />
                <span className="font-tech text-xs" style={{ color: "var(--text-muted)" }}>
                  credits
                </span>
                <button
                  type="button"
                  disabled={isPending || shiftRegistrations.length === 0}
                  onClick={handleBulkApprove}
                  className="inline-flex min-h-[44px] items-center bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                >
                  Approve All Registered
                </button>
              </div>
            </div>
          </div>

          {/* Per-Registrant Attendance Checklist */}
          <div
            className="divide-y border"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {shiftRegistrations.map((reg) => (
              <AttendanceRow
                key={reg.id}
                reg={reg}
                defaultCredits={Number(
                  reg.credits_awarded ??
                    activeShift.credit_override ??
                    event.default_credit_value
                )}
                isPending={isPending}
                onAction={handleSingleAttendance}
              />
            ))}

            {shiftRegistrations.length === 0 && (
              <div
                className="p-6 text-center text-sm"
                style={{ color: "var(--text-muted)" }}
              >
                No registrations for this shift yet.
              </div>
            )}
          </div>

          {/* Add Walk-In Form */}
          <form
            onSubmit={handleWalkinSubmit}
            className="border p-5 space-y-3"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            <input type="hidden" name="event_id" value={event.id} />
            <input type="hidden" name="shift_id" value={activeShift.id} />
            <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Add & Approve Walk-In Attendee</span>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1">
                <label
                  htmlFor="walkin-id"
                  className="block font-tech text-xs uppercase"
                  style={{ color: "var(--text-muted)" }}
                >
                  Uniqname or Email
                </label>
                <input
                  id="walkin-id"
                  name="identifier"
                  type="text"
                  required
                  placeholder="e.g., mcap or mcap@umich.edu"
                  className="min-h-[44px] w-full border px-3 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                />
              </div>

              <div className="w-32 space-y-1">
                <label
                  htmlFor="walkin-credits"
                  className="block font-tech text-xs uppercase"
                  style={{ color: "var(--text-muted)" }}
                >
                  Credits
                </label>
                <input
                  id="walkin-credits"
                  name="credits_awarded"
                  type="number"
                  step="0.25"
                  min="0"
                  defaultValue={String(
                    activeShift.credit_override ?? event.default_credit_value
                  )}
                  className="min-h-[44px] w-full border px-3 font-tech text-sm tabular-nums"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
              >
                Add Walk-In
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}

function AttendanceRow({
  reg,
  defaultCredits,
  isPending,
  onAction,
}: {
  reg: EventRegistrationWithProfile;
  defaultCredits: number;
  isPending: boolean;
  onAction: (
    regId: string,
    status: "approved" | "rejected" | "no_show",
    credits: string
  ) => void;
}) {
  const [credits, setCredits] = React.useState(String(defaultCredits));

  const statusTone =
    reg.attendance_status === "approved"
      ? "approved"
      : reg.attendance_status === "pending"
        ? "pending"
        : "alert";

  return (
    <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-sm">
            {reg.profile?.full_name ||
              reg.profile?.uniqname ||
              reg.profile?.email ||
              "Member"}
          </span>
          <span className="font-tech text-xs" style={{ color: "var(--text-muted)" }}>
            {reg.profile?.email}
          </span>
          {reg.is_walkin && <StatusLabel tone="info" label="Walk-In" />}
          {reg.rsvp_status === "waitlisted" && (
            <StatusLabel tone="pending" label="Waitlisted" />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <StatusLabel
            tone={statusTone}
            label={reg.attendance_status.replace("_", " ")}
          />
          {reg.notes && (
            <span style={{ color: "var(--text-muted)" }}>· {reg.notes}</span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <input
          type="number"
          step="0.25"
          min="0"
          value={credits}
          onChange={(e) => setCredits(e.target.value)}
          aria-label={`Credits for ${reg.profile?.full_name ?? "attendee"}`}
          className="min-h-[44px] w-20 border px-2 font-tech text-xs tabular-nums"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-rule)",
          }}
        />
        <button
          type="button"
          disabled={isPending}
          onClick={() => onAction(reg.id, "approved", credits)}
          className="inline-flex min-h-[44px] items-center bg-[#002855] px-3 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
        >
          Approve
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => onAction(reg.id, "no_show", "0")}
          className="inline-flex min-h-[44px] items-center border px-3 font-ui text-xs font-bold uppercase tracking-wider disabled:opacity-50"
          style={{ borderColor: "var(--border-rule)" }}
        >
          No-Show
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => onAction(reg.id, "rejected", "0")}
          className="inline-flex min-h-[44px] items-center border px-3 font-ui text-xs font-bold uppercase tracking-wider disabled:opacity-50"
          style={{
            borderColor: "var(--brand-scarlet)",
            color: "var(--brand-scarlet)",
          }}
        >
          Reject
        </button>
      </div>
    </div>
  );
}
