"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Plus,
  Search,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import type { UserProfile } from "@/lib/auth/policy";
import {
  ACADEMIC_STAGE_OPTIONS,
  CONTACT_METHOD_OPTIONS,
  CONTACT_TOPIC_OPTIONS,
  CONTACT_VISIBILITY_OPTIONS,
  EECS_COURSE_CATALOG,
  EECS_SPECIAL_TOPIC_CODES,
  FIELD_OF_STUDY_OPTIONS,
  TERM_SEASONS,
  TERM_YEAR_OPTIONS,
  formatTermString,
  getEecsCourseTier,
  isTutoringEligibleCourse,
  parseTermString,
  resolveAcademicStage,
  sanitizeSpecialTopics,
  type AcademicStage,
  type ContactVisibility,
  type SpecialTopicCode,
  type SpecialTopicEntry,
} from "@/lib/profile/options";
import {
  updateOwnProfileAction,
  uploadOwnAvatarAction,
} from "@/app/profile/actions";
import { compressAvatarFile } from "@/lib/profile/avatar-compression";

interface ProfileEditorFormProps {
  profile: UserProfile;
  mode: "onboarding" | "profile";
  nextPath?: string;
}

const EMAIL_PREF_OPTIONS = [
  {
    key: "reimbursements",
    label: "Reimbursements",
    description: "Status updates when receipts are approved, paid, or need revision.",
  },
  {
    key: "requirements",
    label: "Requirement Reviews",
    description: "Updates on submitted proofs, credits, and electing milestones.",
  },
  {
    key: "events",
    label: "Event & Waitlist Updates",
    description: "Shift reminders, schedule changes, and waitlist promotions.",
  },
  {
    key: "elections",
    label: "Elections & Polls",
    description: "Notifications when chapter ballots or polls open.",
  },
  {
    key: "announcements",
    label: "Chapter Announcements",
    description: "General news and notices from IEEE-HKN Beta Epsilon officers.",
  },
] as const;

type EmailPrefKey = (typeof EMAIL_PREF_OPTIONS)[number]["key"];
type EmailPrefsState = Record<EmailPrefKey, boolean>;

function tierBadgeStyle(code: string): React.CSSProperties {
  const tier = getEecsCourseTier(code);
  if (tier === "mde") {
    return {
      borderColor: "var(--brand-gold)",
      backgroundColor: "color-mix(in srgb, var(--brand-gold) 18%, transparent)",
      color: "var(--brand-gold-ink)",
    };
  }
  if (tier === "upper") {
    return {
      borderColor: "#0D9488",
      backgroundColor: "color-mix(in srgb, #0D9488 14%, transparent)",
      color: "var(--brand-ieee-blue)",
    };
  }
  if (tier === "grad") {
    return {
      borderColor: "var(--brand-scarlet)",
      backgroundColor:
        "color-mix(in srgb, var(--brand-scarlet) 14%, transparent)",
      color: "var(--brand-scarlet)",
    };
  }
  return {
    borderColor: "var(--brand-ieee-blue)",
    backgroundColor:
      "color-mix(in srgb, var(--brand-ieee-blue) 12%, transparent)",
    color: "var(--brand-ieee-blue)",
  };
}

