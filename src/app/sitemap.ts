import type { MetadataRoute } from "next";
import { getSiteUrl, PUBLIC_SITEMAP_ROUTES } from "@/lib/seo/site-url";
import { createPublicSupabaseClient } from "@/lib/supabase/server";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const lastModified = new Date();

  const staticEntries: MetadataRoute.Sitemap = PUBLIC_SITEMAP_ROUTES.map(
    (route) => ({
      url: `${siteUrl}${route.path === "/" ? "" : route.path}`,
      lastModified,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })
  );

  try {
    const supabase = createPublicSupabaseClient();
    if (supabase) {
      const { data: publicEvents } = await supabase
        .from("events")
        .select("id, updated_at")
        .eq("visibility", "public")
        .eq("is_published", true)
        .order("updated_at", { ascending: false })
        .limit(100);

      const eventEntries: MetadataRoute.Sitemap = (publicEvents ?? []).map(
        (evt) => ({
          url: `${siteUrl}/events/${evt.id}`,
          lastModified: evt.updated_at ? new Date(evt.updated_at) : lastModified,
          changeFrequency: "weekly",
          priority: 0.7,
        })
      );

      return [...staticEntries, ...eventEntries];
    }
  } catch {
    // Fall back to static routes if Supabase is unreachable during build
  }

  return staticEntries;
}
