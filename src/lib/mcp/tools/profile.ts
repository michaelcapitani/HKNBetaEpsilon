import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  canAccessAdminConsole,
  canCreateEvents,
  canEditSiteContent,
  canManageDbCafe,
  canManageElections,
  canManageMembers,
  canManageNationals,
  canManagePhotocomp,
  canManageProgress,
  canManageResumes,
  canViewRoster,
  sanitizeExternalUrl,
  type UserProfile,
} from "@/lib/auth/policy";
import { getPortalBaseUrl } from "@/lib/email/templates";
import {
  CONTACT_METHOD_OPTIONS,
  CONTACT_TOPIC_OPTIONS,
  CONTACT_VISIBILITY_OPTIONS,
  type ContactVisibility,
} from "@/lib/profile/options";
import { withMcpTool, type McpRequestContext } from "../context";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_CONTACT_VISIBILITIES = new Set<string>(
  CONTACT_VISIBILITY_OPTIONS.map((v) => v.value)
);
const VALID_CONTACT_TOPICS = new Set<string>(
  CONTACT_TOPIC_OPTIONS.map((t) => t.value)
);
const VALID_CONTACT_METHODS = new Set<string>(
  CONTACT_METHOD_OPTIONS.map((m) => m.value)
);

function isMissingNotificationsTable(error: {
  code?: string;
  message?: string;
}): boolean {
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("user_notifications")
  );
}

function sanitizeProfileForOutput(profile: UserProfile) {
  return {
    id: profile.id,
    email: profile.email,
    uniqname: profile.uniqname,
    full_name: profile.full_name,
    avatar_url: profile.avatar_url,
    membership_status: profile.membership_status,
    academic_stage: profile.academic_stage ?? null,
    electee_level: profile.electee_level ?? null,
    is_officer: profile.is_officer,
    officer_title: profile.officer_title,
    officer_description: profile.officer_description ?? null,
    is_advisor: profile.is_advisor,
    is_admin: profile.is_admin,
    profile_completed: profile.profile_completed,
    major: profile.major ?? null,
    grad_term: profile.grad_term ?? null,
    initiation_term: profile.initiation_term ?? null,
    bio: profile.bio ?? null,
    interests: profile.interests ?? [],
    eecs_courses_taken: profile.eecs_courses_taken ?? [],
    eecs_special_topics: profile.eecs_special_topics ?? [],
    non_eecs_courses: profile.non_eecs_courses ?? [],
    tutoring_courses: profile.tutoring_courses ?? [],
    ieee_member_number: profile.ieee_member_number ?? null,
    gcal_auto_sync: Boolean(profile.gcal_auto_sync),
    linkedin_url: profile.linkedin_url ?? null,
    github_url: profile.github_url ?? null,
    website_url: profile.website_url ?? null,
    open_to_contact: profile.open_to_contact,
    contact_visibility: profile.contact_visibility ?? null,
    contact_topics: profile.contact_topics ?? [],
    contact_methods: profile.contact_methods ?? [],
  };
}

function buildCapabilitiesSummary(ctx: McpRequestContext) {
  const p = ctx.profile;
  return {
    token_name: ctx.tokenName,
    access_mode: ctx.accessMode,
    can_access_admin_console: canAccessAdminConsole(p),
    can_create_events: canCreateEvents(p),
    can_approve_any_attendance: Boolean(p.is_admin || p.can_approve_any_attendance),
    can_manage_progress: canManageProgress(p),
    can_view_roster: canViewRoster(p),
    can_manage_members: canManageMembers(p),
    can_edit_content: canEditSiteContent(p),
    can_manage_elections: canManageElections(p),
    can_manage_resumes: canManageResumes(p),
    can_manage_db_cafe: canManageDbCafe(p),
    can_manage_nationals: canManageNationals(p),
    can_manage_photocomp: canManagePhotocomp(p),
  };
}

