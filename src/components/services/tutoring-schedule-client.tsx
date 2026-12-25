"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  CalendarPlus,
  ChevronRight,
  Clock,
  Download,
  MapPin,
  Search,
  Users,
  X,
} from "lucide-react";
import {
  buildGoogleCalendarUrl,
  buildIcsCalendar,
  formatShiftTimeRange,
  type CalendarEventItem,
} from "@/lib/events/calendar";
import {
  formatDegreeAndMajor,
  groupTutoringShiftsByWindow,
  type PublicTutorInfo,
  type PublicTutoringShift,
} from "@/lib/events/tutoring-shared";
import {
  submitStudentTutoringSignupAction,
  type StudentTutoringSignupResult,
} from "@/app/tutoring/actions";
import type {
  TutoringDemandEntry,
  TutoringQueueCounts,
  TutoringQueueSignup,
} from "@/lib/events/tutoring";
import { useAuthProfile } from "@/components/providers/auth-profile-provider";
import { EmptyState } from "@/components/ui/empty-state";
import { TutorProfileDrawer } from "@/components/services/tutoring-tutor-drawer";
import { runViewTransition } from "@/lib/ui/view-transition";

// Code-split officer queue & demand heatmap so public visitors never download officer JS (T3.1)
const DemandHeatmapCard = dynamic(
  () =>
    import("@/components/services/tutoring-officer-panels").then(
      (mod) => mod.DemandHeatmapCard
    ),
  { ssr: false }
);

const ShiftCheckInQueue = dynamic(
  () =>
    import("@/components/services/tutoring-officer-panels").then(
      (mod) => mod.ShiftCheckInQueue
    ),
  { ssr: false }
);

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function sortAlpha(values: Iterable<string>): string[] {
  return Array.from(new Set(values)).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );
}

function tutorCourses(t: PublicTutorInfo): string[] {
  return [
    ...t.eecs_courses_taken,
    ...t.eecs_special_topics.map((s) => s.code),
    ...t.non_eecs_courses,
  ];
}

function computeQueueCounts(
  signups: TutoringQueueSignup[] | undefined,
  fallback: TutoringQueueCounts | undefined
): TutoringQueueCounts {
  if (!signups) {
    return fallback ?? { scheduled: 0, waiting: 0, in_session: 0, completed: 0 };
  }
  const counts: TutoringQueueCounts = {
    scheduled: 0,
    waiting: 0,
    in_session: 0,
    completed: 0,
  };
  for (const s of signups) {
    if (s.queue_status === "scheduled") counts.scheduled += 1;
    else if (s.queue_status === "waiting") counts.waiting += 1;
    else if (s.queue_status === "in_session") counts.in_session += 1;
    else if (s.queue_status === "completed") counts.completed += 1;
  }
  return counts;
}

const INPUT_CLASS =
  "min-h-[44px] w-full border px-3 font-ui text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const INPUT_STYLE: React.CSSProperties = {
  borderColor: "var(--border-rule)",
  backgroundColor: "var(--bg-canvas)",
  color: "var(--text-primary)",
};

function Chip({
  children,
  highlight,
}: {
  children: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <span
      className="border px-2 py-0.5 font-tech text-xs font-semibold"
      style={{
        borderColor: highlight ? "var(--brand-gold)" : "var(--border-rule)",
        backgroundColor: "var(--bg-canvas)",
        color: "var(--brand-ieee-blue)",
      }}
    >
      {children}
    </span>
  );
}

/**
 * Clean 1-click Tutor Card opening the native <dialog> TutorProfileDrawer (T3.1).
 * Surfaces matched/top courses immediately without 3-level nested accordions.
 */