export function ProfileEditorForm({
  profile,
  mode,
  nextPath,
}: ProfileEditorFormProps) {
  const router = useRouter();
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(
    profile.avatar_url
  );

  // Field of Study preset vs Other
  const initialMajor = (profile.major ?? "").trim();
  const isPresetMajor = (FIELD_OF_STUDY_OPTIONS as readonly string[]).includes(
    initialMajor
  );
  const [fieldOfStudy, setFieldOfStudy] = React.useState<string>(
    initialMajor ? (isPresetMajor ? initialMajor : "Other") : ""
  );
  const [majorOther, setMajorOther] = React.useState<string>(
    initialMajor && !isPresetMajor ? initialMajor : ""
  );

  // Academic / Member Stage
  const [academicStage, setAcademicStage] = React.useState<AcademicStage>(
    resolveAcademicStage(
      profile.academic_stage,
      profile.membership_status,
      profile.electee_level
    )
  );

  // Graduation Term & Initiation Semester (Season + Year dropdowns)
  const initialGrad = React.useMemo(
    () => parseTermString(profile.grad_term),
    [profile.grad_term]
  );
  const [gradSeason, setGradSeason] = React.useState<string>(initialGrad.season);
  const [gradYear, setGradYear] = React.useState<string>(initialGrad.year);

  const initialInit = React.useMemo(
    () => parseTermString(profile.initiation_term),
    [profile.initiation_term]
  );
  const [initSeason, setInitSeason] = React.useState<string>(initialInit.season);
  const [initYear, setInitYear] = React.useState<string>(initialInit.year);

  // EECS Courses Taken (compact searchable dropdown)
  const initialEecs = React.useMemo(() => {
    const base =
      profile.eecs_courses_taken && profile.eecs_courses_taken.length > 0
        ? profile.eecs_courses_taken
        : (profile.tutoring_courses ?? []);
    const catalogSet = new Set<string>(EECS_COURSE_CATALOG);
    return Array.from(
      new Set(
        base
          .map((c) => c.trim().toUpperCase())
          .filter((c) => catalogSet.has(c))
      )
    );
  }, [profile.eecs_courses_taken, profile.tutoring_courses]);

  const [selectedCourses, setSelectedCourses] =
    React.useState<string[]>(initialEecs);
  const [courseMenuOpen, setCourseMenuOpen] = React.useState(false);
  const [courseSearch, setCourseSearch] = React.useState("");
  const courseMenuRef = React.useRef<HTMLDivElement | null>(null);

  // Special Topics (298 / 398 / 498 / 598)
  const [specialTopics, setSpecialTopics] = React.useState<SpecialTopicEntry[]>(
    () => sanitizeSpecialTopics(profile.eecs_special_topics)
  );
  const [newTopicCode, setNewTopicCode] =
    React.useState<SpecialTopicCode>("EECS 498");
  const [newTopicTitle, setNewTopicTitle] = React.useState("");

  // Non-EECS Courses
  const [nonEecsText, setNonEecsText] = React.useState<string>(
    (profile.non_eecs_courses ?? []).join(", ")
  );

  // Granular Open-to-Contact
  const initialVisibility: ContactVisibility =
    profile.contact_visibility &&
    CONTACT_VISIBILITY_OPTIONS.some(
      (v) => v.value === profile.contact_visibility
    )
      ? profile.contact_visibility
      : profile.open_to_contact
        ? "hkn_members"
        : "private";

  const [contactVisibility, setContactVisibility] =
    React.useState<ContactVisibility>(initialVisibility);
  const [contactTopics, setContactTopics] = React.useState<string[]>(
    profile.contact_topics ?? []
  );
  const [contactMethods, setContactMethods] = React.useState<string[]>(
    profile.contact_methods && profile.contact_methods.length > 0
      ? profile.contact_methods
      : ["email"]
  );

  // Email notification preferences (default all true)
  const initialEmailPrefs = React.useMemo<EmailPrefsState>(() => {
    const raw = (
      profile as UserProfile & { email_prefs?: Partial<EmailPrefsState> | null }
    ).email_prefs;
    return {
      reimbursements: raw?.reimbursements !== false,
      requirements: raw?.requirements !== false,
      events: raw?.events !== false,
      elections: raw?.elections !== false,
      announcements: raw?.announcements !== false,
    };
  }, [profile]);
  const [emailPrefs, setEmailPrefs] =
    React.useState<EmailPrefsState>(initialEmailPrefs);

  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  // Close EECS course dropdown on outside click or Escape
  React.useEffect(() => {
    if (!courseMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        courseMenuRef.current &&
        !courseMenuRef.current.contains(e.target as Node)
      ) {
        setCourseMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCourseMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [courseMenuOpen]);

  const selectedCourseSet = React.useMemo(
    () => new Set(selectedCourses),
    [selectedCourses]
  );

  const filteredCatalog = React.useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return EECS_COURSE_CATALOG;
    return EECS_COURSE_CATALOG.filter((c) => c.toLowerCase().includes(q));
  }, [courseSearch]);

  const tutoringPreviewCount = React.useMemo(
    () => selectedCourses.filter(isTutoringEligibleCourse).length,
    [selectedCourses]
  );

  function toggleCourse(course: string) {
    setSelectedCourses((prev) =>
      prev.includes(course)
        ? prev.filter((c) => c !== course)
        : [...prev, course]
    );
  }

  function addSpecialTopic() {
    const trimmed = newTopicTitle.trim();
    if (!trimmed) return;
    setSpecialTopics((prev) => {
      const exists = prev.some(
        (t) =>
          t.code === newTopicCode &&
          t.topic.toLowerCase() === trimmed.toLowerCase()
      );
      if (exists) return prev;
      return [...prev, { code: newTopicCode, topic: trimmed }];
    });
    setNewTopicTitle("");
  }

  function removeSpecialTopic(index: number) {
    setSpecialTopics((prev) => prev.filter((_, idx) => idx !== index));
  }

  function toggleTopic(key: string) {
    setContactTopics((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function toggleMethod(key: string) {
    setContactMethods((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function handleAvatarChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBanner(null);
    startTransition(async () => {
      let uploadFile: File = file;
      try {
        uploadFile = await compressAvatarFile(file);
      } catch (err) {
        if (file.size > 4 * 1024 * 1024) {
          setBanner({
            ok: false,
            message:
              err instanceof Error
                ? err.message
                : "Could not optimize image. Please choose a smaller JPEG, PNG, or WebP.",
          });
          return;
        }
      }
      const formData = new FormData();
      formData.set("avatar", uploadFile);
      const res = await uploadOwnAvatarAction(formData);
      setBanner({ ok: res.ok, message: res.message });
      if (res.ok && res.avatarUrl) {
        setAvatarUrl(res.avatarUrl);
        router.refresh();
      }
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("eecs_courses_taken", JSON.stringify(selectedCourses));
    formData.set("eecs_special_topics", JSON.stringify(specialTopics));
    formData.delete("contact_topics");
    for (const topic of contactTopics) {
      formData.append("contact_topics", topic);
    }
    formData.delete("contact_methods");
    for (const method of contactMethods) {
      formData.append("contact_methods", method);
    }
    formData.set("email_prefs_present", "true");
    formData.set("email_prefs", JSON.stringify(emailPrefs));
    if (mode === "onboarding") {
      formData.set("complete_onboarding", "true");
    }
    startTransition(async () => {
      const res = await updateOwnProfileAction(formData);
      setBanner({ ok: res.ok, message: res.message });
      if (res.ok) {
        if (mode === "onboarding") {
          router.push(nextPath || "/progress");
        } else {
          router.refresh();
        }
      }
    });
  }

  const initials = (profile.full_name || profile.uniqname || profile.email)
    .slice(0, 2)
    .toUpperCase();

  const selectedVisibilityMeta = CONTACT_VISIBILITY_OPTIONS.find(
    (v) => v.value === contactVisibility
  );

  return (
    <div className="space-y-6">
      {banner && (
        <div
          role="status"
          className="flex items-center gap-2 border-l-4 px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: banner.ok
              ? "var(--status-approved)"
              : "var(--brand-scarlet)",
            color: "var(--text-primary)",
          }}
        >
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
      )}

      {/* Avatar Upload Row */}
      <div
        className="flex flex-wrap items-center gap-5 border-b pb-6"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <div
          className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden border font-tech text-lg font-bold text-white"
          style={{
            backgroundColor: "#002855",
            borderColor: "var(--border-rule)",
          }}
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={profile.full_name || "Profile photo"}
              width={64}
              height={64}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{initials}</span>
          )}
        </div>
        <div className="space-y-2">
          <div className="font-ui text-sm font-bold">Profile Photo</div>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            JPEG, PNG, or WebP (automatically resized &amp; compressed for fast
            loading). Shown in the Member Directory, on IEEE-HKN Advising &amp; Peer
            Tutoring cards, and automatically synced to the Leadership page if
            you serve as an officer or advisor.
          </p>
          <label
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 border px-4 font-ui text-xs font-semibold transition-colors hover:bg-[var(--bg-surface)]"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isPending ? "Uploading..." : "Upload Photo"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarChange}
              disabled={isPending}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {/* Main Profile Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-full-name"
              className="block font-ui text-xs font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              Full Name *
            </label>
            <input
              id="profile-full-name"
              name="full_name"
              type="text"
              required
              defaultValue={profile.full_name}
              placeholder="e.g., Jane Doe"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-stage"
              className="block font-ui text-xs font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              Member Stage / Degree *
            </label>
            <div className="relative">
              <select
                id="profile-stage"
                name="academic_stage"
                required
                value={academicStage}
                onChange={(e) => setAcademicStage(e.target.value as AcademicStage)}
                className="min-h-[44px] w-full appearance-none border px-3 pr-10 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                {ACADEMIC_STAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Used for your directory profile and to set Undergraduate vs.
              Graduate electing requirements while electing.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-field-of-study"
              className="block font-ui text-xs font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              Field of Study
            </label>
            <div className="relative">
              <select
                id="profile-field-of-study"
                name="field_of_study"
                value={fieldOfStudy}
                onChange={(e) => setFieldOfStudy(e.target.value)}
                className="min-h-[44px] w-full appearance-none border px-3 pr-10 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="">Select field of study...</option>
                {FIELD_OF_STUDY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
                <option value="Other">Other</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>
            {fieldOfStudy === "Other" && (
              <input
                id="profile-major-other"
                name="major_other"
                type="text"
                value={majorOther}
                onChange={(e) => setMajorOther(e.target.value)}
                placeholder="Specify your field of study (e.g., Applied Physics)"
                className="mt-2 min-h-[44px] w-full border px-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              />
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-grad-season"
              className="block font-ui text-xs font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              Graduation Term
            </label>
            <input
              type="hidden"
              name="grad_term"
              value={formatTermString(gradSeason, gradYear)}
            />
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <select
                  id="profile-grad-season"
                  aria-label="Graduation season"
                  value={gradSeason}
                  onChange={(e) => setGradSeason(e.target.value)}
                  className="min-h-[44px] w-full appearance-none border px-3 pr-10 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="">Term...</option>
                  {TERM_SEASONS.map((season) => (
                    <option key={season} value={season}>
                      {season}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>
              <div className="relative">
                <select
                  id="profile-grad-year"
                  aria-label="Graduation year"
                  value={gradYear}
                  onChange={(e) => setGradYear(e.target.value)}
                  className="min-h-[44px] w-full appearance-none border px-3 pr-10 font-tech text-sm tabular-nums"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="">Year...</option>
                  {TERM_YEAR_OPTIONS.map((year) => (
                    <option key={year} value={year}>
                      {year}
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
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-init-season"
              className="block font-ui text-xs font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              Initiation / Electing Semester
            </label>
            <input
              type="hidden"
              name="initiation_term"
              value={formatTermString(initSeason, initYear)}
            />
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <select
                  id="profile-init-season"
                  aria-label="Initiation season"
                  value={initSeason}
                  onChange={(e) => setInitSeason(e.target.value)}
                  className="min-h-[44px] w-full appearance-none border px-3 pr-10 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="">Term...</option>
                  {TERM_SEASONS.map((season) => (
                    <option key={season} value={season}>
                      {season}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>
              <div className="relative">
                <select
                  id="profile-init-year"
                  aria-label="Initiation year"
                  value={initYear}
                  onChange={(e) => setInitYear(e.target.value)}
                  className="min-h-[44px] w-full appearance-none border px-3 pr-10 font-tech text-sm tabular-nums"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="">Year...</option>
                  {TERM_YEAR_OPTIONS.map((year) => (
                    <option key={year} value={year}>
                      {year}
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
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-ieee-number"
              className="block font-ui text-xs font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              IEEE Member Number (Optional)
            </label>
            <input
              id="profile-ieee-number"
              name="ieee_member_number"
              type="text"
              defaultValue={profile.ieee_member_number ?? ""}
              placeholder="e.g., 98765432"
              className="min-h-[44px] w-full border px-3 font-tech text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            />
          </div>
        </div>

        <details
          open={mode === "profile"}
          className="border-t border-b py-5 space-y-6"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <summary className="cursor-pointer font-ui text-sm font-semibold select-none">
            {mode === "onboarding"
              ? "Optional: Add EECS classes taken, bio, interests & links (you can also update these later)"
              : "EECS Classes Taken, Bio, Interests & Links"}
          </summary>

          <div className="space-y-6 pt-4">
            {/* EECS Classes Taken Compact Dropdown + Color-Coded Legend */}
            <div className="space-y-3" ref={courseMenuRef}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block font-ui text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  EECS Classes Taken
                </label>
                <div className="flex flex-wrap items-center gap-3 font-tech text-xs">
                  <span className="inline-flex items-center gap-1" style={{ color: "var(--brand-ieee-blue)" }}>
                    <span className="h-2 w-2 rounded-full bg-[var(--brand-ieee-blue)]" />
                    Core / Upper
                  </span>
                  <span className="inline-flex items-center gap-1" style={{ color: "var(--brand-gold-ink)" }}>
                    <span className="h-2 w-2 rounded-full bg-[var(--brand-gold)]" />
                    MDE
                  </span>
                  <span className="inline-flex items-center gap-1" style={{ color: "var(--brand-scarlet)" }}>
                    <span className="h-2 w-2 rounded-full bg-[var(--brand-scarlet)]" />
                    500+
                  </span>
                </div>
              </div>

              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Select the UMich EECS courses you have taken. When you sign up
                for an IEEE-HKN Advising &amp; Peer Tutoring shift, ALL courses you
                list here (including 400/500-level, Special Topics, and
                Non-EECS courses), plus your bio, interests, degree/major,
                grad term, and advising topics, are shown on your public{" "}
                <strong>/tutoring</strong> Advising &amp; Peer Tutoring card (
                {tutoringPreviewCount} of your courses are EECS 183 / 200 /
                300-level tutoring-eligible).
              </p>

              {/* Compact Trigger Button */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCourseMenuOpen((prev) => !prev)}
                  aria-expanded={courseMenuOpen}
                  className="flex min-h-[44px] w-full items-center justify-between border px-3 text-left text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <span>
                    {selectedCourses.length === 0
                      ? "Select EECS classes taken..."
                      : `${selectedCourses.length} EECS ${selectedCourses.length === 1 ? "class" : "classes"} selected`}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      courseMenuOpen ? "rotate-180" : ""
                    }`}
                    style={{ color: "var(--text-muted)" }}
                    aria-hidden="true"
                  />
                </button>

                {courseMenuOpen && (
                  <div
                    className="absolute left-0 right-0 top-full z-30 mt-1 border"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--brand-navy)",
                    }}
                  >
                    <div
                      className="flex items-center gap-2 border-b px-3 py-2"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <Search
                        className="h-4 w-4 shrink-0"
                        style={{ color: "var(--text-muted)" }}
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={courseSearch}
                        onChange={(e) => setCourseSearch(e.target.value)}
                        placeholder="Filter by course (e.g., EECS 281, ROB 101, 470, 545)..."
                        className="w-full border-0 bg-transparent text-sm focus:outline-none"
                      />
                    </div>
                    <div className="grid max-h-64 grid-cols-2 gap-1.5 overflow-y-auto p-3 sm:grid-cols-4 md:grid-cols-5">
                      {filteredCatalog.map((course) => {
                        const active = selectedCourseSet.has(course);
                        const tier = getEecsCourseTier(course);
                        return (
                          <button
                            key={course}
                            type="button"
                            onClick={() => toggleCourse(course)}
                            className="flex min-h-[44px] items-center justify-between gap-1 border px-2.5 font-tech text-xs font-semibold tabular-nums transition-colors"
                            style={
                              active
                                ? tierBadgeStyle(course)
                                : {
                                    borderColor: "var(--border-rule)",
                                    backgroundColor: "var(--bg-surface)",
                                    color:
                                      tier === "mde"
                                        ? "var(--brand-gold-ink)"
                                        : tier === "upper"
                                          ? "var(--brand-ieee-blue)"
                                          : tier === "grad"
                                            ? "var(--brand-scarlet)"
                                            : "var(--text-primary)",
                                  }
                            }
                          >
                            <span>{course}</span>
                            {active && (
                              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Selected EECS Course Chips */}
              {selectedCourses.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedCourses.map((course) => (
                    <span
                      key={course}
                      className="inline-flex items-center gap-1.5 border px-2.5 py-1 font-tech text-xs font-semibold"
                      style={tierBadgeStyle(course)}
                    >
                      <span>{course}</span>
                      <button
                        type="button"
                        onClick={() => toggleCourse(course)}
                        aria-label={`Remove ${course}`}
                        className="hover:opacity-70"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Special Topics (298 / 398 / 498 / 598) */}
            <div className="space-y-2.5">
              <label
                htmlFor="special-topic-title"
                className="block font-ui text-xs font-semibold"
                style={{ color: "var(--text-secondary)" }}
              >
                EECS Special Topics (298, 398, 498, 598)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative sm:w-36">
                  <select
                    aria-label="Special topics course number"
                    value={newTopicCode}
                    onChange={(e) =>
                      setNewTopicCode(e.target.value as SpecialTopicCode)
                    }
                    className="min-h-[44px] w-full appearance-none border px-3 pr-10 font-tech text-sm tabular-nums"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {EECS_SPECIAL_TOPIC_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: "var(--text-muted)" }}
                    aria-hidden="true"
                  />
                </div>
                <input
                  id="special-topic-title"
                  type="text"
                  value={newTopicTitle}
                  onChange={(e) => setNewTopicTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSpecialTopic();
                    }
                  }}
                  placeholder="Specify topic (e.g., Deep Learning for Computer Vision)"
                  className="min-h-[44px] flex-1 border px-3 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                />
                <button
                  type="button"
                  onClick={addSpecialTopic}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border px-4 font-ui text-xs font-semibold transition-colors hover:bg-[var(--bg-surface)]"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Topic</span>
                </button>
              </div>
              {specialTopics.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {specialTopics.map((entry, idx) => (
                    <span
                      key={`${entry.code}-${entry.topic}-${idx}`}
                      className="inline-flex items-center gap-1.5 border px-2.5 py-1 font-tech text-xs font-semibold"
                      style={tierBadgeStyle(entry.code)}
                    >
                      <span>
                        {entry.code}: {entry.topic}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeSpecialTopic(idx)}
                        aria-label={`Remove ${entry.code}: ${entry.topic}`}
                        className="hover:opacity-70"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Non-EECS Courses */}
            <div className="space-y-1.5">
              <label
                htmlFor="profile-non-eecs"
                className="block font-ui text-xs font-semibold"
                style={{ color: "var(--text-secondary)" }}
              >
                Non-EECS Courses Taken (comma-separated, optional)
              </label>
              <input
                id="profile-non-eecs"
                name="non_eecs_courses"
                type="text"
                value={nonEecsText}
                onChange={(e) => setNonEecsText(e.target.value)}
                placeholder="e.g., MATH 214, ROB 101, STATS 412, IOE 265"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-bio"
                className="block font-ui text-xs font-semibold"
                style={{ color: "var(--text-secondary)" }}
              >
                Short Bio
              </label>
              <textarea
                id="profile-bio"
                name="bio"
                rows={3}
                defaultValue={profile.bio ?? ""}
                placeholder="Share your research, projects, internships, or EECS interests..."
                className="w-full border p-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-interests"
                className="block font-ui text-xs font-semibold"
                style={{ color: "var(--text-secondary)" }}
              >
                Technical &amp; Personal Interests (comma-separated)
              </label>
              <input
                id="profile-interests"
                name="interests"
                type="text"
                defaultValue={(profile.interests ?? []).join(", ")}
                placeholder="e.g., VLSI, Embedded Systems, Machine Learning, Robotics"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-linkedin"
                  className="block font-ui text-xs font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  LinkedIn URL
                </label>
                <input
                  id="profile-linkedin"
                  name="linkedin_url"
                  type="text"
                  defaultValue={profile.linkedin_url ?? ""}
                  placeholder="linkedin.com/in/..."
                  className="min-h-[44px] w-full border px-3 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-github"
                  className="block font-ui text-xs font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  GitHub URL
                </label>
                <input
                  id="profile-github"
                  name="github_url"
                  type="text"
                  defaultValue={profile.github_url ?? ""}
                  placeholder="github.com/..."
                  className="min-h-[44px] w-full border px-3 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-website"
                  className="block font-ui text-xs font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Personal Website
                </label>
                <input
                  id="profile-website"
                  name="website_url"
                  type="text"
                  defaultValue={profile.website_url ?? ""}
                  placeholder="https://..."
                  className="min-h-[44px] w-full border px-3 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
            </div>
          </div>
        </details>

        {/* Granular Directory Contact & Privacy Controls */}
        <div
          className="border-l-4 p-5 space-y-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--brand-gold)",
          }}
        >
          <div className="space-y-1">
            <label
              htmlFor="profile-contact-visibility"
              className="block font-ui text-sm font-bold"
            >
              Directory Contact &amp; Privacy Settings
            </label>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Control who can reach out to you, what topics you&apos;re open to,
              and which contact channels are shared. Your advising topics
              appear on your /tutoring card even if contact visibility is
              Private (your email is never exposed).
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="relative sm:max-w-md">
              <select
                id="profile-contact-visibility"
                name="contact_visibility"
                value={contactVisibility}
                onChange={(e) =>
                  setContactVisibility(e.target.value as ContactVisibility)
                }
                className="min-h-[44px] w-full appearance-none border px-3 pr-10 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                {CONTACT_VISIBILITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>
            {selectedVisibilityMeta && (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                {selectedVisibilityMeta.description}
              </p>
            )}
          </div>

          <div
              className="grid gap-5 border-t pt-4 sm:grid-cols-2"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div className="space-y-2">
                <div className="font-ui text-xs font-semibold">
                  Topics You Can Advise On / Ask Me About:
                </div>
                <div className="space-y-1.5">
                  {CONTACT_TOPIC_OPTIONS.map((topic) => (
                    <label
                      key={topic.value}
                      className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={contactTopics.includes(topic.value)}
                        onChange={() => toggleTopic(topic.value)}
                        className="h-4 w-4 shrink-0"
                      />
                      <span>{topic.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {contactVisibility !== "private" && (
              <div className="space-y-2">
                <div className="font-ui text-xs font-semibold">
                  Preferred contact channels to share:
                </div>
                <div className="space-y-1.5">
                  {CONTACT_METHOD_OPTIONS.map((method) => (
                    <label
                      key={method.value}
                      className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={contactMethods.includes(method.value)}
                        onChange={() => toggleMethod(method.value)}
                        className="h-4 w-4 shrink-0"
                      />
                      <span>{method.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              )}
            </div>
        </div>

        {/* Email Notification Preferences */}
        <div
          id="notifications"
          className="scroll-mt-24 border-l-4 p-5 space-y-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--brand-ieee-blue)",
          }}
        >
          <div className="space-y-1">
            <h2 className="font-ui text-sm font-bold">
              Email Notification Preferences
            </h2>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Choose which chapter updates you receive by email. In-app
              notifications remain available from the bell menu in the header.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {EMAIL_PREF_OPTIONS.map((opt) => (
              <label
                key={opt.key}
                className="flex min-h-[44px] cursor-pointer items-start gap-2.5 border p-3 text-sm transition-colors hover:bg-[var(--bg-canvas)]"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: emailPrefs[opt.key]
                    ? "var(--bg-canvas)"
                    : "transparent",
                }}
              >
                <input
                  type="checkbox"
                  name={`email_pref_${opt.key}`}
                  checked={emailPrefs[opt.key]}
                  onChange={() =>
                    setEmailPrefs((prev) => ({
                      ...prev,
                      [opt.key]: !prev[opt.key],
                    }))
                  }
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <span className="space-y-0.5">
                  <span className="block font-ui text-xs font-semibold">
                    {opt.label}
                  </span>
                  <span
                    className="block text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {opt.description}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-[44px] items-center bg-[#002855] px-6 font-ui text-sm font-semibold text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
          >
            {isPending
              ? "Saving..."
              : mode === "onboarding"
                ? nextPath
                  ? "Complete Onboarding & Continue →"
                  : "Complete Onboarding & View Progress →"
                : "Save Profile Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
