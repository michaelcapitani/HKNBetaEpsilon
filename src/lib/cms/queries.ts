import { cache } from "react";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import {
  createPublicSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import {
  attachProfileAvatars,
  type ProfileAvatarLookupRow,
} from "./leadership-photos";
import {
  DEFAULT_ACTIVE_SEMESTER,
  DEFAULT_CHAPTER_AWARDS,
  DEFAULT_IMPACT_METRICS,
  DEFAULT_LEADERSHIP_ENTRIES,
  DEFAULT_REQUIREMENT_CATEGORIES,
  DEFAULT_SITE_CONTENT,
} from "./defaults";
import type {
  ChapterAward,
  ImpactMetric,
  LeadershipEntry,
  RequirementCategory,
  RequirementTrack,
  SemesterEntry,
  SiteContentEntry,
  SponsorEntry,
} from "./types";

const SITE_CONTENT_COLUMNS =
  "slug, title, section_group, eyebrow, body_md, updated_at";
const REQUIREMENT_CATEGORY_COLUMNS =
  "id, semester_id, track, slug, name, description, unit, target_value, sort_order";
const LEADERSHIP_COLUMNS =
  "id, full_name, role_title, role_group, role_description, email, photo_url, semester_id, sort_order, is_active";
const SPONSOR_COLUMNS =
  "id, name, tier, logo_url, website_url, description, is_active, sort_order";
const IMPACT_METRIC_COLUMNS =
  "id, label, value, detail, sort_order, is_active";
const CHAPTER_AWARD_COLUMNS =
  "id, title, award_year, category, description, sort_order, is_active";

const getSiteContentMapCached = cache(
  async (slugsKey: string): Promise<Record<string, SiteContentEntry>> => {
    const slugs = slugsKey ? slugsKey.split(",") : undefined;
    const result: Record<string, SiteContentEntry> = {};
    const targetSlugs = slugs ?? Object.keys(DEFAULT_SITE_CONTENT);
    for (const slug of targetSlugs) {
      if (DEFAULT_SITE_CONTENT[slug]) {
        result[slug] = DEFAULT_SITE_CONTENT[slug];
      }
    }

    try {
      const supabase = createPublicSupabaseClient();
      if (!supabase) return result;

      let query = supabase.from("site_content").select(SITE_CONTENT_COLUMNS);
      if (slugs && slugs.length > 0) {
        query = query.in("slug", slugs);
      }

      const { data, error } = await query;
      if (error || !data) return result;

      for (const row of data as SiteContentEntry[]) {
        result[row.slug] = row;
      }
      return result;
    } catch {
      return result;
    }
  }
);

export async function getSiteContentMap(
  slugs?: string[]
): Promise<Record<string, SiteContentEntry>> {
  const key =
    slugs && slugs.length > 0 ? [...new Set(slugs)].sort().join(",") : "";
  return getSiteContentMapCached(key);
}

export async function getAllSiteContent(): Promise<SiteContentEntry[]> {
  const map = await getSiteContentMap();
  const order = Object.keys(DEFAULT_SITE_CONTENT);
  return Object.values(map).sort((a, b) => {
    const ia = order.indexOf(a.slug);
    const ib = order.indexOf(b.slug);
    if (ia === -1 && ib === -1) return a.slug.localeCompare(b.slug);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
}

export const getActiveSemester = cache(async (): Promise<SemesterEntry> => {
  try {
    const supabase = createPublicSupabaseClient();
    if (!supabase) return DEFAULT_ACTIVE_SEMESTER;

    const { data, error } = await supabase
      .from("semesters")
      .select("id, slug, name, starts_on, ends_on, is_active")
      .eq("is_active", true)
      .maybeSingle<SemesterEntry>();

    if (error || !data) return DEFAULT_ACTIVE_SEMESTER;
    return data;
  } catch {
    return DEFAULT_ACTIVE_SEMESTER;
  }
});

export const getRequirementCategories = cache(
  async (
    track?: RequirementTrack
  ): Promise<{ semester: SemesterEntry; categories: RequirementCategory[] }> => {
    const semester = await getActiveSemester();
    const fallback = DEFAULT_REQUIREMENT_CATEGORIES.filter((c) =>
      track ? c.track === track : true
    );

    try {
      const supabase = createPublicSupabaseClient();
      if (!supabase || semester.id.startsWith("default-")) {
        return { semester, categories: fallback };
      }

      let query = supabase
        .from("requirement_categories")
        .select(REQUIREMENT_CATEGORY_COLUMNS)
        .eq("semester_id", semester.id)
        .order("sort_order", { ascending: true });

      if (track) {
        query = query.eq("track", track);
      }

      const { data, error } = await query;
      if (error || !data || data.length === 0) {
        return { semester, categories: fallback };
      }

      return {
        semester,
        categories: (data as RequirementCategory[]).map((row) => ({
          ...row,
          target_value: Number(row.target_value),
        })),
      };
    } catch {
      return { semester, categories: fallback };
    }
  }
);

export const getLeadershipEntries = cache(
  async (includeInactive = false): Promise<LeadershipEntry[]> => {
    try {
      const supabase = includeInactive
        ? await createServerSupabaseClient()
        : createPublicSupabaseClient();
      if (!supabase) return DEFAULT_LEADERSHIP_ENTRIES;

      let query = supabase
        .from("leadership_entries")
        .select(LEADERSHIP_COLUMNS)
        .order("role_group", { ascending: true })
        .order("sort_order", { ascending: true });

      if (!includeInactive) {
        query = query.eq("is_active", true);
      }

      const { data, error } = await query;
      if (error || !data || data.length === 0) {
        return includeInactive ? [] : DEFAULT_LEADERSHIP_ENTRIES;
      }

      const entries = data as LeadershipEntry[];

      try {
        const profileClient = createServiceRoleClient();
        if (profileClient) {
          const officerEmails = Array.from(
            new Set(
              entries
                .map((e) => e.email?.trim().toLowerCase())
                .filter(
                  (email): email is string =>
                    Boolean(email) && email !== "hkn-officers@umich.edu"
                )
            )
          );
          const officerNames = Array.from(
            new Set(
              entries
                .map((e) => e.full_name?.trim())
                .filter((name): name is string => Boolean(name))
            )
          );

          if (officerEmails.length > 0 || officerNames.length > 0) {
            const orParts: string[] = [];
            if (officerEmails.length > 0) {
              const quotedEmails = officerEmails
                .map((e) => JSON.stringify(e))
                .join(",");
              orParts.push(`email.in.(${quotedEmails})`);
            }
            if (officerNames.length > 0) {
              const quotedNames = officerNames
                .map((n) => JSON.stringify(n))
                .join(",");
              orParts.push(`full_name.in.(${quotedNames})`);
            }

            const { data: profiles } = await profileClient
              .from("profiles")
              .select("full_name, email, avatar_url, major, grad_term")
              .or(orParts.join(","));

            if (profiles && profiles.length > 0) {
              return attachProfileAvatars(
                entries,
                profiles as ProfileAvatarLookupRow[]
              );
            }
          }
        }
      } catch {
        // Fall back to leadership entries without profile avatars if lookup fails
      }

      return entries;
    } catch {
      return includeInactive ? [] : DEFAULT_LEADERSHIP_ENTRIES;
    }
  }
);

export const getSponsors = cache(
  async (includeInactive = false): Promise<SponsorEntry[]> => {
    try {
      const supabase = includeInactive
        ? await createServerSupabaseClient()
        : createPublicSupabaseClient();
      if (!supabase) return [];

      let query = supabase
        .from("sponsors")
        .select(SPONSOR_COLUMNS)
        .order("sort_order", { ascending: true });

      if (!includeInactive) {
        query = query.eq("is_active", true);
      }

      const { data, error } = await query;
      if (error || !data) {
        return [];
      }

      return data as SponsorEntry[];
    } catch {
      return [];
    }
  }
);

export const getImpactMetrics = cache(
  async (includeInactive = false): Promise<ImpactMetric[]> => {
    try {
      const supabase = includeInactive
        ? await createServerSupabaseClient()
        : createPublicSupabaseClient();
      if (!supabase) return DEFAULT_IMPACT_METRICS;

      let query = supabase
        .from("impact_metrics")
        .select(IMPACT_METRIC_COLUMNS)
        .order("sort_order", { ascending: true });
      if (!includeInactive) {
        query = query.eq("is_active", true);
      }

      const { data, error } = await query;
      if (error || !data || data.length === 0) return DEFAULT_IMPACT_METRICS;
      return data as ImpactMetric[];
    } catch {
      return DEFAULT_IMPACT_METRICS;
    }
  }
);

export const getChapterAwards = cache(
  async (includeInactive = false): Promise<ChapterAward[]> => {
    try {
      const supabase = includeInactive
        ? await createServerSupabaseClient()
        : createPublicSupabaseClient();
      if (!supabase) return DEFAULT_CHAPTER_AWARDS;

      let query = supabase
        .from("chapter_awards")
        .select(CHAPTER_AWARD_COLUMNS)
        .order("sort_order", { ascending: true });
      if (!includeInactive) {
        query = query.eq("is_active", true);
      }

      const { data, error } = await query;
      if (error || !data || data.length === 0) return DEFAULT_CHAPTER_AWARDS;
      return data as ChapterAward[];
    } catch {
      return DEFAULT_CHAPTER_AWARDS;
    }
  }
);
