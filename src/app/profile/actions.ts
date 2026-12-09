"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { sanitizeExternalUrl } from "@/lib/auth/policy";
import { parseTutoringCourses } from "@/lib/events/tutoring";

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

  const major = String(formData.get("major") ?? "").trim() || null;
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

  const rawTutoringCourses = String(formData.get("tutoring_courses") ?? "");
  const tutoringCourses = parseTutoringCourses(rawTutoringCourses);

  const linkedinUrl = sanitizeExternalUrl(
    String(formData.get("linkedin_url") ?? "")
  );
  const githubUrl = sanitizeExternalUrl(
    String(formData.get("github_url") ?? "")
  );
  const websiteUrl = sanitizeExternalUrl(
    String(formData.get("website_url") ?? "")
  );

  const openToContact =
    formData.get("open_to_contact") === "on" ||
    formData.get("open_to_contact") === "true";

  const markCompleted =
    formData.get("complete_onboarding") === "true" || profile.profile_completed;

  const rawElecteeLevel = String(formData.get("electee_level") ?? "").trim();
  if (rawElecteeLevel !== "undergrad" && rawElecteeLevel !== "grad") {
    return {
      ok: false,
      message: "Please specify whether you are an Undergraduate or Graduate student.",
    };
  }

  const rawIeeeMember = String(formData.get("ieee_member_number") ?? "")
    .replace(/[^0-9A-Za-z-]/g, "")
    .slice(0, 24);
  const ieeeMemberNumber = rawIeeeMember || null;

  const updatePayload: Record<string, unknown> = {
    full_name: fullName,
    major,
    grad_term: gradTerm,
    initiation_term: initiationTerm,
    ieee_member_number: ieeeMemberNumber,
    bio,
    interests,
    tutoring_courses: tutoringCourses,
    linkedin_url: linkedinUrl,
    github_url: githubUrl,
    website_url: websiteUrl,
    open_to_contact: openToContact,
    profile_completed: markCompleted,
    electee_level: rawElecteeLevel,
  };

  const { error } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", profile.id);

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
  if (profile.is_officer || profile.is_advisor) {
    revalidatePath("/leadership");
  }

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
    .upload(path, file, { contentType: file.type, upsert: true });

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

  revalidatePath("/profile");
  revalidatePath("/onboarding");
  revalidatePath("/members");
  if (profile.is_officer || profile.is_advisor) {
    revalidatePath("/leadership");
  }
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
