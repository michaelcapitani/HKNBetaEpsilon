"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { sanitizeExternalUrl } from "@/lib/auth/policy";
import {
  ACADEMIC_STAGE_OPTIONS,
  CONTACT_METHOD_OPTIONS,
  CONTACT_TOPIC_OPTIONS,
  CONTACT_VISIBILITY_OPTIONS,
  EECS_COURSE_CATALOG,
  FIELD_OF_STUDY_OPTIONS,
  isTutoringEligibleCourse,
  parseNonEecsCourses,
  sanitizeSpecialTopics,
  type AcademicStage,
  type ContactVisibility,
} from "@/lib/profile/options";

export interface ProfileActionResult {
  ok: boolean;
  message: string;
  avatarUrl?: string;
}

const ALLOWED_IMAGE_TYPES: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export async function updateOwnProfileAction(
  formData: FormData
): Promise<ProfileActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sign in required." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const fullName = String(formData.get("full_name") ?? "").trim();
  if (!fullName) {
    return { ok: false, message: "Full name is required." };
  }

  const fieldOfStudy = String(formData.get("field_of_study") ?? "").trim();
  const majorOther = String(formData.get("major_other") ?? "").trim();
  const legacyMajor = String(formData.get("major") ?? "").trim();
  let major: string | null = null;
  if (fieldOfStudy === "Other") {
    major = majorOther || null;
  } else if (
    fieldOfStudy &&
    (FIELD_OF_STUDY_OPTIONS as readonly string[]).includes(fieldOfStudy)
  ) {
    major = fieldOfStudy;
  } else if (legacyMajor) {
    major = legacyMajor;
  }

  const gradTerm = String(formData.get("grad_term") ?? "").trim() || null;
  const initiationTerm =
    String(formData.get("initiation_term") ?? "").trim() || null;
  const bio = String(formData.get("bio") ?? "").trim() || null;

  const rawInterests = String(formData.get("interests") ?? "");
  const interests = rawInterests
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, 12);

  // EECS Classes Taken (validated against official catalog)
  const catalogSet = new Set<string>(EECS_COURSE_CATALOG);
  const rawEecsJson = String(formData.get("eecs_courses_taken") ?? "").trim();
  let parsedEecs: string[] = [];
  if (rawEecsJson) {
    try {
      const arr = JSON.parse(rawEecsJson) as unknown;
      if (Array.isArray(arr)) {
        parsedEecs = arr.map((c) => String(c).trim().toUpperCase());
      }
    } catch {
      parsedEecs = rawEecsJson
        .split(/[,;\n]+/)
        .map((c) => c.trim().toUpperCase());
    }
  }
  const eecsCoursesTaken = Array.from(
    new Set(parsedEecs.filter((c) => catalogSet.has(c)))
  );

  // Special Topics (298 / 398 / 498 / 598 with topic titles)
  const rawSpecialTopicsJson = String(
    formData.get("eecs_special_topics") ?? "[]"
  );
  let eecsSpecialTopics = [] as ReturnType<typeof sanitizeSpecialTopics>;
  try {
    eecsSpecialTopics = sanitizeSpecialTopics(JSON.parse(rawSpecialTopicsJson));
  } catch {
    eecsSpecialTopics = [];
  }

  // Non-EECS Courses
  const nonEecsCourses = parseNonEecsCourses(
    String(formData.get("non_eecs_courses") ?? "")
  );

  // Auto-derive tutoring_courses from EECS 183 + 200/300-level courses taken
  const tutoringCourses = eecsCoursesTaken.filter(isTutoringEligibleCourse);

  const linkedinUrl = sanitizeExternalUrl(
    String(formData.get("linkedin_url") ?? "")
  );
  const githubUrl = sanitizeExternalUrl(
    String(formData.get("github_url") ?? "")
  );
  const websiteUrl = sanitizeExternalUrl(
    String(formData.get("website_url") ?? "")
  );

  // Granular Open-to-Contact preferences
  const validVisibilities = new Set<string>(
    CONTACT_VISIBILITY_OPTIONS.map((v) => v.value)
  );
  const rawVisibility = String(formData.get("contact_visibility") ?? "").trim();
  const contactVisibility: ContactVisibility = validVisibilities.has(
    rawVisibility
  )
    ? (rawVisibility as ContactVisibility)
    : formData.get("open_to_contact") === "on" ||
        formData.get("open_to_contact") === "true"
      ? "hkn_members"
      : "private";

  const validTopics = new Set<string>(CONTACT_TOPIC_OPTIONS.map((t) => t.value));
  const contactTopics = Array.from(
    new Set(
      formData
        .getAll("contact_topics")
        .map((v) => String(v).trim())
        .filter((v) => validTopics.has(v))
    )
  );

  const validMethods = new Set<string>(
    CONTACT_METHOD_OPTIONS.map((m) => m.value)
  );
  const rawMethods = Array.from(
    new Set(
      formData
        .getAll("contact_methods")
        .map((v) => String(v).trim())
        .filter((v) => validMethods.has(v))
    )
  );
  const contactMethods =
    contactVisibility === "private"
      ? []
      : rawMethods.length > 0
        ? rawMethods
        : ["email"];

  const openToContact = contactVisibility !== "private";

  const markCompleted =
    formData.get("complete_onboarding") === "true" || profile.profile_completed;

  // Degree / Member Stage (syncs electee_level for Undergrad vs Grad track)
  const validStages = new Set<string>(
    ACADEMIC_STAGE_OPTIONS.map((s) => s.value)
  );
  const rawStage = String(formData.get("academic_stage") ?? "").trim();
  if (!validStages.has(rawStage)) {
    return {
      ok: false,
      message:
        "Please select your degree / member stage (Undergraduate, Master's, PhD, or Alumni).",
    };
  }
  const academicStage = rawStage as AcademicStage;
  const rawElecteeLevel: "undergrad" | "grad" =
    academicStage === "undergraduate"
      ? "undergrad"
      : academicStage === "masters" || academicStage === "phd"
        ? "grad"
        : profile.electee_level === "grad"
          ? "grad"
          : "undergrad";

  const rawIeeeMember = String(formData.get("ieee_member_number") ?? "")
    .replace(/[^0-9A-Za-z-]/g, "")
    .slice(0, 24);
  const ieeeMemberNumber = rawIeeeMember || null;

  // Email notification preferences (default all true)
  const EMAIL_PREF_KEYS = [
    "reimbursements",
    "requirements",
    "events",
    "elections",
    "announcements",
  ] as const;
  const emailPrefs: Record<(typeof EMAIL_PREF_KEYS)[number], boolean> = {
    reimbursements: true,
    requirements: true,
    events: true,
    elections: true,
    announcements: true,
  };
  const rawEmailPrefsJson = formData.get("email_prefs");
  if (typeof rawEmailPrefsJson === "string" && rawEmailPrefsJson.trim()) {
    try {
      const parsed = JSON.parse(rawEmailPrefsJson) as Record<string, unknown>;
      for (const key of EMAIL_PREF_KEYS) {
        if (typeof parsed[key] === "boolean") {
          emailPrefs[key] = parsed[key] as boolean;
        }
      }
    } catch {
      // Keep defaults on malformed payload
    }
  } else if (formData.get("email_prefs_present") === "true") {
    for (const key of EMAIL_PREF_KEYS) {
      emailPrefs[key] =
        formData.get(`email_pref_${key}`) === "on" ||
        formData.get(`email_pref_${key}`) === "true";
    }
  }

  const updatePayload: Record<string, unknown> = {
    full_name: fullName,
    major,
    academic_stage: academicStage,
    grad_term: gradTerm,
    initiation_term: initiationTerm,
    ieee_member_number: ieeeMemberNumber,
    bio,
    interests,
    eecs_courses_taken: eecsCoursesTaken,
    eecs_special_topics: eecsSpecialTopics,
    non_eecs_courses: nonEecsCourses,
    tutoring_courses: tutoringCourses,
    linkedin_url: linkedinUrl,
    github_url: githubUrl,
    website_url: websiteUrl,
    open_to_contact: openToContact,
    contact_visibility: contactVisibility,
    contact_topics: contactTopics,
    contact_methods: contactMethods,
    email_prefs: emailPrefs,
    profile_completed: markCompleted,
    electee_level: rawElecteeLevel,
  };

  let { error } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", profile.id);

  // Gracefully retry without email_prefs if migration hasn't been applied yet
  if (
    error &&
    (error.code === "42703" ||
      error.code === "PGRST204" ||
      error.message.toLowerCase().includes("email_prefs"))
  ) {
    const fallbackPayload = { ...updatePayload };
    delete fallbackPayload.email_prefs;
    const retry = await supabase
      .from("profiles")
      .update(fallbackPayload)
      .eq("id", profile.id);
    error = retry.error;
  }

  if (error) {
    return { ok: false, message: `Could not save profile: ${error.message}` };
  }

  const prevCourses = JSON.stringify([...(profile.tutoring_courses ?? [])].sort());
  const nextCourses = JSON.stringify([...tutoringCourses].sort());
  const coursesChanged = prevCourses !== nextCourses;
  const levelChanged = profile.electee_level !== rawElecteeLevel;

  revalidatePath("/profile");
  revalidatePath("/onboarding");
  revalidatePath("/members");
  if (levelChanged || formData.get("complete_onboarding") === "true") {
    revalidatePath("/progress");
  }
  if (coursesChanged) {
    revalidatePath("/tutoring");
  }
  revalidatePath("/leadership");

  return {
    ok: true,
    message:
      formData.get("complete_onboarding") === "true"
        ? "Onboarding complete! Your profile is ready."
        : "Profile settings saved.",
  };
}

