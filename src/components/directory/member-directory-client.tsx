"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronDown,
  ExternalLink,
  Github,
  Globe,
  Linkedin,
  Lock,
  Mail,
  Search,
  X,
} from "lucide-react";
import { formatMembershipStatus } from "@/lib/auth/policy";
import {
  formatAcademicStage,
  formatContactTopic,
  getEecsCourseTier,
} from "@/lib/profile/options";
import type { DirectoryMember } from "@/lib/members/types";
import { StatusLabel } from "@/components/ui/status-label";
import { useFocusTrap } from "@/lib/a11y/use-focus-trap";

type ViewerTier = "umich_user" | "hkn_member" | "roster_viewer";
type SegmentKey = "all" | "active_member" | "electee" | "officers" | "alumni";

interface MemberDirectoryClientProps {
  members: DirectoryMember[];
  viewerTier: ViewerTier;
}

const SEGMENTS: ReadonlyArray<{ key: SegmentKey; label: string }> = [
  { key: "all", label: "All" },
  { key: "active_member", label: "Actives" },
  { key: "electee", label: "Electees" },
  { key: "officers", label: "Officers" },
  { key: "alumni", label: "Alumni" },
];

export function MemberDirectoryClient({
  members,
  viewerTier,
}: MemberDirectoryClientProps) {
  const [segment, setSegment] = React.useState<SegmentKey>("all");
  const [query, setQuery] = React.useState("");
  const [termFilter, setTermFilter] = React.useState("all");
  const [majorFilter, setMajorFilter] = React.useState("all");
  const [courseFilter, setCourseFilter] = React.useState("all");
  const [contactOnly, setContactOnly] = React.useState(false);
  const [selected, setSelected] = React.useState<DirectoryMember | null>(null);

  const closeButtonRef = React.useRef<HTMLButtonElement | null>(null);
  const lastTriggerRef = React.useRef<HTMLButtonElement | null>(null);
  const drawerRef = React.useRef<HTMLDivElement | null>(null);

  const isFullDirectory = viewerTier !== "umich_user";

  const initiationTerms = React.useMemo(() => {
    const set = new Set<string>();
    for (const m of members) {
      if (m.initiation_term) set.add(m.initiation_term);
    }
    const seasonRank = (term: string) => {
      const lower = term.toLowerCase();
      if (lower.startsWith("fall")) return 3;
      if (lower.startsWith("summer") || lower.startsWith("spring")) return 2;
      if (lower.startsWith("winter")) return 1;
      return 0;
    };
    return Array.from(set).sort((a, b) => {
      const yearA = Number.parseInt(a.match(/\d{4}/)?.[0] ?? "0", 10);
      const yearB = Number.parseInt(b.match(/\d{4}/)?.[0] ?? "0", 10);
      if (yearA !== yearB) return yearB - yearA;
      return seasonRank(b) - seasonRank(a);
    });
  }, [members]);

  const majors = React.useMemo(() => {
    const set = new Set<string>();
    for (const m of members) {
      if (m.major) set.add(m.major);
    }
    return Array.from(set).sort();
  }, [members]);

  const eecsCourses = React.useMemo(() => {
    const set = new Set<string>();
    for (const m of members) {
      for (const c of m.eecs_courses_taken ?? m.tutoring_courses ?? []) {
        set.add(c);
      }
    }
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );
  }, [members]);

  const segmentCounts = React.useMemo(() => {
    return {
      all: members.length,
      active_member: members.filter((m) => m.membership_status === "active_member")
        .length,
      electee: members.filter((m) => m.membership_status === "electee").length,
      officers: members.filter((m) => m.is_officer).length,
      alumni: members.filter((m) => m.membership_status === "alumni").length,
    };
  }, [members]);

  const filteredMembers = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (segment === "officers" && !m.is_officer) return false;
      if (
        segment !== "all" &&
        segment !== "officers" &&
        m.membership_status !== segment
      ) {
        return false;
      }
      if (isFullDirectory) {
        if (termFilter !== "all" && m.initiation_term !== termFilter) return false;
        if (majorFilter !== "all" && m.major !== majorFilter) return false;
        if (courseFilter !== "all") {
          const taken = m.eecs_courses_taken ?? m.tutoring_courses ?? [];
          if (!taken.includes(courseFilter)) return false;
        }
        if (contactOnly && !m.open_to_contact) return false;
      }
      if (!q) return true;
      return (
        m.full_name.toLowerCase().includes(q) ||
        (m.officer_title ?? "").toLowerCase().includes(q) ||
        formatMembershipStatus(m.membership_status).toLowerCase().includes(q) ||
        (isFullDirectory &&
          ((m.major ?? "").toLowerCase().includes(q) ||
            (m.bio ?? "").toLowerCase().includes(q) ||
            (m.initiation_term ?? "").toLowerCase().includes(q) ||
            formatAcademicStage(m.academic_stage).toLowerCase().includes(q) ||
            (m.interests ?? []).some((i) => i.toLowerCase().includes(q)) ||
            (m.eecs_courses_taken ?? m.tutoring_courses ?? []).some((c) =>
              c.toLowerCase().includes(q)
            ) ||
            (m.eecs_special_topics ?? []).some(
              (t) =>
                t.code.toLowerCase().includes(q) ||
                t.topic.toLowerCase().includes(q)
            ) ||
            (m.non_eecs_courses ?? []).some((c) =>
              c.toLowerCase().includes(q)
            )))
      );
    });
  }, [
    members,
    segment,
    query,
    termFilter,
    majorFilter,
    courseFilter,
    contactOnly,
    isFullDirectory,
  ]);

  const closeDrawer = React.useCallback(() => {
    setSelected(null);
  }, []);

  useFocusTrap(Boolean(selected), drawerRef, closeDrawer, lastTriggerRef);

  function openDrawer(member: DirectoryMember, trigger: HTMLButtonElement) {
    lastTriggerRef.current = trigger;
    setSelected(member);
  }

  return (
    <div className="space-y-6">
      {/* Tiered Visibility Notice for non-HKN @umich.edu users */}
      {viewerTier === "umich_user" && (
        <div
          className="flex flex-wrap items-center justify-between gap-4 border-l-4 p-4 text-sm"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--brand-ieee-blue)",
          }}
        >
          <div className="space-y-1">
            <div className="font-tech text-xs font-bold uppercase tracking-wider">
              UMich Directory Lookup Mode
            </div>
            <p style={{ color: "var(--text-secondary)" }}>
              Signed-in <code className="font-tech">@umich.edu</code> accounts
              can verify member names and chapter status. Full opt-in profiles
              and contact details are restricted to IEEE-HKN members.
            </p>
          </div>
          <Link
            href="/profile"
            className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider hover:opacity-80"
            style={{ borderColor: "var(--border-rule)" }}
          >
            Invited to Elect? Request Status →
          </Link>
        </div>
      )}

      {/* KTP-Inspired Segmented Underline Tabs */}
      <div
        role="tablist"
        aria-label="Filter directory by membership group"
        className="flex flex-wrap gap-6 border-b"
        style={{ borderColor: "var(--border-rule)" }}
      >
        {SEGMENTS.map((tab) => {
          const active = segment === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSegment(tab.key)}
              className="inline-flex min-h-[48px] items-center gap-2 border-b-2 font-ui text-xs font-bold uppercase tracking-wider transition-colors"
              style={{
                borderColor: active ? "var(--brand-gold)" : "transparent",
                color: active ? "var(--text-primary)" : "var(--text-muted)",
              }}
            >
              <span>{tab.label}</span>
              <span
                className="font-tech text-xs tabular-nums"
                style={{ color: "var(--text-muted)" }}
              >
                {segmentCounts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* V1-Style Instant Search & Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isFullDirectory
                ? "Search by name, field of study, EECS class (e.g. 281), or interest..."
                : "Search member name or status..."
            }
            aria-label="Search member directory"
            className="min-h-[44px] w-full border pl-10 pr-3 text-sm"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          />
        </div>

        {isFullDirectory && (
          <div className="flex flex-wrap items-center gap-3">
            {initiationTerms.length > 0 && (
              <div className="relative w-full sm:w-auto">
                <select
                  aria-label="Filter by initiation semester"
                  value={termFilter}
                  onChange={(e) => setTermFilter(e.target.value)}
                  className="min-h-[44px] w-full appearance-none border px-3 pr-10 text-xs font-medium sm:w-auto"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="all">All Initiation Terms</option>
                  {initiationTerms.map((term) => (
                    <option key={term} value={term}>
                      {term}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>
            )}

            {majors.length > 0 && (
              <div className="relative w-full sm:w-auto">
                <select
                  aria-label="Filter by field of study"
                  value={majorFilter}
                  onChange={(e) => setMajorFilter(e.target.value)}
                  className="min-h-[44px] w-full appearance-none border px-3 pr-10 text-xs font-medium sm:w-auto"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="all">All Fields of Study</option>
                  {majors.map((major) => (
                    <option key={major} value={major}>
                      {major}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>
            )}

            {eecsCourses.length > 0 && (
              <div className="relative w-full sm:w-auto">
                <select
                  aria-label="Filter by EECS class taken"
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                  className="min-h-[44px] w-full appearance-none border px-3 pr-10 font-tech text-xs font-medium tabular-nums sm:w-auto"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="all">All EECS Classes</option>
                  {eecsCourses.map((course) => (
                    <option key={course} value={course}>
                      {course}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>
            )}

            <label
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center gap-2 border px-3 text-xs font-medium sm:w-auto"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
                color: "var(--text-primary)",
              }}
            >
              <input
                type="checkbox"
                checked={contactOnly}
                onChange={(e) => setContactOnly(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Open to Contact Only</span>
            </label>
          </div>
        )}
      </div>

      {/* Hairline Directory Ledger */}
      <div
        className="divide-y border-t border-b"
        style={{ borderColor: "var(--border-rule)" }}
      >
        {filteredMembers.map((member) => {
          const initials = member.full_name.slice(0, 2).toUpperCase();

          return (
            <div
              key={member.id}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-4 min-w-0">
                {isFullDirectory && (
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border font-tech text-xs font-bold text-white"
                    style={{
                      backgroundColor: "#002855",
                      borderColor: "var(--border-rule)",
                    }}
                  >
                    {member.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={member.avatar_url}
                        alt={member.full_name}
                        width={44}
                        height={44}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>{initials}</span>
                    )}
                  </div>
                )}

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">
                      {member.full_name}
                    </span>
                    {member.is_officer && (
                      <StatusLabel
                        tone="info"
                        label={member.officer_title || "Officer"}
                      />
                    )}
                    {member.is_advisor &&
                      !(
                        member.is_officer &&
                        /\badvisor\b/i.test(member.officer_title ?? "")
                      ) && (
                      <StatusLabel tone="info" label="Advisor" />
                    )}
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 font-tech text-xs tabular-nums"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <span>{formatMembershipStatus(member.membership_status)}</span>
                    {isFullDirectory && member.major && (
                      <span>· {member.major}</span>
                    )}
                    {isFullDirectory && member.grad_term && (
                      <span>· Class of {member.grad_term}</span>
                    )}
                    {isFullDirectory && member.initiation_term && (
                      <span>· Initiated {member.initiation_term}</span>
                    )}
                  </div>
                </div>
              </div>

              {isFullDirectory && (
                <div className="flex items-center gap-3 shrink-0">
                  <StatusLabel
                    tone={member.open_to_contact ? "approved" : "neutral"}
                    label={member.open_to_contact ? "Contact" : "Private"}
                  />
                  <button
                    type="button"
                    onClick={(e) => openDrawer(member, e.currentTarget)}
                    className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider hover:opacity-80"
                    style={{
                      borderColor: "var(--border-rule)",
                      color: "var(--brand-ieee-blue)",
                    }}
                  >
                    View Profile →
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {filteredMembers.length === 0 && (
          <p
            className="py-10 text-center text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            No chapter members match the current search or filters.
          </p>
        )}
      </div>

      {/* Focus-Trapped Slide-Over Profile Drawer (HKN Members & Roster Viewers Only) */}
      {selected && isFullDirectory && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50"
          onClick={closeDrawer}
        >
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-drawer-title"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col overflow-y-auto border-l"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          >
            {/* Drawer Header */}
            <div className="flex items-start justify-between gap-4 bg-[#002855] p-6 text-white">
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden border border-white/25 bg-[#071629] font-tech text-sm font-bold">
                  {selected.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selected.avatar_url}
                      alt={selected.full_name}
                      width={56}
                      height={56}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{selected.full_name.slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
                    {formatMembershipStatus(selected.membership_status)}
                  </div>
                  <h2
                    id="profile-drawer-title"
                    className="truncate font-editorial text-2xl"
                  >
                    {selected.full_name}
                  </h2>
                  {selected.is_officer && (
                    <div className="text-xs text-slate-200">
                      {selected.officer_title || "Chapter Officer"}
                    </div>
                  )}
                </div>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={closeDrawer}
                aria-label="Close profile drawer"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center border border-white/25 text-white hover:bg-white/10"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 space-y-6 p-6">
              <dl
                className="grid grid-cols-2 gap-4 border-b pb-5 text-xs"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <div>
                  <dt
                    className="font-tech uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Major
                  </dt>
                  <dd className="mt-1 font-medium">{selected.major || "—"}</dd>
                </div>
                <div>
                  <dt
                    className="font-tech uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Graduation
                  </dt>
                  <dd className="mt-1 font-medium">
                    {selected.grad_term || "—"}
                  </dd>
                </div>
                <div>
                  <dt
                    className="font-tech uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Initiation Term
                  </dt>
                  <dd className="mt-1 font-medium">
                    {selected.initiation_term || "—"}
                  </dd>
                </div>
                <div>
                  <dt
                    className="font-tech uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Contact Status
                  </dt>
                  <dd className="mt-1">
                    <StatusLabel
                      tone={selected.open_to_contact ? "approved" : "neutral"}
                      label={selected.open_to_contact ? "Contact" : "Private"}
                    />
                  </dd>
                </div>
              </dl>

              {selected.officer_description && (
                <div className="space-y-1">
                  <div
                    className="font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Officer Responsibilities
                  </div>
                  <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                    {selected.officer_description}
                  </p>
                </div>
              )}

              {selected.bio && (
                <div className="space-y-1">
                  <div
                    className="font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Bio
                  </div>
                  <p
                    className="text-sm leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {selected.bio}
                  </p>
                </div>
              )}

              {selected.interests && selected.interests.length > 0 && (
                <div className="space-y-2">
                  <div
                    className="font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Interests
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.interests.map((tag) => (
                      <span
                        key={tag}
                        className="border px-2 py-1 font-tech text-xs"
                        style={{ borderColor: "var(--border-rule)" }}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {((selected.eecs_courses_taken &&
                selected.eecs_courses_taken.length > 0) ||
                (selected.tutoring_courses &&
                  selected.tutoring_courses.length > 0)) && (
                <div className="space-y-2">
                  <div
                    className="font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    EECS Classes Taken
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(selected.eecs_courses_taken &&
                    selected.eecs_courses_taken.length > 0
                      ? selected.eecs_courses_taken
                      : (selected.tutoring_courses ?? [])
                    ).map((course) => {
                      const tier = getEecsCourseTier(course);
                      return (
                        <span
                          key={course}
                          className="border px-2 py-1 font-tech text-xs font-semibold tabular-nums"
                          style={{
                            borderColor:
                              tier === "mde"
                                ? "var(--brand-gold)"
                                : tier === "upper"
                                  ? "#0D9488"
                                  : tier === "grad"
                                    ? "var(--brand-scarlet)"
                                    : "var(--brand-ieee-blue)",
                            backgroundColor: "var(--bg-surface)",
                            color:
                              tier === "mde"
                                ? "var(--brand-gold-ink)"
                                : tier === "upper"
                                  ? "var(--brand-ieee-blue)"
                                  : tier === "grad"
                                    ? "var(--brand-scarlet)"
                                    : "var(--brand-ieee-blue)",
                          }}
                        >
                          {course}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {selected.eecs_special_topics &&
                selected.eecs_special_topics.length > 0 && (
                  <div className="space-y-2">
                    <div
                      className="font-tech text-xs font-bold uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      EECS Special Topics
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.eecs_special_topics.map((st, idx) => (
                        <span
                          key={`${st.code}-${idx}`}
                          className="border px-2 py-1 font-tech text-xs font-semibold"
                          style={{
                            borderColor: "var(--border-rule)",
                            backgroundColor: "var(--bg-surface)",
                          }}
                        >
                          {st.code}: {st.topic}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              {selected.non_eecs_courses &&
                selected.non_eecs_courses.length > 0 && (
                  <div className="space-y-2">
                    <div
                      className="font-tech text-xs font-bold uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Non-EECS Courses
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.non_eecs_courses.map((course) => (
                        <span
                          key={course}
                          className="border px-2 py-1 font-tech text-xs"
                          style={{ borderColor: "var(--border-rule)" }}
                        >
                          {course}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              {selected.contact_topics && selected.contact_topics.length > 0 && (
                <div className="space-y-2">
                  <div
                    className="font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Open to Contact For
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.contact_topics.map((topic) => (
                      <span
                        key={topic}
                        className="border px-2 py-1 font-ui text-xs font-medium"
                        style={{
                          borderColor: "var(--brand-gold)",
                          backgroundColor: "var(--bg-surface)",
                        }}
                      >
                        {formatContactTopic(topic)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {selected.is_self && (
                <div className="pt-1">
                  <Link
                    href="/profile"
                    className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    Edit My Profile →
                  </Link>
                </div>
              )}

              {selected.awards && selected.awards.length > 0 && (
                <div className="space-y-2">
                  <div
                    className="font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Awards Received
                  </div>
                  <ul className="space-y-1.5">
                    {selected.awards.map((award) => (
                      <li
                        key={award.id}
                        className="border-l-2 pl-3 text-xs space-y-0.5"
                        style={{ borderColor: "var(--brand-gold)" }}
                      >
                        <div className="font-semibold">
                          {award.title}
                          {award.term ? ` (${award.term})` : ""}
                        </div>
                        {award.description && (
                          <div style={{ color: "var(--text-secondary)" }}>
                            {award.description}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selected.officer_history &&
                selected.officer_history.length > 0 && (
                  <div className="space-y-2">
                    <div
                      className="font-tech text-xs font-bold uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Officer &amp; Leadership History
                    </div>
                    <ul className="space-y-1.5">
                      {selected.officer_history.map((pos) => (
                        <li
                          key={pos.id}
                          className="border-l-2 pl-3 text-xs space-y-0.5"
                          style={{ borderColor: "var(--brand-ieee-blue)" }}
                        >
                          <div className="font-semibold">
                            {pos.role_title}
                            {pos.term ? ` · ${pos.term}` : ""}
                          </div>
                          {pos.notes && (
                            <div style={{ color: "var(--text-secondary)" }}>
                              {pos.notes}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              {/* Contact Section */}
              <div
                className="space-y-3 border-t pt-5"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <div
                  className="font-tech text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  Contact & Links
                </div>

                {selected.email ? (
                  <div className="space-y-2 text-sm">
                    {!selected.open_to_contact && viewerTier === "roster_viewer" && (
                      <p
                        className="border-l-2 pl-2 text-xs"
                        style={{
                          borderColor: "var(--brand-gold)",
                          color: "var(--text-muted)",
                        }}
                      >
                        Member has set directory privacy to Private. Visible to
                        you due to Officer/Admin roster permissions.
                      </p>
                    )}

                    <a
                      href={`mailto:${selected.email}`}
                      className="flex min-h-[44px] items-center gap-3 border px-3 hover:opacity-80"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate font-tech text-xs">
                        {selected.email}
                      </span>
                    </a>

                    {selected.linkedin_url && (
                      <a
                        href={selected.linkedin_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[44px] items-center justify-between gap-3 border px-3 hover:opacity-80"
                        style={{ borderColor: "var(--border-rule)" }}
                      >
                        <span className="flex items-center gap-3 text-xs font-semibold">
                          <Linkedin className="h-4 w-4 shrink-0" aria-hidden="true" />
                          LinkedIn Profile
                        </span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}

                    {selected.github_url && (
                      <a
                        href={selected.github_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[44px] items-center justify-between gap-3 border px-3 hover:opacity-80"
                        style={{ borderColor: "var(--border-rule)" }}
                      >
                        <span className="flex items-center gap-3 text-xs font-semibold">
                          <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
                          GitHub Profile
                        </span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}

                    {selected.website_url && (
                      <a
                        href={selected.website_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[44px] items-center justify-between gap-3 border px-3 hover:opacity-80"
                        style={{ borderColor: "var(--border-rule)" }}
                      >
                        <span className="flex items-center gap-3 text-xs font-semibold">
                          <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
                          Personal Website
                        </span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                ) : (
                  <div
                    className="flex items-start gap-2 border p-4 text-xs"
                    style={{
                      borderColor: "var(--border-rule)",
                      color: "var(--text-muted)",
                    }}
                  >
                    <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      This member has chosen to keep their contact information
                      private (Do Not Contact).
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
