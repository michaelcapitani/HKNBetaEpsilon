"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canEditSiteContent, sanitizeExternalUrl, sanitizeLinkUrl } from "@/lib/auth/policy";
import { isFacultyAdvisorTitle } from "@/lib/cms/sorting";
import type {
  ContentSectionGroup,
  LeadershipGroup,
  SponsorTier,
} from "@/lib/cms/types";

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
}

const IMAGE_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

async function requireContentEditor() {
  const profile = await getCurrentProfile();
  if (!profile || !canEditSiteContent(profile)) {
    return { error: "Admin or Content Editor permission required.", profile: null };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: "Supabase client is not configured.", profile: null };
  }
  return { error: null, profile, supabase };
}

function revalidatePublicSite() {
  revalidatePath("/");
  revalidatePath("/tutoring");
  revalidatePath("/db-cafe");
  revalidatePath("/requirements");
  revalidatePath("/requirements/invitation");
  revalidatePath("/requirements/electing");
  revalidatePath("/requirements/active-member");
  revalidatePath("/leadership");
  revalidatePath("/companies");
  revalidatePath("/documents");
  revalidatePath("/admin/content");
  revalidatePath("/admin/leadership");
  revalidatePath("/admin/sponsors");
}

export async function saveSiteContentAction(input: {
  slug: string;
  title: string;
  section_group: ContentSectionGroup;
  eyebrow: string;
  body_md: string;
}): Promise<ActionResult> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase || !auth.profile) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const slug = input.slug.trim();
  const title = input.title.trim();
  if (!slug || !title) {
    return { ok: false, message: "Slug and title are required." };
  }

  const { error } = await auth.supabase.from("site_content").upsert(
    {
      slug,
      title,
      section_group: input.section_group,
      eyebrow: input.eyebrow.trim(),
      body_md: input.body_md,
      updated_by: auth.profile.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "slug" }
  );

  if (error) {
    return {
      ok: false,
      message: `Save failed: ${error.message}. Ensure the Phase 1 SQL migration has been applied.`,
    };
  }

  revalidatePublicSite();
  return { ok: true, message: `Saved "${title}" (${slug}).` };
}

export async function upsertLeadershipAction(input: {
  id?: string;
  full_name: string;
  role_title: string;
  role_group: LeadershipGroup;
  role_description: string;
  email: string;
  photo_url?: string | null;
  semester_id?: string | null;
  sort_order?: number;
  is_active: boolean;
}): Promise<ActionResult> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const full_name = input.full_name.trim();
  const role_title = input.role_title.trim();
  if (!full_name || !role_title) {
    return { ok: false, message: "Full name and role title are required." };
  }

  const isExistingUuid =
    input.id &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      input.id
    );

  let resolvedSortOrder = Number.isFinite(input.sort_order)
    ? input.sort_order!
    : undefined;

  if (isExistingUuid) {
    const { data: existing } = await auth.supabase
      .from("leadership_entries")
      .select("role_group, sort_order")
      .eq("id", input.id!)
      .maybeSingle();

    if (
      existing &&
      existing.role_group === input.role_group &&
      resolvedSortOrder === undefined
    ) {
      resolvedSortOrder = existing.sort_order;
    }
  }

  if (resolvedSortOrder === undefined) {
    if (
      input.role_group === "faculty_advisors" &&
      isFacultyAdvisorTitle(role_title)
    ) {
      resolvedSortOrder = 0;
    } else {
      const { data: groupRows } = await auth.supabase
        .from("leadership_entries")
        .select("sort_order")
        .eq("role_group", input.role_group)
        .order("sort_order", { ascending: false })
        .limit(1);
      const maxOrder = groupRows?.[0]?.sort_order ?? 0;
      resolvedSortOrder = maxOrder + 1;
    }
  }

  const payload: Record<string, unknown> = {
    full_name,
    role_title,
    role_group: input.role_group,
    role_description: input.role_description.trim(),
    email: input.email.trim() || null,
    semester_id: input.semester_id?.trim() || null,
    sort_order: resolvedSortOrder,
    is_active: Boolean(input.is_active),
    updated_at: new Date().toISOString(),
  };

  if (input.photo_url !== undefined) {
    payload.photo_url = sanitizeExternalUrl(input.photo_url);
  } else if (!isExistingUuid) {
    payload.photo_url = null;
  }

  const query = isExistingUuid
    ? auth.supabase.from("leadership_entries").update(payload).eq("id", input.id!)
    : auth.supabase.from("leadership_entries").insert(payload);

  const { error } = await query;
  if (error) {
    return {
      ok: false,
      message: `Could not save leadership entry: ${error.message}`,
    };
  }

  revalidatePublicSite();
  return { ok: true, message: `Saved ${full_name} (${role_title}).` };
}