function TutorSummaryCard({
  tutor,
  activeCourse,
  onSelect,
}: {
  tutor: PublicTutorInfo;
  activeCourse: string;
  onSelect: () => void;
}) {
  const degree = formatDegreeAndMajor(tutor.academic_stage, tutor.major);
  const allCourses = tutorCourses(tutor);
  const previewCourses = React.useMemo(() => {
    const ordered =
      activeCourse !== "all"
        ? [
            ...allCourses.filter((c) => c === activeCourse),
            ...allCourses.filter((c) => c !== activeCourse),
          ]
        : allCourses;
    return ordered.slice(0, 3);
  }, [allCourses, activeCourse]);
  const extraCount = Math.max(0, allCourses.length - previewCourses.length);

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex min-h-[72px] w-full flex-col gap-2.5 border p-3 text-left transition-colors hover:border-[var(--brand-ieee-blue)]"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
      }}
    >
      <div className="flex w-full items-center gap-3">
        {tutor.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={tutor.avatar_url}
            alt=""
            width={40}
            height={40}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="h-10 w-10 shrink-0 border object-cover"
            style={{ borderColor: "var(--border-rule)" }}
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#002855] font-tech text-xs font-bold text-[#FFC72C]"
          >
            {getInitials(tutor.full_name)}
          </div>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold group-hover:underline">
            {tutor.full_name}
          </span>
          {degree && (
            <span
              className="block truncate text-xs leading-snug"
              style={{ color: "var(--text-secondary)" }}
            >
              {degree}
            </span>
          )}
        </span>
        <ChevronRight
          className="h-4 w-4 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100"
          style={{ color: "var(--brand-ieee-blue)" }}
          aria-hidden="true"
        />
      </div>

      {previewCourses.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {previewCourses.map((c) => (
            <Chip key={c} highlight={c === activeCourse}>
              {c}
            </Chip>
          ))}
          {extraCount > 0 && (
            <span
              className="font-tech text-xs tabular-nums"
              style={{ color: "var(--text-muted)" }}
            >
              +{extraCount} more
            </span>
          )}
        </div>
      )}
    </button>
  );
}