export function registerProfileTools(
  server: McpServer,
  ctx: McpRequestContext
): void {
  const isReadWrite = ctx.accessMode === "read_write";

  server.registerTool(
    "get_my_profile",
    {
      description:
        "Get the authenticated member's IEEE-HKN profile details, active officer capabilities, and MCP token access mode.",
      inputSchema: {},
    },
    withMcpTool(ctx, { name: "get_my_profile", isWrite: false }, async () => ({
      data: {
        profile: sanitizeProfileForOutput(ctx.profile),
        capabilities: buildCapabilitiesSummary(ctx),
      },
      summary: `Loaded profile for ${ctx.profile.uniqname || ctx.profile.email}`,
    }))
  );

  if (isReadWrite) {
    server.registerTool(
      "update_my_profile",
      {
        description:
          "Update safe personal profile fields for the authenticated member (bio, major, graduation term, interests, courses, links, and contact preferences). Cannot change roles, admin flags, or membership status.",
        inputSchema: {
          bio: z.string().max(2000).nullable().optional(),
          major: z.string().max(120).nullable().optional(),
          grad_term: z.string().max(60).nullable().optional(),
          interests: z.array(z.string().max(80)).max(12).optional(),
          eecs_courses_taken: z.array(z.string().max(32)).max(60).optional(),
          non_eecs_courses: z.array(z.string().max(60)).max(40).optional(),
          tutoring_courses: z.array(z.string().max(32)).max(40).optional(),
          linkedin_url: z.string().max(500).nullable().optional(),
          github_url: z.string().max(500).nullable().optional(),
          website_url: z.string().max(500).nullable().optional(),
          open_to_contact: z.boolean().optional(),
          contact_visibility: z
            .enum(["private", "officers_only", "hkn_members", "all_umich"])
            .optional(),
          contact_topics: z.array(z.string().max(60)).max(10).optional(),
          contact_methods: z.array(z.string().max(40)).max(10).optional(),
        },
      },
      withMcpTool(
        ctx,
        { name: "update_my_profile", isWrite: true },
        async (input) => {
          const updatePayload: Record<string, unknown> = {};

          if (input.bio !== undefined) {
            updatePayload.bio = input.bio === null ? null : input.bio.trim() || null;
          }
          if (input.major !== undefined) {
            updatePayload.major =
              input.major === null ? null : input.major.trim() || null;
          }
          if (input.grad_term !== undefined) {
            updatePayload.grad_term =
              input.grad_term === null ? null : input.grad_term.trim() || null;
          }
          if (input.interests !== undefined) {
            updatePayload.interests = Array.from(
              new Set(
                input.interests
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .slice(0, 12)
              )
            );
          }
          if (input.eecs_courses_taken !== undefined) {
            updatePayload.eecs_courses_taken = Array.from(
              new Set(
                input.eecs_courses_taken
                  .map((c) => c.trim().toUpperCase())
                  .filter(Boolean)
              )
            );
          }
          if (input.non_eecs_courses !== undefined) {
            updatePayload.non_eecs_courses = Array.from(
              new Set(
                input.non_eecs_courses.map((c) => c.trim()).filter(Boolean)
              )
            );
          }
          if (input.tutoring_courses !== undefined) {
            updatePayload.tutoring_courses = Array.from(
              new Set(
                input.tutoring_courses
                  .map((c) => c.trim().toUpperCase())
                  .filter(Boolean)
              )
            );
          }
          if (input.linkedin_url !== undefined) {
            updatePayload.linkedin_url = sanitizeExternalUrl(input.linkedin_url);
          }
          if (input.github_url !== undefined) {
            updatePayload.github_url = sanitizeExternalUrl(input.github_url);
          }
          if (input.website_url !== undefined) {
            updatePayload.website_url = sanitizeExternalUrl(input.website_url);
          }

          if (input.contact_visibility !== undefined) {
            if (!VALID_CONTACT_VISIBILITIES.has(input.contact_visibility)) {
              throw new Error("Invalid contact_visibility value.");
            }
            const vis = input.contact_visibility as ContactVisibility;
            updatePayload.contact_visibility = vis;
            updatePayload.open_to_contact = vis !== "private";
            if (vis === "private") {
              updatePayload.contact_methods = [];
            }
          } else if (input.open_to_contact !== undefined) {
            updatePayload.open_to_contact = input.open_to_contact;
            if (!input.open_to_contact) {
              updatePayload.contact_visibility = "private";
            } else if (
              !ctx.profile.contact_visibility ||
              ctx.profile.contact_visibility === "private"
            ) {
              updatePayload.contact_visibility = "hkn_members";
            }
          }

          if (input.contact_topics !== undefined) {
            updatePayload.contact_topics = Array.from(
              new Set(
                input.contact_topics
                  .map((t) => t.trim())
                  .filter((t) => VALID_CONTACT_TOPICS.has(t))
              )
            );
          }

          if (
            input.contact_methods !== undefined &&
            updatePayload.contact_visibility !== "private"
          ) {
            updatePayload.contact_methods = Array.from(
              new Set(
                input.contact_methods
                  .map((m) => m.trim())
                  .filter((m) => VALID_CONTACT_METHODS.has(m))
              )
            );
          }

          const updatedFields = Object.keys(updatePayload);
          if (updatedFields.length === 0) {
            throw new Error("Provide at least one profile field to update.");
          }

          const { data: updated, error } = await ctx.supabase
            .from("profiles")
            .update(updatePayload)
            .eq("id", ctx.profile.id)
            .select(
              "id, email, uniqname, full_name, avatar_url, membership_status, academic_stage, electee_level, is_officer, officer_title, officer_description, is_advisor, is_admin, profile_completed, major, grad_term, initiation_term, bio, interests, eecs_courses_taken, eecs_special_topics, non_eecs_courses, tutoring_courses, ieee_member_number, gcal_auto_sync, linkedin_url, github_url, website_url, open_to_contact, contact_visibility, contact_topics, contact_methods"
            )
            .single<UserProfile>();

          if (error || !updated) {
            throw new Error(
              `Could not update profile: ${error?.message ?? "Unknown error"}`
            );
          }

          return {
            data: {
              updated_fields: updatedFields,
              profile: sanitizeProfileForOutput(updated),
            },
            summary: `Updated profile fields: ${updatedFields.join(", ")}`,
          };
        }
      )
    );
  }

  server.registerTool(
    "list_my_notifications",
    {
      description:
        "List in-app notifications for the authenticated member, newest first.",
      inputSchema: {
        unread_only: z.boolean().optional(),
        limit: z.number().int().min(1).max(50).optional(),
      },
    },
    withMcpTool(
      ctx,
      { name: "list_my_notifications", isWrite: false },
      async (input) => {
        const limit = input.limit ?? 20;

        let listQuery = ctx.supabase
          .from("user_notifications")
          .select("id, kind, title, body, href, read_at, created_at")
          .eq("user_id", ctx.profile.id)
          .order("created_at", { ascending: false })
          .limit(limit);

        if (input.unread_only) {
          listQuery = listQuery.is("read_at", null);
        }

        const [listResult, unreadResult] = await Promise.all([
          listQuery,
          ctx.supabase
            .from("user_notifications")
            .select("id", { count: "exact", head: true })
            .eq("user_id", ctx.profile.id)
            .is("read_at", null),
        ]);

        if (listResult.error) {
          if (isMissingNotificationsTable(listResult.error)) {
            return {
              data: { notifications: [], unread_count: 0 },
              summary: "Notifications table not initialized",
            };
          }
          throw new Error(
            `Failed to load notifications: ${listResult.error.message}`
          );
        }

        const notifications = listResult.data ?? [];
        const unreadCount = unreadResult.error
          ? notifications.filter((n) => !n.read_at).length
          : (unreadResult.count ?? 0);

        return {
          data: {
            notifications,
            unread_count: unreadCount,
          },
          summary: `Returned ${notifications.length} notification(s) (${unreadCount} unread)`,
        };
      }
    )
  );

  if (isReadWrite) {
    server.registerTool(
      "mark_notifications_read",
      {
        description:
          "Mark specific notification IDs or all unread notifications as read for the authenticated member.",
        inputSchema: {
          notification_ids: z.array(z.string().uuid()).max(100).optional(),
          mark_all: z.boolean().optional(),
        },
      },
      withMcpTool(
        ctx,
        { name: "mark_notifications_read", isWrite: true },
        async (input) => {
          const nowIso = new Date().toISOString();

          if (input.mark_all) {
            const { error } = await ctx.supabase
              .from("user_notifications")
              .update({ read_at: nowIso })
              .eq("user_id", ctx.profile.id)
              .is("read_at", null);

            if (error && !isMissingNotificationsTable(error)) {
              throw new Error(
                `Could not mark notifications as read: ${error.message}`
              );
            }

            return {
              data: { ok: true, marked_all: true, read_at: nowIso },
              summary: "Marked all unread notifications as read",
            };
          }

          const ids = Array.from(
            new Set((input.notification_ids ?? []).filter((id) => UUID_RE.test(id)))
          );
          if (ids.length === 0) {
            throw new Error(
              "Provide notification_ids (UUID array) or set mark_all: true."
            );
          }

          const { error } = await ctx.supabase
            .from("user_notifications")
            .update({ read_at: nowIso })
            .eq("user_id", ctx.profile.id)
            .in("id", ids)
            .is("read_at", null);

          if (error && !isMissingNotificationsTable(error)) {
            throw new Error(
              `Could not mark notifications as read: ${error.message}`
            );
          }

          return {
            data: { ok: true, notification_ids: ids, read_at: nowIso },
            summary: `Marked ${ids.length} notification(s) as read`,
          };
        }
      )
    );
  }

  server.registerTool(
    "get_my_calendar_feed",
    {
      description:
        "Get the authenticated member's tokenized subscribable iCal (.ics) feed URLs (all visible chapter events and RSVPs-only).",
      inputSchema: {},
    },
    withMcpTool(
      ctx,
      { name: "get_my_calendar_feed", isWrite: false },
      async () => {
        const { data, error } = await ctx.supabase
          .from("profile_calendar_tokens")
          .select("token")
          .eq("profile_id", ctx.profile.id)
          .maybeSingle<{ token: string }>();

        if (error) {
          throw new Error(
            `Could not retrieve calendar feed token: ${error.message}`
          );
        }

        const token = data?.token ?? null;
        if (!token) {
          return {
            data: {
              has_token: false,
              full_feed_url: null,
              rsvps_only_feed_url: null,
              message:
                "No calendar feed token found yet. Visit /events in the portal to generate one.",
            },
            summary: "No calendar feed token provisioned",
          };
        }

        const baseUrl = getPortalBaseUrl();
        const fullFeedUrl = `${baseUrl}/api/calendar/feed/${token}.ics`;
        const rsvpsOnlyFeedUrl = `${fullFeedUrl}?rsvps_only=1`;

        return {
          data: {
            has_token: true,
            full_feed_url: fullFeedUrl,
            rsvps_only_feed_url: rsvpsOnlyFeedUrl,
          },
          summary: "Returned personal iCal feed URLs",
        };
      }
    )
  );
}
