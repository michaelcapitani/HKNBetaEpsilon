import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { McpRequestContext } from "./context";

function jsonResource(uri: string, data: unknown) {
  return {
    contents: [
      {
        uri,
        mimeType: "application/json",
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

export function registerMcpResources(
  server: McpServer,
  ctx: McpRequestContext
): void {
  server.registerResource(
    "my-profile",
    "hkn://me/profile",
    {
      title: "My IEEE-HKN Profile",
      description: "Authenticated member's profile, role flags, and preferences.",
      mimeType: "application/json",
    },
    async (uri) => jsonResource(uri.href, ctx.profile)
  );

  server.registerResource(
    "my-progress",
    "hkn://me/progress",
    {
      title: "My Semester Progress",
      description:
        "Active semester requirement categories, manual checks, and ad-hoc credits for the authenticated member.",
      mimeType: "application/json",
    },
    async (uri) => {
      const { data: semRows } = await ctx.supabase
        .from("semesters")
        .select("id, slug, name, starts_on, ends_on, is_active")
        .order("is_active", { ascending: false })
        .order("starts_on", { ascending: false })
        .limit(1);

      const activeSemester = semRows?.[0] ?? null;
      if (!activeSemester) {
        return jsonResource(uri.href, { semester: null, categories: [] });
      }

      const track =
        ctx.profile.membership_status === "electee"
          ? ctx.profile.electee_level === "grad"
            ? "electee_grad"
            : "electee_undergrad"
          : "active_member";

      const [{ data: categories }, { data: checks }, { data: credits }] =
        await Promise.all([
          ctx.supabase
            .from("requirement_categories")
            .select(
              "id, slug, name, description, unit, target_value, sort_order, requires_pdf_upload"
            )
            .eq("semester_id", activeSemester.id)
            .eq("track", track)
            .order("sort_order", { ascending: true }),
          ctx.supabase
            .from("requirement_manual_checks")
            .select("requirement_category_id, completed, notes, completed_at")
            .eq("semester_id", activeSemester.id)
            .eq("profile_id", ctx.profile.id),
          ctx.supabase
            .from("requirement_adhoc_credits")
            .select("requirement_category_id, credits, reason, created_at")
            .eq("semester_id", activeSemester.id)
            .eq("profile_id", ctx.profile.id),
        ]);

      return jsonResource(uri.href, {
        semester: activeSemester,
        track,
        categories: categories ?? [],
        manual_checks: checks ?? [],
        adhoc_credits: credits ?? [],
      });
    }
  );

  server.registerResource(
    "upcoming-events",
    "hkn://events/upcoming",
    {
      title: "Upcoming Chapter Events",
      description: "Upcoming published IEEE-HKN Beta Epsilon events and shifts.",
      mimeType: "application/json",
    },
    async (uri) => {
      const nowIso = new Date().toISOString();
      const { data: shifts } = await ctx.supabase
        .from("event_shifts")
        .select(
          "id, event_id, label, start_time, end_time, capacity, event:events!inner(id, title, event_type, location, description, is_published, visibility)"
        )
        .gte("end_time", nowIso)
        .eq("event.is_published", true)
        .order("start_time", { ascending: true })
        .limit(30);

      return jsonResource(uri.href, { shifts: shifts ?? [] });
    }
  );

  server.registerResource(
    "chapter-semesters",
    "hkn://chapter/semesters",
    {
      title: "Chapter Semesters",
      description: "List of IEEE-HKN Beta Epsilon academic semesters.",
      mimeType: "application/json",
    },
    async (uri) => {
      const { data } = await ctx.supabase
        .from("semesters")
        .select("id, slug, name, starts_on, ends_on, is_active")
        .order("is_active", { ascending: false })
        .order("starts_on", { ascending: false });

      return jsonResource(uri.href, { semesters: data ?? [] });
    }
  );

  server.registerResource(
    "db-cafe-menu",
    "hkn://db-cafe/menu",
    {
      title: "dB Cafe Menu & Hours",
      description: "Active dB Cafe hours and menu items with HKN member pricing.",
      mimeType: "application/json",
    },
    async (uri) => {
      const [{ data: hours }, { data: items }] = await Promise.all([
        ctx.supabase
          .from("db_cafe_hours")
          .select("id, day_label, hours_text, notes, sort_order")
          .eq("is_active", true)
          .order("sort_order", { ascending: true }),
        ctx.supabase
          .from("db_cafe_menu_items")
          .select(
            "id, name, category, price_cents, hkn_price_cents, description, in_stock, sort_order"
          )
          .eq("is_active", true)
          .order("sort_order", { ascending: true })
          .order("name", { ascending: true }),
      ]);

      return jsonResource(uri.href, {
        hours: hours ?? [],
        items: items ?? [],
      });
    }
  );
}