export async function uploadOwnAvatarAction(
  formData: FormData
): Promise<ProfileActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !profile.auth_user_id) {
    return { ok: false, message: "Sign in required." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Choose an image file to upload." };
  }

  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return {
      ok: false,
      message: "Unsupported file type. Upload a JPEG, PNG, or WebP image.",
    };
  }

  if (file.size > 4 * 1024 * 1024) {
    return { ok: false, message: "Image must be 4 MB or smaller." };
  }

  const ext =
    file.type === "image/png"
      ? "png"
      : file.type === "image/webp"
        ? "webp"
        : "jpg";
  const path = `avatars/${profile.auth_user_id}/${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("public-assets")
    .upload(path, file, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: true,
    });

  if (uploadError) {
    return { ok: false, message: `Upload failed: ${uploadError.message}` };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from("public-assets").getPublicUrl(path);

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: publicUrl })
    .eq("id", profile.id);

  if (updateError) {
    return {
      ok: false,
      message: `Image uploaded, but profile update failed: ${updateError.message}`,
    };
  }

  // Best-effort prune of the user's previous avatar file in Storage so old uploads don't accumulate.
  const prevUrl = profile.avatar_url ?? "";
  const marker = `/storage/v1/object/public/public-assets/avatars/${profile.auth_user_id}/`;
  const markerIdx = prevUrl.indexOf(marker);
  if (markerIdx !== -1) {
    const oldFile = prevUrl.slice(markerIdx + "/storage/v1/object/public/public-assets/".length).split("?")[0];
    if (oldFile && oldFile !== path) {
      await supabase.storage.from("public-assets").remove([oldFile]).catch(() => {});
    }
  }

  revalidatePath("/profile");
  revalidatePath("/onboarding");
  revalidatePath("/members");
  revalidatePath("/leadership");
  if ((profile.tutoring_courses ?? []).length > 0) {
    revalidatePath("/tutoring");
  }
  return { ok: true, message: "Profile photo updated.", avatarUrl: publicUrl };
}

export async function submitElecteeRequestAction(
  formData: FormData
): Promise<ProfileActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sign in required." };
  }

  if (profile.membership_status !== "umich_user") {
    return {
      ok: false,
      message: "Your account already holds an HKN membership status.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const fullName = String(formData.get("full_name") ?? profile.full_name).trim();
  const major = String(formData.get("major") ?? "").trim() || null;
  const gradTerm = String(formData.get("grad_term") ?? "").trim() || null;
  const note = String(formData.get("note") ?? "").trim() || null;

  if (!fullName) {
    return { ok: false, message: "Please provide your full name." };
  }

  const { error } = await supabase.from("electee_requests").insert({
    profile_id: profile.id,
    email: profile.email,
    full_name: fullName,
    major,
    grad_term: gradTerm,
    note,
    status: "pending",
  });

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        message: "You already have a pending electee status request.",
      };
    }
    return { ok: false, message: `Could not submit request: ${error.message}` };
  }

  revalidatePath("/profile");
  revalidatePath("/admin/members");
  return {
    ok: true,
    message:
      "Electee status request submitted. An officer will review it shortly.",
  };
}
