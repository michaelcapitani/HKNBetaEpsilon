"use client";

import * as React from "react";
import Link from "next/link";
import {
  CalendarPlus,
  ChevronDown,
  Clock,
  Download,
  Filter,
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
  deriveClassStanding,
  formatDegreeAndMajor,
  type PublicTutorInfo,
  type PublicTutoringShift,
} from "@/lib/events/tutoring-shared";
import {
  submitStudentTutoringSignupAction,
  type StudentTutoringSignupResult,
} from "@/app/tutoring/actions";

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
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

const INPUT_CLASS =
  "min-h-[44px] w-full border px-3 font-ui text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const INPUT_STYLE: React.CSSProperties = {
  borderColor: "var(--border-rule)",
  backgroundColor: "var(--bg-canvas)",
  color: "var(--text-primary)",
};

function DisclosureToggle({
  label,
  expanded,
  onToggle,
  controls,
  small,
}: {
  label: string;
  expanded: boolean;
  onToggle: () => void;
  controls: string;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      aria-controls={controls}
      className={`flex min-h-[44px] w-full items-center justify-between gap-2 border-t px-1 text-left font-tech font-bold uppercase tracking-wider ${
        small ? "text-[11px]" : "text-xs"
      }`}
      style={{
        borderColor: "var(--border-rule)",
        color: "var(--brand-ieee-blue)",
      }}
    >
      <span>{label}</span>
      <ChevronDown
        className={`h-4 w-4 shrink-0 transition-transform ${
          expanded ? "rotate-180" : ""
        }`}
        aria-hidden="true"
      />
    </button>
  );
}

