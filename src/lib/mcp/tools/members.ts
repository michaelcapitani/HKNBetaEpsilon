import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  canManageMembers,
  canViewRoster,
  sanitizeExternalUrl,
} from "@/lib/auth/policy";
import { getMailerConfig, sendEmail } from "@/lib/email/mailer";
import {
  buildAnnouncementEmail,
  chunkRecipients,
} from "@/lib/email/templates";
import { type McpRequestContext, withMcpTool } from "../context";

const AUDIENCE_VALUES = [
  "all_hkn",
  "electees",
  "actives",
  "officers",
  "alumni_optin",
  "electees_incomplete",
  "event_registrants",
] as const;

type AudienceKey = (typeof AUDIENCE_VALUES)[number];

const AUDIENCE_LABELS: Record<AudienceKey, string> = {
  all_hkn: "All HKN Members",
  electees: "All Electees",
  actives: "All Active Members",
  officers: "Officers & Advisors",
  alumni_optin: "Opted-In Alumni",
  electees_incomplete: "Electees Missing Requirements",
  event_registrants: "Event Registrants",
};

interface DirectoryProfileRow {
  id: string;
  full_name: string;
  email: string;
  uniqname: string | null;
  membership_status: string;
  academic_stage: string | null;
  major: string | null;
  grad_term: string | null;
  bio: string | null;
  interests: string[] | null;
  contact_visibility: string | null;
  contact_topics: string[] | null;
  contact_methods: string[] | null;
  open_to_contact: boolean;
  eecs_courses_taken: string[] | null;
  tutoring_courses: string[] | null;
  is_officer: boolean;
  officer_title: string | null;
  is_advisor: boolean;
  linkedin_url: string | null;
  github_url: string | null;
  website_url: string | null;
}

export interface SearchDirectoryInput {
  search?: string;
  course?: string;
  major?: string;
  limit?: number;
}

