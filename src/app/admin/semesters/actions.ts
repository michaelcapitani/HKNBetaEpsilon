"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canEditSiteContent, canManageProgress } from "@/lib/auth/policy";
import {
  isRequirementTrack,
  type RequirementTrack,
  type RequirementUnit,
} from "@/lib/progress/types";

export interface SemesterActionResult {
  ok: boolean;
  message: string;
}

function slugify(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function revalidateRequirementRoutes() {
  revalidatePath("/admin/semesters");
  revalidatePath("/admin/progress");
  revalidatePath("/progress");
  revalidatePath("/requirements");
  revalidatePath("/requirements/electing");
  revalidatePath("/requirements/active-member");
}

async function assertCanManageSemesters() {
  const caller = await getCurrentProfile();
  if (!caller || (!canManageProgress(caller) && !canEditSiteContent(caller))) {
    return { supabase: null, error: "Semester management permission required." };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { supabase: null, error: "Supabase not configured." };
  return { supabase, error: null };
}

export async function createSemesterAction(
  formData: FormData
): Promise<SemesterActionResult> {
  const check = await assertCanManageSemesters();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const name = String(formData.get("name") ?? "").trim();
  const startsOn = String(formData.get("starts_on") ?? "").trim();
  const endsOn = String(formData.get("ends_on") ?? "").trim();

  if (!name || !startsOn || !endsOn) {
    return { ok: false, message: "Name, start date, and end date are required." };
  }

  const slug = slugify(name);
  const { error } = await check.supabase.from("semesters").insert({
    name,
    slug,
    starts_on: startsOn,
    ends_on: endsOn,
    is_active: false,
  });

  if (error) {
    return { ok: false, message: `Could not create semester: ${error.message}` };
  }

  revalidateRequirementRoutes();
  return { ok: true, message: `Created semester "${name}".` };
}

export async function setActiveSemesterAction(
  semesterId: string
): Promise<SemesterActionResult> {
  const check = await assertCanManageSemesters();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  // Clear existing active flag first to satisfy semesters_single_active_idx
  await check.supabase
    .from("semesters")
    .update({ is_active: false })
    .eq("is_active", true);

  const { error } = await check.supabase
    .from("semesters")
    .update({ is_active: true })
    .eq("id", semesterId);

  if (error) {
    return { ok: false, message: `Could not activate semester: ${error.message}` };
  }

  revalidateRequirementRoutes();
  return { ok: true, message: "Active semester updated." };
}

export async function createRequirementCategoryAction(
  formData: FormData
): Promise<SemesterActionResult> {
  const check = await assertCanManageSemesters();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const semesterId = String(formData.get("semester_id") ?? "").trim();
  const rawTrack = String(formData.get("track") ?? "electee_undergrad").trim();
  const track: RequirementTrack = isRequirementTrack(rawTrack)
    ? rawTrack
    : "electee_undergrad";
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const unit = String(formData.get("unit") ?? "hours").trim() as RequirementUnit;
  const targetVal = Number(formData.get("target_value") ?? 1);
  const requiresPdfUpload =
    formData.get("requires_pdf_upload") === "on" ||
    formData.get("requires_pdf_upload") === "true";

  if (!semesterId || !name) {
    return { ok: false, message: "Semester and category name are required." };
  }

  const { data: existingRows } = await check.supabase
    .from("requirement_categories")
    .select("sort_order")
    .eq("semester_id", semesterId)
    .eq("track", track)
    .order("sort_order", { ascending: false })
    .limit(1);
  const nextSortOrder = (existingRows?.[0]?.sort_order ?? 0) + 1;

  const { error } = await check.supabase.from("requirement_categories").insert({
    semester_id: semesterId,
    track,
    slug: slugify(name),
    name,
    description,
    unit,
    target_value: Number.isNaN(targetVal) ? 1 : Math.max(0, targetVal),
    sort_order: nextSortOrder,
    requires_pdf_upload: requiresPdfUpload,
  });

  if (error) {
    return { ok: false, message: `Could not add requirement: ${error.message}` };
  }

  revalidateRequirementRoutes();
  return { ok: true, message: `Added requirement "${name}".` };
}

export async function updateRequirementCategoryAction(
  formData: FormData
): Promise<SemesterActionResult> {
  const check = await assertCanManageSemesters();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const categoryId = String(formData.get("id") ?? "").trim();
  const rawTrack = String(formData.get("track") ?? "electee_undergrad").trim();
  const track: RequirementTrack = isRequirementTrack(rawTrack)
    ? rawTrack
    : "electee_undergrad";
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const unit = String(formData.get("unit") ?? "hours").trim() as RequirementUnit;
  const targetVal = Number(formData.get("target_value") ?? 1);
  const requiresPdfUpload =
    formData.get("requires_pdf_upload") === "on" ||
    formData.get("requires_pdf_upload") === "true";

  if (!categoryId || !name) {
    return { ok: false, message: "Requirement ID and name are required." };
  }

  const { error } = await check.supabase
    .from("requirement_categories")
    .update({
      track,
      name,
      description,
      unit,
      target_value: Number.isNaN(targetVal) ? 1 : Math.max(0, targetVal),
      requires_pdf_upload: requiresPdfUpload,
    })
    .eq("id", categoryId);

  if (error) {
    return { ok: false, message: `Update failed: ${error.message}` };
  }

  revalidateRequirementRoutes();
  return { ok: true, message: `Updated requirement "${name}".` };
}

export async function reorderRequirementCategoriesAction(
  semesterId: string,
  track: RequirementTrack,
  orderedIds: string[]
): Promise<SemesterActionResult> {
  const check = await assertCanManageSemesters();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  if (!semesterId || orderedIds.length === 0) {
    return { ok: false, message: "No requirement order provided." };
  }

  for (let index = 0; index < orderedIds.length; index += 1) {
    const { error } = await check.supabase
      .from("requirement_categories")
      .update({ sort_order: index + 1 })
      .eq("id", orderedIds[index])
      .eq("semester_id", semesterId)
      .eq("track", track);

    if (error) {
      return { ok: false, message: `Reorder failed: ${error.message}` };
    }
  }

  revalidateRequirementRoutes();
  return { ok: true, message: "Requirement order saved." };
}

export async function deleteRequirementCategoryAction(
  categoryId: string
): Promise<SemesterActionResult> {
  const check = await assertCanManageSemesters();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const { error } = await check.supabase
    .from("requirement_categories")
    .delete()
    .eq("id", categoryId);

  if (error) {
    return { ok: false, message: `Delete failed: ${error.message}` };
  }

  revalidateRequirementRoutes();
  return { ok: true, message: "Requirement category removed." };
}
