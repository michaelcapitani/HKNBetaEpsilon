"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpen, Clock, MapPin, Users } from "lucide-react";
import { formatShiftTimeRange } from "@/lib/events/calendar";
import type { PublicTutoringShift } from "@/lib/events/tutoring-shared";

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function TutoringScheduleClient({
  shifts,
}: {
  shifts: PublicTutoringShift[];
}) {
  const [selectedCourse, setSelectedCourse] = React.useState<string>("all");

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const course = params.get("course");
    if (course) setSelectedCourse(course);
  }, []);

  const allCourses = React.useMemo(() => {
    const set = new Set<string>();
    for (const s of shifts) {
      for (const c of s.covered_courses) set.add(c);
    }
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );
  }, [shifts]);

  const visibleShifts = React.useMemo(() => {
    if (selectedCourse === "all") return shifts;
    return shifts.filter((s) => s.covered_courses.includes(selectedCourse));
  }, [shifts, selectedCourse]);

  const groupedShifts = React.useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();
    const endOfToday = startOfToday + 24 * 60 * 60 * 1000;
    const endOfWeek = startOfToday + 7 * 24 * 60 * 60 * 1000;

    const today: PublicTutoringShift[] = [];
    const thisWeek: PublicTutoringShift[] = [];
    const later: PublicTutoringShift[] = [];

    for (const s of visibleShifts) {
      const t = new Date(s.start_time).getTime();
      if (t >= startOfToday && t < endOfToday) {
        today.push(s);
      } else if (t >= endOfToday && t < endOfWeek) {
        thisWeek.push(s);
      } else {
        later.push(s);
      }
    }

    return [
      { key: "today", label: "Happening Today", items: today },
      { key: "week", label: "This Week", items: thisWeek },
      { key: "later", label: "Later Upcoming", items: later },
    ].filter((g) => g.items.length > 0);
  }, [visibleShifts]);

  if (shifts.length === 0) {
    return (
      <div
        className="border p-8 text-center space-y-3"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <p className="font-editorial text-xl">No Upcoming Tutoring Shifts Posted Yet</p>
        <p className="mx-auto max-w-lg text-sm" style={{ color: "var(--text-secondary)" }}>
          Check back soon or browse the full Events schedule for upcoming exam
          review sessions and drop-in tutoring blocks.
        </p>
        <Link
          href="/events"
          className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white"
          style={{ borderBottom: "3px solid #FFC72C" }}
        >
          View Chapter Events →
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {allCourses.length > 0 && (
        <div
          className="border p-4 space-y-2.5"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>Filter Shifts by Subject Covered</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCourse("all")}
              className="min-h-[36px] border px-3 font-tech text-xs font-bold uppercase"
              style={{
                borderColor:
                  selectedCourse === "all"
                    ? "var(--brand-gold)"
                    : "var(--border-rule)",
                backgroundColor:
                  selectedCourse === "all" ? "#002855" : "var(--bg-canvas)",
                color:
                  selectedCourse === "all" ? "#FFFFFF" : "var(--text-primary)",
              }}
            >
              All Shifts ({shifts.length})
            </button>
            {allCourses.map((course) => {
              const active = selectedCourse === course;
              return (
                <button
                  key={course}
                  type="button"
                  onClick={() => setSelectedCourse(course)}
                  className="min-h-[36px] border px-3 font-tech text-xs font-semibold uppercase"
                  style={{
                    borderColor: active
                      ? "var(--brand-gold)"
                      : "var(--border-rule)",
                    backgroundColor: active ? "#002855" : "var(--bg-canvas)",
                    color: active ? "#FFFFFF" : "var(--text-primary)",
                  }}
                >
                  {course}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {groupedShifts.length === 0 ? (
        <div
          className="border p-6 text-center text-sm space-y-2"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <p style={{ color: "var(--text-secondary)" }}>
            No upcoming tutoring shifts currently list{" "}
            <strong>{selectedCourse}</strong>.
          </p>
          <button
            type="button"
            onClick={() => setSelectedCourse("all")}
            className="font-tech text-xs font-bold uppercase underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Show All Shifts
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedShifts.map((group) => (
            <div key={group.key} className="space-y-3">
              <div className="flex items-center justify-between border-b pb-1.5" style={{ borderColor: "var(--border-rule)" }}>
                <h3
                  className="font-tech text-xs font-bold uppercase tracking-widest"
                  style={{
                    color:
                      group.key === "today"
                        ? "var(--brand-gold-ink)"
                        : "var(--brand-ieee-blue)",
                  }}
                >
                  {group.label} ({group.items.length})
                </h3>
              </div>
              <div className="grid gap-5">
                {group.items.map((shift) => (
                  <article
            key={shift.shift_id}
            className="border p-5 space-y-4"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
              borderTop: "3px solid #002855",
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div
                  className="font-tech text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  {shift.event_title}
                  {shift.shift_label && shift.shift_label !== "Main Session"
                    ? ` · ${shift.shift_label}`
                    : ""}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {formatShiftTimeRange(shift.start_time, shift.end_time)}
                  </span>
                  {shift.location && (
                    <span
                      className="inline-flex items-center gap-1.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {shift.location}
                    </span>
                  )}
                </div>
              </div>

              <Link
                href={`/events/${shift.event_id}`}
                className="inline-flex min-h-[40px] items-center border px-3 font-tech text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-surface)]"
                style={{
                  borderColor: "var(--border-rule)",
                  color: "var(--brand-ieee-blue)",
                }}
              >
                Shift Details / Tutor RSVP →
              </Link>
            </div>

            {/* Covered Subjects Summary */}
            <div className="space-y-1.5">
              <div
                className="font-tech text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Subjects Covered This Shift
              </div>
              {shift.covered_courses.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {shift.covered_courses.map((course) => (
                    <span
                      key={course}
                      className="border px-2.5 py-0.5 font-tech text-xs font-semibold"
                      style={{
                        borderColor:
                          selectedCourse === course
                            ? "var(--brand-gold)"
                            : "var(--border-rule)",
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--brand-ieee-blue)",
                      }}
                    >
                      {course}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {shift.tutors.length > 0
                    ? "General EECS drop-in help (tutors have not listed specific courses yet)."
                    : "No tutors signed up for this shift yet."}
                </p>
              )}
            </div>

            {/* Scheduled Tutors */}
            <div
              className="border-t pt-3.5 space-y-2"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div
                className="flex items-center gap-1.5 font-tech text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Scheduled Tutors ({shift.tutors.length}
                  {shift.capacity ? ` / ${shift.capacity}` : ""})
                </span>
              </div>

              {shift.tutors.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Open for HKN members to sign up via the Events portal.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {shift.tutors.map((tutor, idx) => (
                    <div
                      key={`${shift.shift_id}-${tutor.full_name}-${idx}`}
                      className="flex items-start gap-2.5 border p-2.5"
                      style={{
                        borderColor: "var(--border-rule)",
                        backgroundColor: "var(--bg-surface)",
                      }}
                    >
                      {tutor.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={tutor.avatar_url}
                          alt={tutor.full_name}
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 shrink-0 border object-cover"
                          style={{ borderColor: "var(--border-rule)" }}
                        />
                      ) : (
                        <div
                          aria-hidden="true"
                          className="flex h-9 w-9 shrink-0 items-center justify-center bg-[#002855] font-tech text-xs font-bold text-[#FFC72C]"
                        >
                          {getInitials(tutor.full_name)}
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="truncate text-xs font-bold">
                          {tutor.full_name}
                        </div>
                        <div
                          className="text-[11px] leading-snug"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {tutor.tutoring_courses.length > 0
                            ? tutor.tutoring_courses.join(", ")
                            : "General EECS"}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