export async function searchDirectoryWithContext(
  ctx: McpRequestContext,
  input: SearchDirectoryInput
) {
  const limit = Math.min(Math.max(input.limit ?? 25, 1), 100);
  const canSeeOfficersOnly = Boolean(
    ctx.profile.is_officer || ctx.profile.is_advisor || ctx.profile.is_admin
  );
  const allowedVisibilities = canSeeOfficersOnly
    ? ["all_umich", "hkn_members", "officers_only"]
    : ["all_umich", "hkn_members"];

  let query = ctx.supabase
    .from("profiles")
    .select(
      "id, full_name, email, uniqname, membership_status, academic_stage, major, grad_term, bio, interests, contact_visibility, contact_topics, contact_methods, open_to_contact, eecs_courses_taken, tutoring_courses, is_officer, officer_title, is_advisor, linkedin_url, github_url, website_url"
    )
    .eq("open_to_contact", true)
    .in("contact_visibility", allowedVisibilities)
    .order("full_name", { ascending: true })
    .limit(limit * 3);

  if (input.major?.trim()) {
    query = query.ilike("major", `%${input.major.trim()}%`);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to search directory: ${error.message}`);
  }

  const rows = (data ?? []) as DirectoryProfileRow[];
  const searchTerm = input.search?.trim().toLowerCase() ?? "";
  const courseTerm = input.course?.trim().toUpperCase().replace(/\s+/g, " ") ?? "";
  const courseCompact = courseTerm.replace(/\s+/g, "");

  const filtered = rows
    // Defense-in-depth: never expose profiles with open_to_contact !== true or disallowed visibility
    .filter(
      (row) =>
        row.open_to_contact === true &&
        typeof row.contact_visibility === "string" &&
        allowedVisibilities.includes(row.contact_visibility)
    )
    .filter((row) => {
      if (searchTerm) {
        const haystack = [
          row.full_name,
          row.uniqname ?? "",
          row.major ?? "",
          row.bio ?? "",
          row.officer_title ?? "",
          ...(row.interests ?? []),
          ...(row.contact_topics ?? []),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(searchTerm)) return false;
      }
      if (courseTerm) {
        const courses = [
          ...(row.eecs_courses_taken ?? []),
          ...(row.tutoring_courses ?? []),
        ].map((c) => c.trim().toUpperCase());
        const matched = courses.some((c) => {
          const normalized = c.replace(/\s+/g, " ");
          return (
            normalized.includes(courseTerm) ||
            normalized.replace(/\s+/g, "").includes(courseCompact)
          );
        });
        if (!matched) return false;
      }
      return true;
    })
    .slice(0, limit);

  const members = filtered.map((row) => ({
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    uniqname: row.uniqname,
    membership_status: row.membership_status,
    academic_stage: row.academic_stage,
    major: row.major,
    grad_term: row.grad_term,
    bio: row.bio,
    interests: row.interests ?? [],
    contact_visibility: row.contact_visibility,
    contact_topics: row.contact_topics ?? [],
    contact_methods: row.contact_methods ?? [],
    eecs_courses_taken: row.eecs_courses_taken ?? [],
    tutoring_courses: row.tutoring_courses ?? [],
    is_officer: row.is_officer,
    officer_title: row.officer_title,
    is_advisor: row.is_advisor,
    linkedin_url: sanitizeExternalUrl(row.linkedin_url),
    github_url: sanitizeExternalUrl(row.github_url),
    website_url: sanitizeExternalUrl(row.website_url),
  }));

  return {
    data: { count: members.length, members },
    summary: `Found ${members.length} directory profile(s)`,
  };
}

export function registerMemberTools(
  server: McpServer,
  ctx: McpRequestContext
): void {
  server.registerTool(
    "search_directory",
    {
      description:
        "Search the IEEE-HKN Beta Epsilon opt-in member directory. Only returns profiles with open_to_contact = true and compatible contact_visibility.",
      inputSchema: {
        search: z
          .string()
          .max(120)
          .optional()
          .describe("Free-text match on name, uniqname, major, bio, or interests."),
        course: z
          .string()
          .max(40)
          .optional()
          .describe("Filter by EECS or tutoring course code (e.g. EECS 281)."),
        major: z
          .string()
          .max(80)
          .optional()
          .describe("Filter by major (case-insensitive substring match)."),
        limit: z
          .number()
          .int()
          .min(1)
          .max(100)
          .optional()
          .describe("Maximum results to return (default 25, max 100)."),
      },
    },
    withMcpTool(
      ctx,
      { name: "search_directory", isWrite: false },
      async (input: SearchDirectoryInput) => searchDirectoryWithContext(ctx, input)
    )
  );

  server.registerTool(
    "list_leadership",
    {
      description:
        "List current IEEE-HKN Beta Epsilon officers and advisors with title, description, major, and email (only when opted in to contact).",
      inputSchema: {},
    },
    withMcpTool(
      ctx,
      { name: "list_leadership", isWrite: false },
      async () => {
        const { data, error } = await ctx.supabase
          .from("profiles")
          .select(
            "id, full_name, email, officer_title, officer_description, major, is_officer, is_advisor, open_to_contact"
          )
          .or("is_officer.eq.true,is_advisor.eq.true")
          .order("is_advisor", { ascending: true })
          .order("officer_title", { ascending: true })
          .order("full_name", { ascending: true });

        if (error) {
          throw new Error(`Failed to load leadership: ${error.message}`);
        }

        const leaders = (data ?? []).map((row) => ({
          id: row.id,
          full_name: row.full_name,
          is_officer: Boolean(row.is_officer),
          is_advisor: Boolean(row.is_advisor),
          officer_title: row.officer_title ?? null,
          officer_description: row.officer_description ?? null,
          major: row.major ?? null,
          email: row.open_to_contact ? row.email : null,
        }));

        return {
          data: { count: leaders.length, leaders },
          summary: `Listed ${leaders.length} officer(s) and advisor(s)`,
        };
      }
    )
  );

  if (canViewRoster(ctx.profile)) {
    server.registerTool(
      "get_member_roster",
      {
        description:
          "Officer/Advisor/Admin tool to list and filter the full chapter member roster.",
        inputSchema: {
          membership_status: z
            .enum([
              "umich_user",
              "electee",
              "active_member",
              "inactive_member",
              "alumni",
            ])
            .optional()
            .describe("Filter by membership status."),
          electee_level: z
            .enum(["undergrad", "grad"])
            .optional()
            .describe("Filter by electee level."),
          is_officer: z
            .boolean()
            .optional()
            .describe("Filter to officers only (true) or non-officers (false)."),
          search: z
            .string()
            .max(120)
            .optional()
            .describe("Case-insensitive filter on name, email, or uniqname."),
          limit: z
            .number()
            .int()
            .min(1)
            .max(200)
            .optional()
            .describe("Maximum rows to return (default 50, max 200)."),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "get_member_roster",
          isWrite: false,
          checkPermission: canViewRoster,
          permissionMessage:
            "Officer, Advisor, Member Manager, or Admin permission required to view the member roster.",
        },
        async (input: {
          membership_status?: string;
          electee_level?: string;
          is_officer?: boolean;
          search?: string;
          limit?: number;
        }) => {
          const limit = Math.min(Math.max(input.limit ?? 50, 1), 200);
          let query = ctx.supabase
            .from("profiles")
            .select(
              "id, full_name, email, uniqname, membership_status, electee_level, academic_stage, major, grad_term, initiation_term, is_officer, officer_title, is_advisor, is_admin, profile_completed, open_to_contact"
            )
            .order("full_name", { ascending: true })
            .limit(limit);

          if (input.membership_status) {
            query = query.eq("membership_status", input.membership_status);
          }
          if (input.electee_level) {
            query = query.eq("electee_level", input.electee_level);
          }
          if (typeof input.is_officer === "boolean") {
            query = query.eq("is_officer", input.is_officer);
          }
          if (input.search?.trim()) {
            const safe = input.search.trim().replace(/[,()]/g, "");
            if (safe) {
              query = query.or(
                `full_name.ilike.%${safe}%,email.ilike.%${safe}%,uniqname.ilike.%${safe}%`
              );
            }
          }

          const { data, error } = await query;
          if (error) {
            throw new Error(`Failed to fetch roster: ${error.message}`);
          }

          const members = data ?? [];
          return {
            data: { count: members.length, members },
            summary: `Returned ${members.length} roster record(s)`,
          };
        }
      )
    );
  }

  if (canManageMembers(ctx.profile)) {
    server.registerTool(
      "list_electee_invitations",
      {
        description:
          "Member Manager / Admin tool to list electee onboarding invitations and funnel statuses.",
        inputSchema: {
          semester_id: z
            .string()
            .uuid()
            .optional()
            .describe("Optional semester UUID filter."),
          status: z
            .enum([
              "invited",
              "opened",
              "account_created",
              "requested",
              "approved",
            ])
            .optional()
            .describe("Optional invitation status filter."),
          limit: z
            .number()
            .int()
            .min(1)
            .max(200)
            .optional()
            .describe("Maximum rows to return (default 100, max 200)."),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "list_electee_invitations",
          isWrite: false,
          checkPermission: canManageMembers,
          permissionMessage:
            "Member Manager or Admin permission required to list electee invitations.",
        },
        async (input: {
          semester_id?: string;
          status?: string;
          limit?: number;
        }) => {
          const limit = Math.min(Math.max(input.limit ?? 100, 1), 200);
          let query = ctx.supabase
            .from("electee_invitations")
            .select(
              "id, semester_id, email, full_name, degree_track, status, invited_by, invited_at, opened_at, last_reminded_at, notes, created_at"
            )
            .order("created_at", { ascending: false })
            .limit(limit);

          if (input.semester_id) {
            query = query.eq("semester_id", input.semester_id);
          }
          if (input.status) {
            query = query.eq("status", input.status);
          }

          const { data, error } = await query;
          if (error) {
            throw new Error(
              `Failed to list electee invitations: ${error.message}`
            );
          }

          const invitations = data ?? [];
          return {
            data: { count: invitations.length, invitations },
            summary: `Listed ${invitations.length} electee invitation(s)`,
          };
        }
      )
    );
  }

  if (ctx.accessMode === "read_write" && canViewRoster(ctx.profile)) {
    server.registerTool(
      "send_chapter_announcement",
      {
        description:
          "Send a targeted IEEE-HKN branded HTML announcement email. Defaults to test_only = true (sends only to the calling officer's email) for safety.",
        inputSchema: {
          audience: z
            .enum(AUDIENCE_VALUES)
            .describe("Target chapter audience."),
          event_id: z
            .string()
            .uuid()
            .optional()
            .describe("Required when audience is event_registrants."),
          subject: z
            .string()
            .min(1)
            .max(200)
            .describe("Email subject line."),
          body: z
            .string()
            .min(1)
            .max(10_000)
            .describe("Announcement body text."),
          cta_label: z
            .string()
            .max(80)
            .optional()
            .describe("Optional call-to-action button label."),
          cta_url: z
            .string()
            .max(500)
            .optional()
            .describe("Optional https:// call-to-action URL."),
          test_only: z
            .boolean()
            .optional()
            .describe(
              "When true (default), sends a [TEST] preview only to the caller's email."
            ),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "send_chapter_announcement",
          isWrite: true,
          checkPermission: canViewRoster,
          permissionMessage:
            "Officer, Advisor, or Admin permissions are required to send announcements.",
        },
        async (input: {
          audience: AudienceKey;
          event_id?: string;
          subject: string;
          body: string;
          cta_label?: string;
          cta_url?: string;
          test_only?: boolean;
        }) => {
          const subject = input.subject.trim();
          const body = input.body.trim();
          const testOnly = input.test_only !== false;
          const ctaLabel = input.cta_label?.trim() || undefined;
          const ctaUrl = sanitizeExternalUrl(input.cta_url) ?? undefined;
          const audienceLabel =
            AUDIENCE_LABELS[input.audience] ?? "Chapter Members";

          const emailContent = buildAnnouncementEmail({
            subject: testOnly ? `[TEST] ${subject}` : subject,
            body,
            audienceLabel,
            ctaLabel,
            ctaUrl,
          });

          if (testOnly) {
            const res = await sendEmail({
              to: ctx.profile.email,
              replyTo: ctx.profile.email,
              ...emailContent,
            });
            if (!res.sent) {
              throw new Error(
                `Test send failed: ${res.reason ?? "Unknown error"}`
              );
            }
            return {
              data: {
                ok: true,
                test_only: true,
                recipient: ctx.profile.email,
                provider: res.provider ?? null,
              },
              summary: `Sent test announcement "${subject}" to ${ctx.profile.email}`,
            };
          }

          let recipientEmails: string[] = [];

          if (input.audience === "electees_incomplete") {
            const { data: semRows } = await ctx.supabase
              .from("semesters")
              .select("id, is_active, starts_on")
              .order("is_active", { ascending: false })
              .order("starts_on", { ascending: false })
              .limit(1);
            const activeId = semRows?.[0]?.id as string | undefined;
            if (activeId) {
              const [{ data: electees }, { data: cats }, { data: checks }] =
                await Promise.all([
                  ctx.supabase
                    .from("profiles")
                    .select("id, email, electee_level")
                    .eq("membership_status", "electee"),
                  ctx.supabase
                    .from("requirement_categories")
                    .select("id, track")
                    .eq("semester_id", activeId)
                    .in("track", ["electee_undergrad", "electee_grad"]),
                  ctx.supabase
                    .from("requirement_manual_checks")
                    .select("profile_id, requirement_category_id, completed")
                    .eq("semester_id", activeId)
                    .eq("completed", true),
                ]);

              const completedByProfile = new Map<string, Set<string>>();
              for (const row of checks ?? []) {
                const pid = String(row.profile_id);
                const set = completedByProfile.get(pid) ?? new Set<string>();
                set.add(String(row.requirement_category_id));
                completedByProfile.set(pid, set);
              }

              const ugCats = (cats ?? [])
                .filter((c) => c.track === "electee_undergrad")
                .map((c) => String(c.id));
              const gradCats = (cats ?? [])
                .filter((c) => c.track === "electee_grad")
                .map((c) => String(c.id));

              recipientEmails = (electees ?? [])
                .filter((e) => {
                  const needed =
                    e.electee_level === "grad" ? gradCats : ugCats;
                  if (needed.length === 0) return false;
                  const done = completedByProfile.get(String(e.id));
                  return needed.some((cid) => !done?.has(cid));
                })
                .map((e) => String(e.email));
            }
          } else if (input.audience === "event_registrants") {
            if (!input.event_id) {
              throw new Error(
                "event_id is required when audience is event_registrants."
              );
            }
            const { data, error } = await ctx.supabase
              .from("event_registrations")
              .select(
                "profile:profiles!event_registrations_profile_id_fkey(email)"
              )
              .eq("event_id", input.event_id)
              .eq("rsvp_status", "registered");

            if (error) {
              throw new Error(
                `Failed to load event registrants: ${error.message}`
              );
            }

            recipientEmails = (
              (data ?? []) as unknown as Array<{
                profile: { email: string } | Array<{ email: string }>;
              }>
            )
              .map((r) =>
                Array.isArray(r.profile) ? r.profile[0]?.email : r.profile?.email
              )
              .filter((e): e is string => Boolean(e));
          } else {
            let query = ctx.supabase.from("profiles").select("email");
            if (input.audience === "all_hkn") {
              query = query.in("membership_status", [
                "electee",
                "active_member",
                "inactive_member",
              ]);
            } else if (input.audience === "electees") {
              query = query.eq("membership_status", "electee");
            } else if (input.audience === "actives") {
              query = query.eq("membership_status", "active_member");
            } else if (input.audience === "officers") {
              query = query.or("is_officer.eq.true,is_advisor.eq.true");
            } else if (input.audience === "alumni_optin") {
              query = query
                .eq("membership_status", "alumni")
                .eq("open_to_contact", true);
            }
            const { data, error } = await query;
            if (error) {
              throw new Error(`Failed to resolve recipients: ${error.message}`);
            }
            recipientEmails = (data ?? []).map((p) => String(p.email));
          }

          const mailerConfig = getMailerConfig();
          const batches = chunkRecipients(
            recipientEmails,
            mailerConfig.batchSize
          );
          if (batches.length === 0) {
            throw new Error(`No recipients found for "${audienceLabel}".`);
          }

          let totalSent = 0;
          const providersUsed = new Set<string>();
          for (const batch of batches) {
            const res = await sendEmail({
              to: ctx.profile.email,
              bcc: batch,
              replyTo: "hkn-officers@umich.edu",
              ...emailContent,
            });
            if (!res.sent) {
              throw new Error(
                `Broadcast stopped after ${totalSent} recipient(s): ${res.reason ?? "Mailer error"}`
              );
            }
            totalSent += batch.length;
            if (res.provider) providersUsed.add(res.provider);
          }

          return {
            data: {
              ok: true,
              test_only: false,
              audience: input.audience,
              recipients_sent: totalSent,
              batches: batches.length,
              providers: Array.from(providersUsed),
            },
            summary: `Sent "${subject}" to ${totalSent} recipient(s) (${audienceLabel})`,
          };
        }
      )
    );
  }
}
