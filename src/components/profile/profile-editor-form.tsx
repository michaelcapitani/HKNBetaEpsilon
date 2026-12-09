"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Upload, XCircle } from "lucide-react";
import type { UserProfile } from "@/lib/auth/policy";
import {
  COMMON_TUTORING_COURSES,
  parseTutoringCourses,
} from "@/lib/events/tutoring-shared";
import {
  updateOwnProfileAction,
  uploadOwnAvatarAction,
} from "@/app/profile/actions";

interface ProfileEditorFormProps {
  profile: UserProfile;
  mode: "onboarding" | "profile";
  nextPath?: string;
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
  const [tutoringCoursesText, setTutoringCoursesText] = React.useState<string>(
    (profile.tutoring_courses ?? []).join(", ")
  );

  const selectedTutoringCourses = React.useMemo(
    () => new Set(parseTutoringCourses(tutoringCoursesText)),
    [tutoringCoursesText]
  );

  function toggleTutoringCourse(course: string) {
    const current = parseTutoringCourses(tutoringCoursesText);
    const next = current.includes(course)
      ? current.filter((c) => c !== course)
      : [...current, course];
    setTutoringCoursesText(next.join(", "));
  }
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  function handleAvatarChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.set("avatar", file);
    startTransition(async () => {
      const res = await uploadOwnAvatarAction(formData);
      setBanner({ ok: res.ok, message: res.message });
      if (res.ok && res.avatarUrl) {
        setAvatarUrl(res.avatarUrl);
      }
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if (mode === "onboarding") {
      formData.set("complete_onboarding", "true");
    }
    startTransition(async () => {
      const res = await updateOwnProfileAction(formData);
      setBanner({ ok: res.ok, message: res.message });
      if (res.ok && mode === "onboarding") {
        router.push(nextPath || "/progress");
      }
    });
  }

  const initials = (profile.full_name || profile.uniqname || profile.email)
    .slice(0, 2)
    .toUpperCase();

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
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{initials}</span>
          )}
        </div>

        <div className="space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-wider">
            Profile Photo
          </div>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            JPEG, PNG, or WebP up to 4 MB. Visible only to signed-in HKN members.
          </p>
          <label
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 border px-4 font-ui text-xs font-bold uppercase tracking-wider hover:opacity-80"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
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

      {/* Main Profile Fields */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-full-name"
              className="block font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Full Name *
            </label>
            <input
              id="profile-full-name"
              name="full_name"
              type="text"
              required
              defaultValue={profile.full_name}
              placeholder="e.g., Jordan Patel"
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
              htmlFor="profile-major"
              className="block font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Major / Program
            </label>
            <input
              id="profile-major"
              name="major"
              type="text"
              defaultValue={profile.major ?? ""}
              placeholder="e.g., Electrical Engineering, CE, CS"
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
              htmlFor="profile-grad-term"
              className="block font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Expected Graduation
            </label>
            <input
              id="profile-grad-term"
              name="grad_term"
              type="text"
              defaultValue={profile.grad_term ?? ""}
              placeholder="e.g., Spring 2027"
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
              htmlFor="profile-initiation-term"
              className="block font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Initiation Semester
            </label>
            <input
              id="profile-initiation-term"
              name="initiation_term"
              type="text"
              defaultValue={profile.initiation_term ?? ""}
              placeholder="e.g., Fall 2026"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="profile-ieee-member-number"
              className="block font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              IEEE Member Number (Optional)
            </label>
            <input
              id="profile-ieee-member-number"
              name="ieee_member_number"
              type="text"
              defaultValue={profile.ieee_member_number ?? ""}
              placeholder="e.g., 98765432 (used for IEEE-HKN Induction Portal reporting)"
              className="min-h-[44px] w-full border px-3 font-tech text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            />
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              If you already have an IEEE account, adding your IEEE Member
              Number prevents duplicate profiles during IEEE-HKN Nationals
              induction reporting.
            </p>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="profile-electee-level"
              className="block font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Academic Level (Undergrad / Grad) *
            </label>
            <select
              id="profile-electee-level"
              name="electee_level"
              required
              defaultValue={
                profile.electee_level === "grad"
                  ? "grad"
                  : profile.electee_level === "undergrad"
                    ? "undergrad"
                    : ""
              }
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-input)",
                color: "var(--text-primary)",
              }}
            >
              <option value="" disabled>
                Select Undergraduate or Graduate...
              </option>
              <option value="undergrad">Undergraduate</option>
              <option value="grad">Graduate</option>
            </select>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Sets your electee requirement track while electing (Undergraduate vs. Graduate). Active members follow the Active track regardless of level.
            </p>
          </div>
        </div>

        <details
          open={mode === "profile"}
          className="border-t border-b py-4 space-y-5"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <summary className="cursor-pointer font-ui text-sm font-semibold select-none">
            {mode === "onboarding"
              ? "Optional: Add bio, interests, tutoring courses & links (you can also do this later)"
              : "Bio, Interests, Tutoring Courses & Links"}
          </summary>

          <div className="space-y-5 pt-4">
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
            className="block font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Technical & Personal Interests (comma-separated)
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

        <div className="space-y-2">
          <label
            htmlFor="profile-tutoring-courses"
            className="block font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Classes Comfortable Tutoring
          </label>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Select or type EECS courses you&apos;re comfortable tutoring. When
            you sign up for a tutoring shift, students on the Tutoring page will
            see your courses listed for that shift.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_TUTORING_COURSES.map((course) => {
              const active = selectedTutoringCourses.has(course);
              return (
                <button
                  key={course}
                  type="button"
                  onClick={() => toggleTutoringCourse(course)}
                  className="min-h-[40px] border px-3 font-tech text-xs font-semibold transition-colors"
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
          <input
            id="profile-tutoring-courses"
            name="tutoring_courses"
            type="text"
            value={tutoringCoursesText}
            onChange={(e) => setTutoringCoursesText(e.target.value)}
            placeholder="e.g., EECS 203, EECS 280, EECS 281, EECS 370"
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
              className="block font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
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
              className="block font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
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
              className="block font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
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

        {/* Explicit Directory Contact Opt-In */}
        <div
          className="border-l-4 p-4 space-y-2"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--brand-gold)",
          }}
        >
          <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="open_to_contact"
              defaultChecked={profile.open_to_contact}
              className="mt-1 h-4 w-4 shrink-0"
            />
            <span className="space-y-1">
              <span className="block font-ui text-sm font-semibold">
                Open to Contact in IEEE-HKN Member Directory
              </span>
              <span
                className="block text-xs leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                When enabled, fellow HKN members (electees, active members, and
                alumni) can see your email, LinkedIn, GitHub, and website inside
                the Member Directory. Leave unchecked to keep your contact
                details marked <strong>PRIVATE</strong>. Non-HKN{" "}
                <code className="font-tech">@umich.edu</code> users never see
                contact details.
              </span>
            </span>
          </label>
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