export async function reorderLeadershipAction(
  roleGroup: LeadershipGroup,
  orderedIds: string[]
): Promise<ActionResult> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const uniqueIds = Array.from(new Set(orderedIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return { ok: false, message: "No entries to reorder." };
  }

  const now = new Date().toISOString();
  const updates = await Promise.all(
    uniqueIds.map((id, index) =>
      auth.supabase!
        .from("leadership_entries")
        .update({ sort_order: index + 1, updated_at: now })
        .eq("id", id)
        .eq("role_group", roleGroup)
    )
  );

  const failed = updates.find((r) => r.error);
  if (failed?.error) {
    return {
      ok: false,
      message: `Reorder failed: ${failed.error.message}`,
    };
  }

  revalidatePublicSite();
  return { ok: true, message: "Order updated." };
}

export async function deleteLeadershipAction(id: string): Promise<ActionResult> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const { error } = await auth.supabase
    .from("leadership_entries")
    .delete()
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Delete failed: ${error.message}` };
  }

  revalidatePublicSite();
  return { ok: true, message: "Leadership entry removed." };
}

export async function upsertSponsorAction(input: {
  id?: string;
  name: string;
  tier: SponsorTier;
  logo_url: string;
  website_url: string;
  description: string;
  sort_order?: number;
  is_active: boolean;
}): Promise<ActionResult> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const name = input.name.trim();
  if (!name) {
    return { ok: false, message: "Sponsor name is required." };
  }

  const isExistingUuid =
    input.id &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      input.id
    );

  let resolvedSortOrder = Number.isFinite(input.sort_order)
    ? input.sort_order!
    : undefined;

  if (isExistingUuid) {
    const { data: existing } = await auth.supabase
      .from("sponsors")
      .select("tier, sort_order")
      .eq("id", input.id!)
      .maybeSingle();

    if (
      existing &&
      existing.tier === input.tier &&
      resolvedSortOrder === undefined
    ) {
      resolvedSortOrder = existing.sort_order;
    }
  }

  if (resolvedSortOrder === undefined) {
    const { data: tierRows } = await auth.supabase
      .from("sponsors")
      .select("sort_order")
      .eq("tier", input.tier)
      .order("sort_order", { ascending: false })
      .limit(1);
    const maxOrder = tierRows?.[0]?.sort_order ?? 0;
    resolvedSortOrder = maxOrder + 1;
  }

  const payload = {
    name,
    tier: input.tier,
    logo_url: sanitizeExternalUrl(input.logo_url),
    website_url: sanitizeLinkUrl(input.website_url, { allowMailto: true }),
    description: input.description.trim(),
    sort_order: resolvedSortOrder,
    is_active: Boolean(input.is_active),
    updated_at: new Date().toISOString(),
  };

  const query = isExistingUuid
    ? auth.supabase.from("sponsors").update(payload).eq("id", input.id!)
    : auth.supabase.from("sponsors").insert(payload);

  const { error } = await query;
  if (error) {
    return { ok: false, message: `Could not save sponsor: ${error.message}` };
  }

  revalidatePublicSite();
  return { ok: true, message: `Saved sponsor "${name}".` };
}

export async function reorderSponsorsAction(
  tier: SponsorTier,
  orderedIds: string[]
): Promise<ActionResult> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const uniqueIds = Array.from(new Set(orderedIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return { ok: false, message: "No sponsors to reorder." };
  }

  const now = new Date().toISOString();
  const updates = await Promise.all(
    uniqueIds.map((id, index) =>
      auth.supabase!
        .from("sponsors")
        .update({ sort_order: index + 1, updated_at: now })
        .eq("id", id)
        .eq("tier", tier)
    )
  );

  const failed = updates.find((r) => r.error);
  if (failed?.error) {
    return {
      ok: false,
      message: `Reorder failed: ${failed.error.message}`,
    };
  }

  revalidatePublicSite();
  return { ok: true, message: "Sponsor order updated." };
}

export async function deleteSponsorAction(id: string): Promise<ActionResult> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const { error } = await auth.supabase.from("sponsors").delete().eq("id", id);
  if (error) {
    return { ok: false, message: `Delete failed: ${error.message}` };
  }

  revalidatePublicSite();
  return { ok: true, message: "Sponsor removed." };
}

export async function uploadPublicAssetAction(
  formData: FormData
): Promise<ActionResult<{ publicUrl: string }>> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const file = formData.get("file");
  const folder = String(formData.get("folder") ?? "chapter").replace(
    /[^a-z0-9_-]/gi,
    ""
  );

  if (!(file instanceof File)) {
    return { ok: false, message: "No file provided." };
  }

  const ext = IMAGE_MIME_TO_EXT[file.type];
  if (!ext) {
    return {
      ok: false,
      message: "Unsupported file type. Upload JPEG, PNG, or WebP.",
    };
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, message: "File exceeds 4 MB upload limit." };
  }

  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const buffer = await file.arrayBuffer();

  const { error } = await auth.supabase.storage
    .from("public-assets")
    .upload(path, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    return { ok: false, message: `Upload failed: ${error.message}` };
  }

  const { data } = auth.supabase.storage.from("public-assets").getPublicUrl(path);
  return {
    ok: true,
    message: "Image uploaded.",
    data: { publicUrl: data.publicUrl },
  };
}

const MAX_PDF_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export async function uploadCorporatePacketPdfAction(
  formData: FormData
): Promise<ActionResult<{ publicUrl: string }>> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase || !auth.profile) {
    return { ok: false, message: auth.error || "Unauthorized." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Please select a PDF file to upload." };
  }

  const isPdf =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) {
    return { ok: false, message: "Only PDF files (.pdf) are supported." };
  }

  if (file.size > MAX_PDF_UPLOAD_BYTES) {
    return { ok: false, message: "PDF exceeds the 10 MB upload limit." };
  }

  const buffer = await file.arrayBuffer();
  const header = new Uint8Array(buffer.slice(0, 5));
  const isPdfMagic =
    header.length === 5 &&
    header[0] === 0x25 && // %
    header[1] === 0x50 && // P
    header[2] === 0x44 && // D
    header[3] === 0x46 && // F
    header[4] === 0x2d; // -
  if (!isPdfMagic) {
    return { ok: false, message: "Uploaded file is not a valid PDF document." };
  }

  const path = `corporate/sponsorship-packet-${Date.now()}.pdf`;

  const { error: uploadError } = await auth.supabase.storage
    .from("public-assets")
    .upload(path, buffer, {
      contentType: "application/pdf",
      upsert: false,
    });

  if (uploadError) {
    return { ok: false, message: `Upload failed: ${uploadError.message}` };
  }

  const { data } = auth.supabase.storage.from("public-assets").getPublicUrl(path);

  const { error: cmsError } = await auth.supabase.from("site_content").upsert(
    {
      slug: "companies_sponsorship_packet",
      eyebrow: "Corporate Relations",
      title: "Corporate Sponsorship Packet (PDF)",
      body_md: data.publicUrl,
      updated_by: auth.profile.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "slug" }
  );

  if (cmsError) {
    return {
      ok: false,
      message: `PDF uploaded, but failed to save link: ${cmsError.message}`,
    };
  }

  revalidatePath("/companies");
  revalidatePath("/admin/sponsors");

  return {
    ok: true,
    message: "Sponsorship Packet PDF published to /companies.",
    data: { publicUrl: data.publicUrl },
  };
}

export async function clearCorporatePacketPdfAction(): Promise<ActionResult> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase || !auth.profile) {
    return { ok: false, message: auth.error || "Unauthorized." };
  }

  const { error } = await auth.supabase.from("site_content").upsert(
    {
      slug: "companies_sponsorship_packet",
      eyebrow: "Corporate Relations",
      title: "Corporate Sponsorship Packet (PDF)",
      body_md: "",
      updated_by: auth.profile.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "slug" }
  );

  if (error) {
    return { ok: false, message: `Failed to clear packet: ${error.message}` };
  }

  revalidatePath("/companies");
  revalidatePath("/admin/sponsors");

  return {
    ok: true,
    message: "Sponsorship Packet reset to Work in Progress.",
  };
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function upsertImpactMetricAction(input: {
  id?: string;
  label: string;
  value: string;
  detail: string;
  sort_order: number;
  is_active: boolean;
}): Promise<ActionResult> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }

  const label = input.label.trim();
  const value = input.value.trim();
  if (!label || !value) {
    return { ok: false, message: "Label and value are required." };
  }

  const row = {
    label,
    value,
    detail: input.detail.trim(),
    sort_order: Number.isFinite(input.sort_order) ? input.sort_order : 10,
    is_active: input.is_active,
  };

  if (input.id && UUID_RE.test(input.id)) {
    const { error } = await auth.supabase
      .from("impact_metrics")
      .update(row)
      .eq("id", input.id);
    if (error) return { ok: false, message: `Save failed: ${error.message}` };
  } else {
    const { error } = await auth.supabase.from("impact_metrics").insert(row);
    if (error) return { ok: false, message: `Save failed: ${error.message}` };
  }

  revalidatePublicSite();
  return { ok: true, message: `Saved metric "${label}".` };
}

export async function deleteImpactMetricAction(
  id: string
): Promise<ActionResult> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }
  if (!UUID_RE.test(id)) {
    return { ok: false, message: "Cannot delete unsaved default metric." };
  }

  const { error } = await auth.supabase
    .from("impact_metrics")
    .delete()
    .eq("id", id);
  if (error) return { ok: false, message: `Delete failed: ${error.message}` };

  revalidatePublicSite();
  return { ok: true, message: "Impact metric removed." };
}

export async function upsertChapterAwardAction(input: {
  id?: string;
  title: string;
  award_year: string;
  description: string;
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

  const row = {
    title,
    award_year: input.award_year.trim(),
    description: input.description.trim(),
    sort_order: Number.isFinite(input.sort_order) ? input.sort_order : 10,
    is_active: input.is_active,
  };

  if (input.id && UUID_RE.test(input.id)) {
    const { error } = await auth.supabase
      .from("chapter_awards")
      .update(row)
      .eq("id", input.id);
    if (error) return { ok: false, message: `Save failed: ${error.message}` };
  } else {
    const { error } = await auth.supabase.from("chapter_awards").insert(row);
    if (error) return { ok: false, message: `Save failed: ${error.message}` };
  }

  revalidatePublicSite();
  return { ok: true, message: `Saved award "${title}".` };
}

export async function deleteChapterAwardAction(
  id: string
): Promise<ActionResult> {
  const auth = await requireContentEditor();
  if (auth.error || !auth.supabase) {
    return { ok: false, message: auth.error ?? "Unauthorized" };
  }
  if (!UUID_RE.test(id)) {
    return { ok: false, message: "Cannot delete unsaved default award." };
  }

  const { error } = await auth.supabase
    .from("chapter_awards")
    .delete()
    .eq("id", id);
  if (error) return { ok: false, message: `Delete failed: ${error.message}` };

  revalidatePublicSite();
  return { ok: true, message: "Chapter award removed." };
}
