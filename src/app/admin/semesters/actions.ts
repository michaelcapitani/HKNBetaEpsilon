"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import {
  canEditSiteContent,
  canManageMembers,
  canManageProgress,
} from "@/lib/auth/policy";
import {
  isBaseRequirementTrack,
  isRequirementTrack,
  type BaseRequirementTrack,
  type RequirementTrack,
  type RequirementUnit,
} from "@/lib/progress/types";

export interface SemesterActionResult {
  ok: boolean;
  message: string;
}

export interface TransitionElecteeItem {
  id: string;
  full_name: string;
  email: string;
  uniqname: string | null;
  electee_level: "undergrad" | "grad" | null;
  major: string | null;
  grad_term: string | null;
  initiation_term: string | null;
}

export interface TransitionOfficerItem {
  id: string;
  full_name: string;
  email: string;
  officer_title: string | null;
  officer_description: string | null;
}

export interface SemesterTransitionDataResult {
  ok: boolean;
  electees: TransitionElecteeItem[];
  officers: TransitionOfficerItem[];
  archivedOfficerCount: number;
  error?: string;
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

export async function deleteSemesterAction(
  semesterId: string
): Promise<SemesterActionResult> {
  const check = await assertCanManageSemesters();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const { data: sem } = await check.supabase
    .from("semesters")
    .select("id, name, is_active")
    .eq("id", semesterId)
    .maybeSingle();

  if (!sem) {
    return { ok: false, message: "Semester not found." };
  }

  if (sem.is_active) {
    return {
      ok: false,
      message: "Cannot delete the currently active semester. Set another semester active first.",
    };
  }

  const { error } = await check.supabase
    .from("semesters")
    .delete()
    .eq("id", semesterId);

  if (error) {
    return { ok: false, message: `Could not delete semester: ${error.message}` };
  }

  revalidateRequirementRoutes();
  revalidatePath("/leadership");
  revalidatePath("/admin/leadership");
  return { ok: true, message: `Deleted semester "${sem.name}".` };
}

export async function createAwardTrackAction(
  formData: FormData
): Promise<SemesterActionResult> {
  const check = await assertCanManageSemesters();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const semesterId = String(formData.get("semester_id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const requiresBase =
    formData.get("requires_base_completion") === "on" ||
    formData.get("requires_base_completion") === "true";

  const rawApplies = formData
    .getAll("applies_to_tracks")
    .map((v) => String(v).trim())
    .filter((v): v is BaseRequirementTrack => isBaseRequirementTrack(v));

  if (!semesterId || !name) {
    return { ok: false, message: "Semester and award track name are required." };
  }
  if (rawApplies.length === 0) {
    return {
      ok: false,
      message: "Select at least one base track this award applies to.",
    };
  }

  const slug = slugify(name);
  if (!slug) {
    return { ok: false, message: "Award track name must contain letters or numbers." };
  }

  const { data: existing } = await check.supabase
    .from("award_tracks")
    .select("sort_order")
    .eq("semester_id", semesterId)
    .order("sort_order", { ascending: false })
    .limit(1);
  const nextSortOrder = (existing?.[0]?.sort_order ?? 0) + 1;

  const { error } = await check.supabase.from("award_tracks").insert({
    semester_id: semesterId,
    slug,
    name,
    description,
    applies_to_tracks: rawApplies,
    requires_base_completion: requiresBase,
    sort_order: nextSortOrder,
  });

  if (error) {
    return { ok: false, message: `Could not create award track: ${error.message}` };
  }

  revalidateRequirementRoutes();
  return { ok: true, message: `Created award track "${name}".` };
}

export async function deleteAwardTrackAction(
  awardTrackId: string
): Promise<SemesterActionResult> {
  const check = await assertCanManageSemesters();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const { data: award } = await check.supabase
    .from("award_tracks")
    .select("id, semester_id, slug, name")
    .eq("id", awardTrackId)
    .maybeSingle();

  if (!award) {
    return { ok: false, message: "Award track not found." };
  }

  // Clean up any requirement_categories belonging to this award track
  await check.supabase
    .from("requirement_categories")
    .delete()
    .eq("semester_id", award.semester_id)
    .eq("track", `award:${award.slug}`);

  const { error } = await check.supabase
    .from("award_tracks")
    .delete()
    .eq("id", awardTrackId);

  if (error) {
    return { ok: false, message: `Could not delete award track: ${error.message}` };
  }

  revalidateRequirementRoutes();
  return { ok: true, message: `Deleted award track "${award.name}".` };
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
  const parentSlug = String(formData.get("parent_slug") ?? "").trim() || null;
  const rawHook = String(formData.get("feature_hook") ?? "").trim();
  const featureHook =
    rawHook === "tutoring" || rawHook === "db_cafe" ? rawHook : null;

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
    parent_slug: parentSlug,
    feature_hook: featureHook,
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
  const parentSlug = String(formData.get("parent_slug") ?? "").trim() || null;
  const rawHook = String(formData.get("feature_hook") ?? "").trim();
  const featureHook =
    rawHook === "tutoring" || rawHook === "db_cafe" ? rawHook : null;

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
      parent_slug: parentSlug,
      feature_hook: featureHook,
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

export async function cloneSemesterRequirementsAction(
  sourceSemesterId: string,
  targetSemesterId: string
): Promise<SemesterActionResult> {
  const check = await assertCanManageSemesters();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  if (!sourceSemesterId || !targetSemesterId || sourceSemesterId === targetSemesterId) {
    return {
      ok: false,
      message: "Choose a different source semester to copy rules from.",
    };
  }

  const [
    { data: sourceCats, error: sourceCatsError },
    { data: targetCats, error: targetCatsError },
    { data: sourceAwards, error: sourceAwardsError },
    { data: targetAwards, error: targetAwardsError },
  ] = await Promise.all([
    check.supabase
      .from("requirement_categories")
      .select("*")
      .eq("semester_id", sourceSemesterId)
      .order("sort_order", { ascending: true }),
    check.supabase
      .from("requirement_categories")
      .select("track, slug")
      .eq("semester_id", targetSemesterId),
    check.supabase
      .from("award_tracks")
      .select("*")
      .eq("semester_id", sourceSemesterId)
      .order("sort_order", { ascending: true }),
    check.supabase
      .from("award_tracks")
      .select("slug")
      .eq("semester_id", targetSemesterId),
  ]);

  const loadError =
    sourceCatsError ?? targetCatsError ?? sourceAwardsError ?? targetAwardsError;
  if (loadError) {
    return { ok: false, message: `Clone failed: ${loadError.message}` };
  }

  const existingAwardSlugs = new Set((targetAwards ?? []).map((a) => String(a.slug)));
  const newAwards = (sourceAwards ?? [])
    .filter((a) => !existingAwardSlugs.has(String(a.slug)))
    .map((a) => ({
      semester_id: targetSemesterId,
      slug: a.slug,
      name: a.name,
      description: a.description,
      applies_to_tracks: a.applies_to_tracks,
      requires_base_completion: a.requires_base_completion,
      sort_order: a.sort_order,
    }));

  if (newAwards.length > 0) {
    const { error: awardInsertError } = await check.supabase
      .from("award_tracks")
      .insert(newAwards);
    if (awardInsertError) {
      return {
        ok: false,
        message: `Award track clone failed: ${awardInsertError.message}`,
      };
    }
  }

  const existingCatKeys = new Set(
    (targetCats ?? []).map((c) => `${c.track}::${c.slug}`)
  );
  const newCats = (sourceCats ?? [])
    .filter((c) => !existingCatKeys.has(`${c.track}::${c.slug}`))
    .map((c) => ({
      semester_id: targetSemesterId,
      track: c.track,
      slug: c.slug,
      name: c.name,
      description: c.description,
      unit: c.unit,
      target_value: c.target_value,
      sort_order: c.sort_order,
      requires_pdf_upload: c.requires_pdf_upload,
      parent_slug: c.parent_slug ?? null,
      feature_hook: c.feature_hook ?? null,
    }));

  if (newCats.length === 0 && newAwards.length === 0) {
    return {
      ok: true,
      message: "Target semester already contains all rules from that source semester.",
    };
  }

  if (newCats.length > 0) {
    const { error } = await check.supabase
      .from("requirement_categories")
      .insert(newCats);
    if (error) {
      return { ok: false, message: `Clone failed: ${error.message}` };
    }
  }

  revalidateRequirementRoutes();
  return {
    ok: true,
    message: `Copied ${newCats.length} requirement rule(s) and ${newAwards.length} award track(s).`,
  };
}

function inferLeadershipRoleGroup(
  title: string | null | undefined,
  isAdvisor: boolean
): "executive_board" | "committee_chairs" | "faculty_advisors" {
  if (isAdvisor) return "faculty_advisors";
  const t = (title ?? "").toLowerCase();
  if (
    t.includes("president") ||
    t.includes("treasurer") ||
    t.includes("secretary") ||
    t.includes("vp")
  ) {
    return "executive_board";
  }
  return "committee_chairs";
}

export async function loadSemesterTransitionDataAction(
  semesterId: string
): Promise<SemesterTransitionDataResult> {
  const check = await assertCanManageSemesters();
  if (check.error || !check.supabase) {
    return {
      ok: false,
      electees: [],
      officers: [],
      archivedOfficerCount: 0,
      error: check.error ?? "Unauthorized.",
    };
  }

  const [
    { data: electeeRows, error: electeeErr },
    { data: officerRows, error: officerErr },
    archivedRes,
  ] = await Promise.all([
    check.supabase
      .from("profiles")
      .select(
        "id, full_name, email, uniqname, electee_level, major, grad_term, initiation_term"
      )
      .eq("membership_status", "electee")
      .order("full_name", { ascending: true }),
    check.supabase
      .from("profiles")
      .select("id, full_name, email, officer_title, officer_description")
      .eq("is_officer", true)
      .order("officer_title", { ascending: true }),
    semesterId
      ? check.supabase
          .from("leadership_entries")
          .select("id", { count: "exact", head: true })
          .eq("semester_id", semesterId)
      : Promise.resolve({ count: 0, error: null }),
  ]);

  const err = electeeErr ?? officerErr ?? archivedRes.error;
  if (err) {
    return {
      ok: false,
      electees: [],
      officers: [],
      archivedOfficerCount: 0,
      error: err.message,
    };
  }

  return {
    ok: true,
    electees: (electeeRows ?? []) as TransitionElecteeItem[],
    officers: (officerRows ?? []) as TransitionOfficerItem[],
    archivedOfficerCount: archivedRes.count ?? 0,
  };
}

export async function graduateCompletedElecteesAction(
  semesterId: string,
  profileIds: string[]
): Promise<SemesterActionResult> {
  const caller = await getCurrentProfile();
  if (
    !caller ||
    (!canManageMembers(caller) && !canManageProgress(caller) && !caller.is_admin)
  ) {
    return {
      ok: false,
      message: "Member management or progress permission required to graduate electees.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase not configured." };
  }

  const cleanedIds = Array.from(
    new Set(profileIds.map((id) => id.trim()).filter(Boolean))
  );
  if (cleanedIds.length === 0) {
    return { ok: false, message: "Select at least one electee to graduate." };
  }

  let semesterName: string | null = null;
  if (semesterId.trim()) {
    const { data: semRow } = await supabase
      .from("semesters")
      .select("name")
      .eq("id", semesterId.trim())
      .maybeSingle();
    semesterName = (semRow?.name as string | undefined) ?? null;
  }

  const updatePayload: Record<string, unknown> = {
    membership_status: "active_member",
  };
  if (semesterName) {
    updatePayload.initiation_term = semesterName;
  }

  const { data: updatedRows, error } = await supabase
    .from("profiles")
    .update(updatePayload)
    .in("id", cleanedIds)
    .eq("membership_status", "electee")
    .select("id");

  if (error) {
    return {
      ok: false,
      message: `Could not graduate electees: ${error.message}`,
    };
  }

  const count = (updatedRows ?? []).length;
  revalidatePath("/admin/semesters");
  revalidatePath("/admin/members");
  revalidatePath("/admin/progress");
  revalidatePath("/members");

  if (count === 0) {
    return {
      ok: false,
      message:
        "No electees were updated. Ensure you have Admin or Advisor permissions and selected current electees.",
    };
  }

  return {
    ok: true,
    message: `Graduated ${count} electee${count === 1 ? "" : "s"} to Active Member${semesterName ? ` (${semesterName})` : ""}.`,
  };
}

export async function archiveCurrentOfficersToLeadershipAction(
  semesterId: string
): Promise<SemesterActionResult> {
  const caller = await getCurrentProfile();
  if (
    !caller ||
    (!canEditSiteContent(caller) &&
      !canManageMembers(caller) &&
      !canManageProgress(caller))
  ) {
    return {
      ok: false,
      message: "Officer or Content Editor permission required to archive leadership.",
    };
  }

  if (!semesterId.trim()) {
    return { ok: false, message: "Select a semester first." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase not configured." };
  }

  const [
    { data: officers, error: officersErr },
    { data: existingEntries, error: existingErr },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, email, officer_title, officer_description, avatar_url, is_advisor"
      )
      .eq("is_officer", true)
      .order("officer_title", { ascending: true }),
    supabase
      .from("leadership_entries")
      .select("email, full_name, sort_order")
      .eq("semester_id", semesterId.trim()),
  ]);

  if (officersErr) {
    return { ok: false, message: `Could not load officers: ${officersErr.message}` };
  }
  if (existingErr) {
    return {
      ok: false,
      message: `Could not check existing leadership entries: ${existingErr.message}`,
    };
  }

  const officerList = (officers ?? []) as Array<{
    id: string;
    full_name: string;
    email: string;
    officer_title: string | null;
    officer_description: string | null;
    avatar_url: string | null;
    is_advisor: boolean;
  }>;

  if (officerList.length === 0) {
    return { ok: true, message: "No current officer profiles found to archive." };
  }

  const existingEmails = new Set<string>();
  const existingNames = new Set<string>();
  let maxSortOrder = 0;

  for (const row of existingEntries ?? []) {
    if (row.email) existingEmails.add(String(row.email).trim().toLowerCase());
    if (row.full_name) {
      existingNames.add(String(row.full_name).trim().toLowerCase());
    }
    const order = Number(row.sort_order ?? 0);
    if (order > maxSortOrder) maxSortOrder = order;
  }

  const toInsert = officerList
    .filter((officer) => {
      const emailKey = (officer.email ?? "").trim().toLowerCase();
      const nameKey = (officer.full_name ?? "").trim().toLowerCase();
      if (emailKey && existingEmails.has(emailKey)) return false;
      if (nameKey && existingNames.has(nameKey)) return false;
      return true;
    })
    .map((officer, index) => ({
      semester_id: semesterId.trim(),
      full_name: (officer.full_name || officer.email).trim(),
      role_title: (officer.officer_title || "Officer").trim(),
      role_group: inferLeadershipRoleGroup(
        officer.officer_title,
        Boolean(officer.is_advisor)
      ),
      role_description: (officer.officer_description ?? "").trim(),
      email: officer.email.trim().toLowerCase(),
      photo_url: officer.avatar_url ?? null,
      sort_order: maxSortOrder + index + 1,
      is_active: true,
    }));

  const skippedCount = officerList.length - toInsert.length;

  if (toInsert.length === 0) {
    return {
      ok: true,
      message: `All ${officerList.length} current officer(s) are already archived for this semester.`,
    };
  }

  const { error: insertErr } = await supabase
    .from("leadership_entries")
    .insert(toInsert);

  if (insertErr) {
    return {
      ok: false,
      message: `Could not archive officers (Content Editor or Admin role required): ${insertErr.message}`,
    };
  }

  revalidatePath("/admin/semesters");
  revalidatePath("/admin/leadership");
  revalidatePath("/leadership");

  return {
    ok: true,
    message: `Archived ${toInsert.length} officer${toInsert.length === 1 ? "" : "s"} to leadership history${skippedCount > 0 ? ` (${skippedCount} already present)` : ""}.`,
  };
}