function Chip({
  children,
  highlight,
}: {
  children: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <span
      className="border px-2 py-0.5 font-tech text-[11px] font-semibold"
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

function MemberCard({
  tutor,
  shiftId,
  activeFilters,
  onSignUpWith,
}: {
  tutor: PublicTutorInfo;
  shiftId: string;
  activeFilters: { course: string; topic: string };
  onSignUpWith: (name: string) => void;
}) {
  const uid = React.useId();
  const [open, setOpen] = React.useState(false);
  const [bioOpen, setBioOpen] = React.useState(false);
  const [coursesOpen, setCoursesOpen] = React.useState(false);

  const degree = formatDegreeAndMajor(tutor.academic_stage, tutor.major);
  const standing = tutor.academic_stage
    ? deriveClassStanding(tutor.academic_stage, tutor.grad_term)
    : null;
  const standingLine = [standing, tutor.grad_term].filter(Boolean).join(" · ");
  const links = [
    { label: "LinkedIn", href: tutor.linkedin_url },
    { label: "GitHub", href: tutor.github_url },
    { label: "Website", href: tutor.website_url },
  ].filter((l): l is { label: string; href: string } => Boolean(l.href));
  const hasBio = Boolean(tutor.bio) || tutor.interests.length > 0;
  const hasCourses =
    tutor.eecs_courses_taken.length > 0 ||
    tutor.eecs_special_topics.length > 0 ||
    tutor.non_eecs_courses.length > 0;

  return (
    <div
      className="border"
      style={{
        borderColor: open ? "var(--brand-ieee-blue)" : "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={`${uid}-panel`}
        className="flex min-h-[56px] w-full items-center gap-3 p-2.5 text-left"
      >
        {tutor.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={tutor.avatar_url}
            alt=""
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
          <span className="block truncate text-sm font-bold">
            {tutor.full_name}
          </span>
          {degree && (
            <span
              className="block text-xs leading-snug"
              style={{ color: "var(--text-secondary)" }}
            >
              {degree}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div id={`${uid}-panel`} className="space-y-3 px-3 pb-3">
          {standingLine && (
            <p className="text-xs font-medium">
              <span style={{ color: "var(--text-muted)" }}>Class standing: </span>
              {standingLine}
            </p>
          )}

          {tutor.contact_topics.length > 0 && (
            <div className="space-y-1.5">
              <div
                className="font-tech text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Ask Me About
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tutor.contact_topics.map((t) => (
                  <Chip key={t} highlight={t === activeFilters.topic}>
                    {t}
                  </Chip>
                ))}
              </div>
            </div>
          )}

          {links.length > 0 && (
            <div className="flex flex-wrap gap-x-4">
              {links.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center font-ui text-xs font-semibold underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  {l.label}
                  <span className="sr-only"> (opens in new tab)</span>
                </a>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => onSignUpWith(tutor.full_name)}
            className="inline-flex min-h-[44px] w-full items-center justify-center bg-[#002855] px-3 font-ui text-xs font-bold uppercase tracking-wider text-white"
            style={{ borderBottom: "3px solid #FFC72C" }}
            data-shift={shiftId}
          >
            Sign up to talk with {firstName(tutor.full_name)}
          </button>

          {hasBio && (
            <div>
              <DisclosureToggle
                small
                label="Bio & Interests"
                expanded={bioOpen}
                onToggle={() => setBioOpen((v) => !v)}
                controls={`${uid}-bio`}
              />
              {bioOpen && (
                <div id={`${uid}-bio`} className="space-y-2 pb-1 text-xs">
                  {tutor.bio && (
                    <p
                      className="whitespace-pre-line leading-relaxed"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {tutor.bio}
                    </p>
                  )}
                  {tutor.interests.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {tutor.interests.map((i) => (
                        <Chip key={i}>{i}</Chip>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {hasCourses && (
            <div>
              <DisclosureToggle
                small
                label="Courses Taken"
                expanded={coursesOpen}
                onToggle={() => setCoursesOpen((v) => !v)}
                controls={`${uid}-courses`}
              />
              {coursesOpen && (
                <div id={`${uid}-courses`} className="space-y-2.5 pb-1">
                  {tutor.eecs_courses_taken.length > 0 && (
                    <CourseGroup
                      title="EECS"
                      items={tutor.eecs_courses_taken}
                      active={activeFilters.course}
                    />
                  )}
                  {tutor.eecs_special_topics.length > 0 && (
                    <CourseGroup
                      title="Special Topics"
                      items={tutor.eecs_special_topics.map(
                        (s) => `${s.code}: ${s.topic}`
                      )}
                      active={activeFilters.course}
                    />
                  )}
                  {tutor.non_eecs_courses.length > 0 && (
                    <CourseGroup
                      title="Non-EECS"
                      items={tutor.non_eecs_courses}
                      active={activeFilters.course}
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CourseGroup({
  title,
  items,
  active,
}: {
  title: string;
  items: string[];
  active: string;
}) {
  return (
    <div className="space-y-1">
      <div
        className="font-tech text-[10px] font-bold uppercase tracking-wider"
        style={{ color: "var(--text-muted)" }}
      >
        {title}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((c) => (
          <Chip key={c} highlight={active !== "all" && c.startsWith(active)}>
            {c}
          </Chip>
        ))}
      </div>
    </div>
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

  const label = "block font-tech text-[11px] font-bold uppercase tracking-wider";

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
            className={INPUT_CLASS}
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
          className="min-h-[44px] bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-60"
          style={{ borderBottom: "3px solid #FFC72C" }}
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
}: {
  shift: PublicTutoringShift;
  tutors: PublicTutorInfo[];
  filtersActive: boolean;
  activeFilters: { course: string; topic: string };
}) {
  const signupId = React.useId();
  const [signupOpen, setSignupOpen] = React.useState(false);
  const [advisor, setAdvisor] = React.useState("");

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
        buildIcsCalendar([calItem], "HKN Advising & Peer Tutoring")
      )}`,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shift.shift_id, shift.start_time, shift.end_time, shift.location]
  );

  const openSignup = (name: string) => {
    setAdvisor(name);
    setSignupOpen(true);
    requestAnimationFrame(() =>
      document
        .getElementById(signupId)
        ?.scrollIntoView({ behavior: "smooth", block: "center" })
    );
  };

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
            className="font-tech text-[11px] font-bold uppercase tracking-wider"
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
        <div
          className="flex items-center gap-1.5 font-tech text-[11px] font-bold uppercase tracking-wider"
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
        {tutors.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            No advisors or tutors have signed up for this shift yet. Walk-ins
            are still welcome in the EECS Atrium.
          </p>
        ) : (
          <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tutors.map((tutor) => (
              <MemberCard
                key={`${shift.shift_id}-${tutor.profile_id}`}
                tutor={tutor}
                shiftId={shift.shift_id}
                activeFilters={activeFilters}
                onSignUpWith={openSignup}
              />
            ))}
          </div>
        )}
      </div>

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
              className="min-h-[44px] bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white"
              style={{ borderBottom: "3px solid #FFC72C" }}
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

export function TutoringScheduleClient({
  shifts,
}: {
  shifts: PublicTutoringShift[];
}) {
  const [course, setCourse] = React.useState("all");
  const [major, setMajor] = React.useState("all");
  const [topic, setTopic] = React.useState("all");
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const c = params.get("course");
    if (c) setCourse(c);
  }, []);

  const options = React.useMemo(() => {
    const courses = new Set<string>();
    const majors = new Set<string>();
    const topics = new Set<string>();
    for (const s of shifts) {
      for (const t of s.tutors) {
        tutorCourses(t).forEach((c) => courses.add(c));
        if (t.major) majors.add(t.major);
        t.contact_topics.forEach((x) => topics.add(x));
      }
    }
    return {
      courses: sortAlpha(courses),
      majors: sortAlpha(majors),
      topics: sortAlpha(topics),
    };
  }, [shifts]);

  const filtersActive =
    course !== "all" || major !== "all" || topic !== "all" || query.trim() !== "";

  const clearAll = () => {
    setCourse("all");
    setMajor("all");
    setTopic("all");
    setQuery("");
  };

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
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
  }, [shifts, course, major, topic, query, filtersActive]);

  const groups = React.useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();
    const endOfToday = startOfToday + 24 * 60 * 60 * 1000;
    const endOfWeek = startOfToday + 7 * 24 * 60 * 60 * 1000;
    const today: typeof filtered = [];
    const week: typeof filtered = [];
    const later: typeof filtered = [];
    for (const item of filtered) {
      const t = new Date(item.shift.start_time).getTime();
      if (t >= startOfToday && t < endOfToday) today.push(item);
      else if (t >= endOfToday && t < endOfWeek) week.push(item);
      else later.push(item);
    }
    return [
      { key: "today", label: "Happening Today", items: today },
      { key: "week", label: "This Week", items: week },
      { key: "later", label: "Later Upcoming", items: later },
    ].filter((g) => g.items.length > 0);
  }, [filtered]);

  if (shifts.length === 0) {
    return (
      <div
        className="space-y-3 border p-8 text-center"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <p className="font-editorial text-xl">
          No Upcoming Advising &amp; Tutoring Shifts Posted Yet
        </p>
        <p
          className="mx-auto max-w-lg text-sm"
          style={{ color: "var(--text-secondary)" }}
        >
          Check back soon or browse the full Events schedule for upcoming exam
          review sessions and drop-in blocks.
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

  const selectClass = INPUT_CLASS;
  const lbl =
    "block font-tech text-[11px] font-bold uppercase tracking-wider";
  const courseMissing = course !== "all" && !options.courses.includes(course);

  return (
    <div className="space-y-6">
      <div
        role="search"
        aria-label="Filter advising and tutoring shifts"
        className="space-y-3 border p-4"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
          <Filter className="h-4 w-4" aria-hidden="true" />
          <span>Find an Advisor or Tutor</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <label htmlFor="tf-search" className={lbl}>
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                aria-hidden="true"
                style={{ color: "var(--text-muted)" }}
              />
              <input
                id="tf-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, interest, topic…"
                className={`${INPUT_CLASS} pl-9`}
                style={INPUT_STYLE}
              />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="tf-course" className={lbl}>
              Course Taken
            </label>
            <select
              id="tf-course"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className={selectClass}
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
              onChange={(e) => setMajor(e.target.value)}
              className={selectClass}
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
              onChange={(e) => setTopic(e.target.value)}
              className={selectClass}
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
        <div className="flex flex-wrap items-center gap-3">
          <p
            className="text-xs"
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
        <div
          className="space-y-2 border p-6 text-center text-sm"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <p style={{ color: "var(--text-secondary)" }}>
            No scheduled advisors or tutors match those filters.
          </p>
          <button
            type="button"
            onClick={clearAll}
            className="min-h-[44px] font-tech text-xs font-bold uppercase underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Show All Shifts
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {groups.map((group) => (
            <div key={group.key} className="space-y-3">
              <div
                className="flex items-center justify-between border-b pb-1.5"
                style={{ borderColor: "var(--border-rule)" }}
              >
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
                {group.items.map(({ shift, tutors }) => (
                  <ShiftCard
                    key={shift.shift_id}
                    shift={shift}
                    tutors={tutors}
                    filtersActive={filtersActive}
                    activeFilters={{ course, topic }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
