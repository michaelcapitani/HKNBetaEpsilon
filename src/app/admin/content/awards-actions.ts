"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canEditSiteContent, sanitizeExternalUrl } from "@/lib/auth/policy";
import type { ActionResult } from "@/app/admin/actions";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ProfessorAwardRow {
  id: string;
  academic_year: string;
  professor_name: string;
  department: string | null;
  citation: string | null;
  story_url: string | null;
  sort_order: number;
  created_at?: string;
}

async function requireAwardsEditor() {
  const profile = await getCurrentProfile();
  const allowed = Boolean(
    profile && (canEditSiteContent(profile) || profile.is_officer)
  );
  if (!profile || !allowed) {
    return {
      error: "Officer, Admin, or Content Editor permission required.",
      profile: null,
    };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: "Supabase client is not configured.", profile: null };
  }
  return { error: null, profile, supabase };
}

async function requireContentEditor() {
  const profile = await getCurrentProfile();
  if (!profile || !canEditSiteContent(profile)) {
    return {
      error: "Admin or Content Editor permission required.",
      profile: null,
    };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: "Supabase client is not configured.", profile: null };
  }
  return { error: null, profile, supabase };
}

function revalidateAwardsPages() {
  revalidatePath("/");
  revalidatePath("/awards");
  revalidatePath("/admin/content");
}

export async function upsertProfessorAwardAction(input: {
  id?: string;
  academic_year: string;
  professor_name: string;
  department?: string | null;
  citation?: string | null;
  story_url?: string | null;
  sort_order?: number;
}): Promise<ActionResult> {
  const auth = await requireAwardsEditor();
  if (auth.error || !auth.supabase) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const academic_year = input.academic_year.trim();
  const professor_name = input.professor_name.trim();
  if (!academic_year || !professor_name) {
    return {
      ok: false,
      message: "Academic year and professor name are required.",
    };
  }

  const row = {
    academic_year,
    professor_name,
    department: input.department?.trim() || null,
    citation: input.citation?.trim() || null,
    story_url: sanitizeExternalUrl(input.story_url),
    sort_order: Number.isFinite(input.sort_order) ? Number(input.sort_order) : 0,
  };

  if (input.id && UUID_RE.test(input.id)) {
    const { error } = await auth.supabase
      .from("professor_of_the_year_awards")
      .update(row)
      .eq("id", input.id);
    if (error) {
      return { ok: false, message: `Save failed: ${error.message}` };
    }
  } else {
    const { error } = await auth.supabase
      .from("professor_of_the_year_awards")
      .insert(row);
    if (error) {
      return { ok: false, message: `Save failed: ${error.message}` };
    }
  }

  revalidateAwardsPages();
  return {
    ok: true,
    message: `Saved ${academic_year} Professor of the Year entry for ${professor_name}.`,
  };
}

export async function deleteProfessorAwardAction(
  id: string
): Promise<ActionResult> {
  const auth = await requireAwardsEditor();
  if (auth.error || !auth.supabase) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }
  if (!UUID_RE.test(id)) {
    return { ok: false, message: "Invalid professor award ID." };
  }

  const { error } = await auth.supabase
    .from("professor_of_the_year_awards")
    .delete()
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Delete failed: ${error.message}` };
  }

  revalidateAwardsPages();
  return { ok: true, message: "Professor of the Year entry removed." };
}

export async function upsertChapterAwardWithStoryAction(input: {
  id?: string;
  title: string;
  award_year: string;
  description: string;
  story_url?: string | null;
  sort_order: number;
  is_active: boolean;
}): Promise<ActionResult> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const title = input.title.trim();
  if (!title) {
    return { ok: false, message: "Award title is required." };
  }

  const baseRow = {
    title,
    award_year: input.award_year.trim(),
    description: input.description.trim(),
    sort_order: Number.isFinite(input.sort_order) ? input.sort_order : 10,
    is_active: input.is_active,
  };

  const withStoryRow = {
    ...baseRow,
    story_url: sanitizeExternalUrl(input.story_url),
  };

  if (input.id && UUID_RE.test(input.id)) {
    let { error } = await auth.supabase
      .from("chapter_awards")
      .update(withStoryRow)
      .eq("id", input.id);
    if (error && error.message.toLowerCase().includes("story_url")) {
      const retry = await auth.supabase
        .from("chapter_awards")
        .update(baseRow)
        .eq("id", input.id);
      error = retry.error;
    }
    if (error) {
      return { ok: false, message: `Save failed: ${error.message}` };
    }
  } else {
    let { error } = await auth.supabase
      .from("chapter_awards")
      .insert(withStoryRow);
    if (error && error.message.toLowerCase().includes("story_url")) {
      const retry = await auth.supabase
        .from("chapter_awards")
        .insert(baseRow);
      error = retry.error;
    }
    if (error) {
      return { ok: false, message: `Save failed: ${error.message}` };
    }
  }

  revalidateAwardsPages();
  return { ok: true, message: `Saved award "${title}".` };
}