function SignupForm({
  shift,
  preferredAdvisor,
  onClose,
}: {
  shift: PublicTutoringShift;
  preferredAdvisor: string;
  onClose: () => void;
}) {
  const uid = React.useId();
  const [state, formAction, pending] = React.useActionState<
    StudentTutoringSignupResult | null,
    FormData
  >(submitStudentTutoringSignupAction, null);
  const fe = state?.fieldErrors;

  if (state?.ok) {
    return (
      <div
        role="status"
        className="space-y-2 border p-4 text-sm"
        style={{
          borderColor: "var(--brand-ieee-blue)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <p className="font-semibold">{state.message}</p>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] font-tech text-xs font-bold uppercase underline"
          style={{ color: "var(--brand-ieee-blue)" }}
        >
          Close
        </button>
      </div>
    );
  }

  const label = "block font-tech text-xs font-bold uppercase tracking-wider";

  return (
    <form
      action={formAction}
      className="space-y-3 border p-4"
      style={{
        borderColor: "var(--brand-ieee-blue)",
        backgroundColor: "var(--bg-surface)",
      }}
    >
      <input type="hidden" name="shift_id" value={shift.shift_id} />
      <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
        Free and no account needed. Let us know you&apos;re coming so advisors
        can prepare. Walk-ins are welcome too.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={`${uid}-name`} className={label}>
            Name *
          </label>
          <input
            id={`${uid}-name`}
            name="student_name"
            required
            maxLength={120}
            autoComplete="name"
            aria-invalid={Boolean(fe?.student_name)}
            className={INPUT_CLASS}
            style={INPUT_STYLE}
          />
          {fe?.student_name && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {fe.student_name}
            </p>
          )}
        </div>
        <div className="space-y-1">
          <label htmlFor={`${uid}-email`} className={label}>
            Email *
          </label>
          <input
            id={`${uid}-email`}
            name="student_email"
            type="email"
            required
            maxLength={200}
            autoComplete="email"
            aria-invalid={Boolean(fe?.student_email)}
            className={INPUT_CLASS}
            style={INPUT_STYLE}
          />
          {fe?.student_email && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {fe.student_email}
            </p>
          )}
        </div>
        <div className="space-y-1">
          <label htmlFor={`${uid}-topic`} className={label}>
            Course or Topic
          </label>
          <input
            id={`${uid}-topic`}
            name="course_or_topic"
            maxLength={120}
            list={`${uid}-courses`}
            placeholder="e.g. EECS 281, grad school advice"
            className={INPUT_CLASS}
            style={INPUT_STYLE}
          />
          <datalist id={`${uid}-courses`}>
            {shift.covered_courses.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div className="space-y-1">
          <label htmlFor={`${uid}-advisor`} className={label}>
            Preferred Advisor / Tutor (optional)
          </label>
          <select
            id={`${uid}-advisor`}
            name="preferred_advisor_name"
            defaultValue={preferredAdvisor}
            key={preferredAdvisor}
            className={`${INPUT_CLASS} select-clean pr-10`}
            style={INPUT_STYLE}
          >
            <option value="">No preference</option>
            {shift.tutors.map((t) => (
              <option key={t.profile_id} value={t.full_name}>
                {t.full_name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="space-y-1">
        <label htmlFor={`${uid}-notes`} className={label}>
          What would you like to talk about?
        </label>
        <textarea
          id={`${uid}-notes`}
          name="notes"
          rows={3}
          maxLength={1000}
          className={`${INPUT_CLASS} py-2`}
          style={INPUT_STYLE}
        />
      </div>
      {state && !state.ok && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="min-h-[44px] bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-60"
        >
          {pending ? "Submitting…" : "Submit Sign-Up"}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] px-3 font-tech text-xs font-bold uppercase underline"
          style={{ color: "var(--text-secondary)" }}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function ShiftCard({
  shift,
  tutors,
  filtersActive,
  activeFilters,
  queueCounts,
  signups,
  canManageQueue,
  onInspectTutor,
  requestedAdvisor,
  onClearRequestedAdvisor,
}: {
  shift: PublicTutoringShift;
  tutors: PublicTutorInfo[];
  filtersActive: boolean;
  activeFilters: { course: string; topic: string };
  queueCounts?: TutoringQueueCounts;
  signups?: TutoringQueueSignup[];
  canManageQueue?: boolean;
  onInspectTutor: (tutor: PublicTutorInfo, shiftId: string) => void;
  requestedAdvisor: string | null;
  onClearRequestedAdvisor: () => void;
}) {
  const signupId = React.useId();
  const [signupOpen, setSignupOpen] = React.useState(false);
  const [advisor, setAdvisor] = React.useState("");
  const [localSignups, setLocalSignups] = React.useState<
    TutoringQueueSignup[] | undefined
  >(signups);

  React.useEffect(() => {
    setLocalSignups(signups);
  }, [signups]);

  React.useEffect(() => {
    if (requestedAdvisor !== null) {
      setAdvisor(requestedAdvisor);
      setSignupOpen(true);
      onClearRequestedAdvisor();
      requestAnimationFrame(() =>
        document
          .getElementById(signupId)
          ?.scrollIntoView({ behavior: "smooth", block: "center" })
      );
    }
  }, [requestedAdvisor, onClearRequestedAdvisor, signupId]);

  const liveCounts = computeQueueCounts(localSignups, queueCounts);
  const queueParts: string[] = [];
  if (liveCounts.waiting > 0) queueParts.push(`${liveCounts.waiting} waiting`);
  if (liveCounts.in_session > 0)
    queueParts.push(`${liveCounts.in_session} in session`);
  if (liveCounts.completed > 0)
    queueParts.push(`${liveCounts.completed} completed`);

  const calItem: CalendarEventItem = {
    uid: `tutoring-${shift.shift_id}`,
    title: shift.event_title,
    description:
      (shift.description ? `${shift.description}\n\n` : "") +
      `Details: https://hkn.eecs.umich.edu/events/${shift.event_id}`,
    location: shift.location,
    startTime: shift.start_time,
    endTime: shift.end_time,
  };
  const googleUrl = buildGoogleCalendarUrl(calItem);
  const icsHref = React.useMemo(
    () =>
      `data:text/calendar;charset=utf-8,${encodeURIComponent(
        buildIcsCalendar([calItem], "IEEE-HKN Advising & Peer Tutoring")
      )}`,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shift.shift_id, shift.start_time, shift.end_time, shift.location]
  );

  const actionClass =
    "inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-surface)]";

  return (
    <article
      className="space-y-4 border p-5"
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
            <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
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
            {queueParts.length > 0 && (
              <span
                className="inline-flex items-center gap-1.5 border px-2 py-0.5 font-tech text-xs font-semibold tabular-nums"
                style={{
                  borderColor:
                    liveCounts.waiting > 0 || liveCounts.in_session > 0
                      ? "var(--brand-gold)"
                      : "var(--border-rule)",
                  backgroundColor:
                    liveCounts.waiting > 0 || liveCounts.in_session > 0
                      ? "color-mix(in srgb, var(--brand-gold) 16%, transparent)"
                      : "var(--bg-surface)",
                  color:
                    liveCounts.waiting > 0 || liveCounts.in_session > 0
                      ? "var(--brand-gold-ink)"
                      : "var(--text-secondary)",
                }}
              >
                <span>Live Queue:</span>
                <span>{queueParts.join(" · ")}</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={googleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={actionClass}
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--brand-ieee-blue)",
            }}
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            Add to Google Calendar
            <span className="sr-only"> (opens in new tab)</span>
          </a>
          <a
            href={icsHref}
            download={`hkn-advising-tutoring-${shift.shift_id}.ics`}
            className={actionClass}
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--brand-ieee-blue)",
            }}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            .ics
          </a>
        </div>
      </div>

      {shift.covered_courses.length > 0 && (
        <div className="space-y-1.5">
          <div
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Courses Covered This Shift
          </div>
          <div className="flex flex-wrap gap-1.5">
            {shift.covered_courses.map((course) => (
              <Chip key={course} highlight={course === activeFilters.course}>
                {course}
              </Chip>
            ))}
          </div>
        </div>
      )}

      <div
        className="space-y-2 border-t pt-3.5"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Advisors &amp; Tutors ({tutors.length}
              {filtersActive && tutors.length !== shift.tutors.length
                ? ` of ${shift.tutors.length}`
                : ""}
              )
            </span>
          </div>
          {tutors.length > 0 && (
            <span
              className="font-tech text-xs"
              style={{ color: "var(--text-muted)" }}
            >
              Select a tutor for full bio &amp; courses
            </span>
          )}
        </div>
        {tutors.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            No advisors or tutors have signed up for this shift yet. Walk-ins
            are still welcome in the EECS Atrium.
          </p>
        ) : (
          <div className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tutors.map((tutor) => (
              <TutorSummaryCard
                key={`${shift.shift_id}-${tutor.profile_id}`}
                tutor={tutor}
                activeCourse={activeFilters.course}
                onSelect={() => onInspectTutor(tutor, shift.shift_id)}
              />
            ))}
          </div>
        )}
      </div>

      {canManageQueue && localSignups && localSignups.length > 0 && (
        <ShiftCheckInQueue
          signups={localSignups}
          onSignupsChange={(next) => setLocalSignups(next)}
        />
      )}

      <div
        id={signupId}
        className="space-y-3 border-t pt-3.5"
        style={{ borderColor: "var(--border-rule)" }}
      >
        {signupOpen ? (
          <SignupForm
            shift={shift}
            preferredAdvisor={advisor}
            onClose={() => setSignupOpen(false)}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setAdvisor("");
                setSignupOpen(true);
              }}
              aria-expanded={false}
              className="min-h-[44px] bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
            >
              Sign Up to Attend
            </button>
            <Link
              href={`/events/${shift.event_id}`}
              className="inline-flex min-h-[44px] items-center font-ui text-xs font-semibold hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Shift details / IEEE-HKN member RSVP →
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}

interface TutoringQueueStatusResponse {
  canManageQueue: boolean;
  canViewDemandHeatmap: boolean;
  queueCountsByShift: Record<string, TutoringQueueCounts>;
  signupsByShift: Record<string, TutoringQueueSignup[]>;
  demandHeatmap: TutoringDemandEntry[];
}

export function TutoringScheduleClient({
  shifts,
  queueCountsByShift,
  signupsByShift,
  demandHeatmap,
  canManageQueue = false,
  canViewDemandHeatmap = false,
  serverNowIso,
}: {
  shifts: PublicTutoringShift[];
  queueCountsByShift?: Record<string, TutoringQueueCounts>;
  signupsByShift?: Record<string, TutoringQueueSignup[]>;
  demandHeatmap?: TutoringDemandEntry[];
  canManageQueue?: boolean;
  canViewDemandHeatmap?: boolean;
  serverNowIso?: string;
}) {
  const { profile } = useAuthProfile();
  const [liveQueueStatus, setLiveQueueStatus] =
    React.useState<TutoringQueueStatusResponse | null>(null);
  const [referenceNowMs, setReferenceNowMs] = React.useState<number>(() =>
    serverNowIso ? Date.parse(serverNowIso) : Date.now()
  );
  const [course, setCourse] = React.useState("all");
  const [major, setMajor] = React.useState("all");
  const [topic, setTopic] = React.useState("all");
  const [query, setQuery] = React.useState("");
  const deferredQuery = React.useDeferredValue(query);

  // Slide-over tutor drawer state (T3.1)
  const [drawerState, setDrawerState] = React.useState<{
    tutor: PublicTutorInfo;
    shiftId: string;
  } | null>(null);
  const [signupRequest, setSignupRequest] = React.useState<{
    shiftId: string;
    advisorName: string;
  } | null>(null);

  React.useEffect(() => {
    setReferenceNowMs(Date.now());
    const params = new URLSearchParams(window.location.search);
    const c = params.get("course");
    if (c) setCourse(c);
  }, []);

  // Hydrate officer/member queue permissions client-side so /tutoring remains static ISR (P3)
  React.useEffect(() => {
    if (!profile) {
      setLiveQueueStatus(null);
      return;
    }

    let cancelled = false;
    fetch("/api/tutoring/queue-status", {
      credentials: "same-origin",
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: TutoringQueueStatusResponse | null) => {
        if (!cancelled && data) setLiveQueueStatus(data);
      })
      .catch(() => {
        // Keep public state cleanly on transient errors
      });

    return () => {
      cancelled = true;
    };
  }, [profile]);

  const effectiveQueueCounts =
    liveQueueStatus?.queueCountsByShift &&
    Object.keys(liveQueueStatus.queueCountsByShift).length > 0
      ? liveQueueStatus.queueCountsByShift
      : queueCountsByShift;
  const effectiveSignups = liveQueueStatus?.signupsByShift ?? signupsByShift;
  const effectiveDemandHeatmap =
    liveQueueStatus?.demandHeatmap ?? demandHeatmap;
  const effectiveCanManageQueue =
    liveQueueStatus?.canManageQueue ?? canManageQueue;
  const effectiveCanViewDemandHeatmap =
    liveQueueStatus?.canViewDemandHeatmap ?? canViewDemandHeatmap;

  const { options, popularCourses } = React.useMemo(() => {
    const courses = new Set<string>();
    const courseCounts = new Map<string, number>();
    const majors = new Set<string>();
    const topics = new Set<string>();
    for (const s of shifts) {
      for (const t of s.tutors) {
        for (const c of tutorCourses(t)) {
          courses.add(c);
          courseCounts.set(c, (courseCounts.get(c) ?? 0) + 1);
        }
        if (t.major) majors.add(t.major);
        t.contact_topics.forEach((x) => topics.add(x));
      }
    }
    const topCourses = Array.from(courseCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6)
      .map(([code]) => code);

    return {
      options: {
        courses: sortAlpha(courses),
        majors: sortAlpha(majors),
        topics: sortAlpha(topics),
      },
      popularCourses: topCourses,
    };
  }, [shifts]);

  const filtersActive =
    course !== "all" ||
    major !== "all" ||
    topic !== "all" ||
    query.trim() !== "";

  const clearAll = React.useCallback(() => {
    runViewTransition(() => {
      setCourse("all");
      setMajor("all");
      setTopic("all");
      setQuery("");
    });
  }, []);

  const clearSignupRequest = React.useCallback(() => {
    setSignupRequest(null);
  }, []);

  const filtered = React.useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    const matches = (t: PublicTutorInfo) => {
      if (course !== "all" && !tutorCourses(t).includes(course)) return false;
      if (major !== "all" && t.major !== major) return false;
      if (topic !== "all" && !t.contact_topics.includes(topic)) return false;
      if (q) {
        const hay = [
          t.full_name,
          t.major ?? "",
          t.bio ?? "",
          ...t.interests,
          ...t.contact_topics,
          ...tutorCourses(t),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    };
    const result: { shift: PublicTutoringShift; tutors: PublicTutorInfo[] }[] =
      [];
    for (const shift of shifts) {
      if (!filtersActive) {
        result.push({ shift, tutors: shift.tutors });
        continue;
      }
      const tutors = shift.tutors.filter(matches);
      if (tutors.length > 0) result.push({ shift, tutors });
    }
    return result;
  }, [shifts, course, major, topic, deferredQuery, filtersActive]);

  const groups = React.useMemo(
    () => groupTutoringShiftsByWindow(filtered, new Date(referenceNowMs)),
    [filtered, referenceNowMs]
  );

  if (shifts.length === 0) {
    return (
      <EmptyState
        title="No Upcoming Advising & Tutoring Shifts Posted Yet"
        description="Check back soon or browse the full Events schedule for upcoming exam review sessions and drop-in blocks."
        action={
          <Link
            href="/events"
            className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
          >
            View Chapter Events →
          </Link>
        }
      />
    );
  }

  const lbl = "block font-tech text-xs font-bold uppercase tracking-wider";
  const courseMissing = course !== "all" && !options.courses.includes(course);

  return (
    <div className="space-y-6">
      {effectiveCanViewDemandHeatmap && (
        <DemandHeatmapCard entries={effectiveDemandHeatmap ?? []} />
      )}

      {/* Course-First Search & Quick-Filter Bar (T3.1) */}
      <div
        role="search"
        aria-label="Find a course tutor or advisor"
        className="space-y-4 border border-t-2 p-4 sm:p-5"
        style={{
          borderColor: "var(--border-rule)",
          borderTopColor: "var(--brand-ieee-blue)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="space-y-2">
          <label
            htmlFor="tf-search"
            className="block font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Search by Course, Topic, or Tutor
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              aria-hidden="true"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              id="tf-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a course (e.g. EECS 281, EECS 215, EECS 203), topic, or tutor name..."
              className="min-h-[48px] w-full border py-2.5 pl-10 pr-11 font-ui text-sm sm:text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={INPUT_STYLE}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search query"
                className="absolute right-0.5 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center"
                style={{ color: "var(--text-muted)" }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {popularCourses.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span
                className="font-tech text-xs uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Popular:
              </span>
              {popularCourses.map((code) => {
                const active = course === code;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      runViewTransition(() =>
                        setCourse(active ? "all" : code)
                      )
                    }
                    className={
                      active
                        ? "inline-flex min-h-[44px] items-center bg-[#002855] px-3 font-tech text-xs font-bold uppercase text-white dark:bg-[#FFC72C] dark:text-[#002855]"
                        : "inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-semibold uppercase transition-colors hover:bg-[var(--bg-canvas)]"
                    }
                    style={
                      active
                        ? undefined
                        : {
                            borderColor: "var(--border-rule)",
                            backgroundColor: "var(--bg-canvas)",
                            color: "var(--brand-ieee-blue)",
                          }
                    }
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div
          className="grid gap-3 border-t pt-3.5 sm:grid-cols-3"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div className="space-y-1">
            <label htmlFor="tf-course" className={lbl}>
              Course Taken
            </label>
            <select
              id="tf-course"
              value={course}
              onChange={(e) =>
                runViewTransition(() => setCourse(e.target.value))
              }
              className={`${INPUT_CLASS} select-clean pr-10`}
              style={INPUT_STYLE}
            >
              <option value="all">All courses</option>
              {courseMissing && <option value={course}>{course}</option>}
              {options.courses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="tf-major" className={lbl}>
              Major
            </label>
            <select
              id="tf-major"
              value={major}
              onChange={(e) =>
                runViewTransition(() => setMajor(e.target.value))
              }
              className={`${INPUT_CLASS} select-clean pr-10`}
              style={INPUT_STYLE}
            >
              <option value="all">All majors</option>
              {options.majors.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="tf-topic" className={lbl}>
              Advising Topic
            </label>
            <select
              id="tf-topic"
              value={topic}
              onChange={(e) =>
                runViewTransition(() => setTopic(e.target.value))
              }
              className={`${INPUT_CLASS} select-clean pr-10`}
              style={INPUT_STYLE}
            >
              <option value="all">All topics</option>
              {options.topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p
            className="font-tech text-xs uppercase tracking-wider tabular-nums"
            role="status"
            aria-live="polite"
            style={{ color: "var(--text-secondary)" }}
          >
            Showing {filtered.length} of {shifts.length} shifts
          </p>
          {filtersActive && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex min-h-[44px] items-center gap-1 px-2 font-tech text-xs font-bold uppercase underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear all filters
            </button>
          )}
        </div>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          title="No matching advisors or tutors"
          description="Try clearing a filter or searching by course prefix (e.g., EECS 280, EECS 215)."
          action={
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
            >
              Show All Shifts
            </button>
          }
        />
      ) : (
        <div className="space-y-8">
          {groups.map((group) => (
            <div key={group.key} className="space-y-3">
              <div
                className="flex items-center justify-between border-b pb-1.5"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <h3
                  className="font-tech text-xs font-bold uppercase tracking-widest tabular-nums"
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
                {group.items.map(({ shift, tutors }) => (
                  <ShiftCard
                    key={shift.shift_id}
                    shift={shift}
                    tutors={tutors}
                    filtersActive={filtersActive}
                    activeFilters={{ course, topic }}
                    queueCounts={effectiveQueueCounts?.[shift.shift_id]}
                    signups={effectiveSignups?.[shift.shift_id]}
                    canManageQueue={effectiveCanManageQueue}
                    onInspectTutor={(tutor, shiftId) =>
                      setDrawerState({ tutor, shiftId })
                    }
                    requestedAdvisor={
                      signupRequest?.shiftId === shift.shift_id
                        ? signupRequest.advisorName
                        : null
                    }
                    onClearRequestedAdvisor={clearSignupRequest}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Slide-Over Tutor Profile Drawer (T3.1) */}
      <TutorProfileDrawer
        tutor={drawerState?.tutor ?? null}
        activeCourse={course}
        activeTopic={topic}
        onClose={() => setDrawerState(null)}
        onSignUpWith={(advisorName) => {
          if (drawerState) {
            setSignupRequest({ shiftId: drawerState.shiftId, advisorName });
          }
        }}
      />
    </div>
  );
}
