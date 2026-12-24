import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  canManageDbCafe,
  canManageElections,
  isHknMember,
  type UserProfile,
} from "@/lib/auth/policy";
import { sendEmail } from "@/lib/email/mailer";
import { notifyAdminsOfNewFeedback } from "@/lib/email/feedback-notification";
import { getPortalBaseUrl, renderHknEmailLayout } from "@/lib/email/templates";
import {
  computeCategoryBudgetRollup,
  computeFinanceSummary,
  type FinanceBudgetLike,
  type FinanceEventLike,
  type FinanceReimbursementLike,
  type FinanceTransactionLike,
} from "@/lib/finance/calculations";
import {
  formatCents,
  REIMBURSEMENT_STATUS_LABELS,
} from "@/lib/finance/types";
import { createUserNotification } from "@/lib/notifications/server";
import { type McpRequestContext, withMcpTool } from "../context";

function isOfficerOrAdmin(profile: UserProfile): boolean {
  return Boolean(profile.is_officer || profile.is_admin);
}

function canManageTutoringQueue(profile: UserProfile): boolean {
  return Boolean(
    profile.is_officer ||
      profile.is_admin ||
      profile.is_advisor ||
      profile.membership_status === "active_member" ||
      profile.membership_status === "electee"
  );
}

function isEligibleForPoll(profile: UserProfile, eligibility: string): boolean {
  switch (eligibility) {
    case "active_members":
      return profile.membership_status === "active_member";
    case "all_hkn":
      return (
        profile.membership_status === "electee" ||
        profile.membership_status === "active_member" ||
        profile.membership_status === "inactive_member" ||
        profile.membership_status === "alumni" ||
        profile.is_officer ||
        profile.is_advisor
      );
    case "officers_only":
      return Boolean(profile.is_officer || profile.is_admin);
    case "all_umich":
      return true;
    default:
      return false;
  }
}

function sanitizePageUrl(raw: string | undefined): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) return trimmed.slice(0, 500);
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    return null;
  }
  return null;
}

export function registerChapterTools(
  server: McpServer,
  ctx: McpRequestContext
): void {
  // ── Tutoring ────────────────────────────────────────────────────────────
  server.registerTool(
    "list_tutoring_sessions",
    {
      description:
        "List upcoming published tutoring events, shifts, and registered tutors.",
      inputSchema: {
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .optional()
          .describe("Maximum number of shifts to return (default 25)."),
      },
    },
    withMcpTool(
      ctx,
      { name: "list_tutoring_sessions", isWrite: false },
      async (input: { limit?: number }) => {
        const limit = Math.min(Math.max(input.limit ?? 25, 1), 50);
        const nowIso = new Date().toISOString();

        const { data: events, error: evtErr } = await ctx.supabase
          .from("events")
          .select("id, title, description, location, visibility")
          .eq("event_type", "tutoring")
          .eq("is_published", true);

        if (evtErr) {
          throw new Error(`Failed to load tutoring events: ${evtErr.message}`);
        }
        if (!events || events.length === 0) {
          return {
            data: { count: 0, sessions: [] },
            summary: "No upcoming tutoring sessions found",
          };
        }

        const eventMap = new Map(events.map((e) => [String(e.id), e]));
        const { data: shifts, error: shiftErr } = await ctx.supabase
          .from("event_shifts")
          .select("id, event_id, label, start_time, end_time, capacity")
          .in("event_id", Array.from(eventMap.keys()))
          .gte("end_time", nowIso)
          .order("start_time", { ascending: true })
          .limit(limit);

        if (shiftErr) {
          throw new Error(`Failed to load tutoring shifts: ${shiftErr.message}`);
        }
        if (!shifts || shifts.length === 0) {
          return {
            data: { count: 0, sessions: [] },
            summary: "No upcoming tutoring shifts found",
          };
        }

        const shiftIds = shifts.map((s) => String(s.id));
        const { data: regs } = await ctx.supabase
          .from("event_registrations")
          .select(
            "shift_id, profile:profiles!event_registrations_profile_id_fkey(id, full_name, major, eecs_courses_taken, tutoring_courses)"
          )
          .in("shift_id", shiftIds)
          .eq("rsvp_status", "registered");

        const tutorsByShift = new Map<
          string,
          Array<{
            id: string;
            full_name: string;
            major: string | null;
            courses: string[];
          }>
        >();
        for (const r of (regs ?? []) as unknown as Array<{
          shift_id: string;
          profile:
            | {
                id: string;
                full_name: string;
                major: string | null;
                eecs_courses_taken: string[] | null;
                tutoring_courses: string[] | null;
              }
            | Array<{
                id: string;
                full_name: string;
                major: string | null;
                eecs_courses_taken: string[] | null;
                tutoring_courses: string[] | null;
              }>;
        }>) {
          const p = Array.isArray(r.profile) ? r.profile[0] : r.profile;
          if (!p) continue;
          const courses = Array.from(
            new Set([
              ...(p.tutoring_courses ?? []),
              ...(p.eecs_courses_taken ?? []),
            ])
          ).slice(0, 30);
          const list = tutorsByShift.get(String(r.shift_id)) ?? [];
          list.push({
            id: p.id,
            full_name: p.full_name,
            major: p.major ?? null,
            courses,
          });
          tutorsByShift.set(String(r.shift_id), list);
        }

        const sessions = shifts.map((s) => {
          const evt = eventMap.get(String(s.event_id));
          return {
            shift_id: s.id,
            event_id: s.event_id,
            event_title: evt?.title ?? "Tutoring",
            shift_label: s.label || "Tutoring Shift",
            location: evt?.location ?? null,
            description: evt?.description ?? "",
            start_time: s.start_time,
            end_time: s.end_time,
            capacity: s.capacity ?? null,
            tutors: tutorsByShift.get(String(s.id)) ?? [],
          };
        });

        return {
          data: { count: sessions.length, sessions },
          summary: `Listed ${sessions.length} upcoming tutoring shift(s)`,
        };
      }
    )
  );

  server.registerTool(
    "list_tutoring_queue",
    {
      description:
        "List active and upcoming student check-in queue rows from tutoring_student_signups.",
      inputSchema: {
        shift_id: z
          .string()
          .uuid()
          .optional()
          .describe("Filter queue entries by tutoring shift UUID."),
        queue_status: z
          .enum(["scheduled", "waiting", "in_session", "completed", "cancelled"])
          .optional()
          .describe("Filter by queue status."),
        limit: z
          .number()
          .int()
          .min(1)
          .max(100)
          .optional()
          .describe("Maximum rows to return (default 50)."),
      },
    },
    withMcpTool(
      ctx,
      { name: "list_tutoring_queue", isWrite: false },
      async (input: {
        shift_id?: string;
        queue_status?: string;
        limit?: number;
      }) => {
        const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
        let query = ctx.supabase
          .from("tutoring_student_signups")
          .select(
            "id, shift_id, student_name, course_or_topic, preferred_advisor_name, notes, queue_status, checked_in_at, completed_at, created_at"
          )
          .order("created_at", { ascending: true })
          .limit(limit);

        if (input.shift_id) {
          query = query.eq("shift_id", input.shift_id);
        }
        if (input.queue_status) {
          query = query.eq("queue_status", input.queue_status);
        }

        const { data, error } = await query;
        if (error) {
          throw new Error(`Failed to load tutoring queue: ${error.message}`);
        }

        const entries = data ?? [];
        return {
          data: { count: entries.length, entries },
          summary: `Listed ${entries.length} tutoring queue entry/entries`,
        };
      }
    )
  );

  if (ctx.accessMode === "read_write" && canManageTutoringQueue(ctx.profile)) {
    server.registerTool(
      "update_tutoring_queue_status",
      {
        description:
          "Update a student's tutoring queue status (scheduled, waiting, in_session, completed, or cancelled).",
        inputSchema: {
          signup_id: z.string().uuid().describe("tutoring_student_signups UUID."),
          queue_status: z
            .enum([
              "scheduled",
              "waiting",
              "in_session",
              "completed",
              "cancelled",
            ])
            .describe("New queue status."),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "update_tutoring_queue_status",
          isWrite: true,
          checkPermission: canManageTutoringQueue,
          permissionMessage:
            "Only IEEE-HKN tutors, members, electees, advisors, and officers can manage the tutoring queue.",
        },
        async (input: {
          signup_id: string;
          queue_status:
            | "scheduled"
            | "waiting"
            | "in_session"
            | "completed"
            | "cancelled";
        }) => {
          const nowIso = new Date().toISOString();
          const payload: Record<string, unknown> = {
            queue_status: input.queue_status,
          };
          if (input.queue_status === "waiting") {
            payload.checked_in_at = nowIso;
          } else if (input.queue_status === "completed") {
            payload.completed_at = nowIso;
          }

          const { data, error } = await ctx.supabase
            .from("tutoring_student_signups")
            .update(payload)
            .eq("id", input.signup_id)
            .select(
              "id, shift_id, student_name, queue_status, checked_in_at, completed_at"
            )
            .maybeSingle();

          if (error) {
            throw new Error(`Could not update queue status: ${error.message}`);
          }
          if (!data) {
            throw new Error("Tutoring sign-up record not found.");
          }

          return {
            data,
            summary: `Updated tutoring queue entry ${input.signup_id} to ${input.queue_status}`,
          };
        }
      )
    );
  }

  // ── Non-secret Chapter Polls (NEVER exposes election_ballots) ───────────
  server.registerTool(
    "list_polls",
    {
      description:
        "List non-secret chapter polls, their options, eligibility, and whether the caller has voted. Never exposes secret-ballot officer elections or individual poll ballot choices.",
      inputSchema: {
        status: z
          .enum(["open", "closed", "draft"])
          .optional()
          .describe("Optional status filter (draft requires election manager)."),
      },
    },
    withMcpTool(
      ctx,
      { name: "list_polls", isWrite: false },
      async (input: { status?: "open" | "closed" | "draft" }) => {
        const isManager = canManageElections(ctx.profile);
        let query = ctx.supabase
          .from("polls")
          .select(
            "id, title, description, poll_type, status, eligibility, allow_abstain, results_visibility, show_results_while_open, opened_at, closed_at, created_at"
          )
          .order("created_at", { ascending: false })
          .limit(50);

        if (input.status) {
          if (input.status === "draft" && !isManager) {
            return {
              data: { count: 0, polls: [] },
              summary: "No draft polls visible",
            };
          }
          query = query.eq("status", input.status);
        } else if (!isManager) {
          query = query.neq("status", "draft");
        }

        const { data: pollRows, error } = await query;
        if (error) {
          throw new Error(`Failed to list polls: ${error.message}`);
        }

        const visiblePolls = (pollRows ?? []).filter(
          (p) =>
            isManager ||
            p.eligibility === "all_umich" ||
            isHknMember(ctx.profile)
        );
        const pollIds = visiblePolls.map((p) => String(p.id));

        if (pollIds.length === 0) {
          return {
            data: { count: 0, polls: [] },
            summary: "No visible chapter polls found",
          };
        }

        const [{ data: optionRows }, { data: receiptRows }] = await Promise.all([
          ctx.supabase
            .from("poll_options")
            .select("id, poll_id, label, description, sort_order")
            .in("poll_id", pollIds)
            .order("sort_order", { ascending: true }),
          ctx.supabase
            .from("poll_voter_receipts")
            .select("poll_id, voted_at")
            .eq("voter_profile_id", ctx.profile.id)
            .in("poll_id", pollIds),
        ]);

        const optionsByPoll = new Map<string, Array<Record<string, unknown>>>();
        for (const opt of optionRows ?? []) {
          const list = optionsByPoll.get(String(opt.poll_id)) ?? [];
          list.push(opt);
          optionsByPoll.set(String(opt.poll_id), list);
        }
        const votedMap = new Map(
          (receiptRows ?? []).map((r) => [String(r.poll_id), r.voted_at as string])
        );

        const polls = visiblePolls.map((p) => ({
          ...p,
          options: optionsByPoll.get(String(p.id)) ?? [],
          has_voted: votedMap.has(String(p.id)),
          voted_at: votedMap.get(String(p.id)) ?? null,
          is_eligible: isEligibleForPoll(ctx.profile, String(p.eligibility)),
        }));

        return {
          data: { count: polls.length, polls },
          summary: `Listed ${polls.length} chapter poll(s)`,
        };
      }
    )
  );

  if (ctx.accessMode === "read_write") {
    server.registerTool(
      "vote_in_poll",
      {
        description:
          "Cast an anonymous vote in an open non-secret chapter poll. Never used for secret-ballot officer elections.",
        inputSchema: {
          poll_id: z.string().uuid().describe("Target poll UUID."),
          option_id: z
            .string()
            .uuid()
            .optional()
            .describe("Selected poll_options UUID (omit if abstaining)."),
          abstain: z
            .boolean()
            .optional()
            .describe("Set true to abstain (when allowed by poll)."),
        },
      },
      withMcpTool(
        ctx,
        { name: "vote_in_poll", isWrite: true },
        async (input: {
          poll_id: string;
          option_id?: string;
          abstain?: boolean;
        }) => {
          const abstain = Boolean(input.abstain);
          const { data: poll, error: pollErr } = await ctx.supabase
            .from("polls")
            .select("id, title, status, eligibility, allow_abstain")
            .eq("id", input.poll_id)
            .maybeSingle();

          if (pollErr || !poll) {
            throw new Error("Poll not found.");
          }
          if (poll.status !== "open") {
            throw new Error("Voting is not currently open for this poll.");
          }
          if (!isEligibleForPoll(ctx.profile, String(poll.eligibility))) {
            throw new Error(
              "Your membership status is not eligible to vote in this poll."
            );
          }

          if (abstain) {
            if (!poll.allow_abstain) {
              throw new Error("Abstaining is not enabled for this poll.");
            }
            if (input.option_id) {
              throw new Error("Cannot select an option while abstaining.");
            }
          } else {
            if (!input.option_id) {
              throw new Error("Provide option_id or set abstain = true.");
            }
            const { data: opt } = await ctx.supabase
              .from("poll_options")
              .select("id")
              .eq("id", input.option_id)
              .eq("poll_id", input.poll_id)
              .maybeSingle();
            if (!opt) {
              throw new Error("Selected option does not belong to this poll.");
            }
          }

          const { error: receiptErr } = await ctx.supabase
            .from("poll_voter_receipts")
            .insert({
              poll_id: input.poll_id,
              voter_profile_id: ctx.profile.id,
            });

          if (receiptErr) {
            if (receiptErr.code === "23505") {
              throw new Error("You have already voted in this poll.");
            }
            throw new Error(`Could not record vote receipt: ${receiptErr.message}`);
          }

          const { error: ballotErr } = await ctx.supabase
            .from("poll_ballots")
            .insert({
              poll_id: input.poll_id,
              option_id: abstain ? null : input.option_id ?? null,
              is_abstain: abstain,
            });

          if (ballotErr) {
            // Roll back receipt if anonymous ballot insert fails
            await ctx.supabase
              .from("poll_voter_receipts")
              .delete()
              .eq("poll_id", input.poll_id)
              .eq("voter_profile_id", ctx.profile.id);
            throw new Error(`Could not record anonymous ballot: ${ballotErr.message}`);
          }

          return {
            data: {
              ok: true,
              poll_id: input.poll_id,
              poll_title: poll.title,
              abstained: abstain,
            },
            summary: `Recorded anonymous vote in poll "${poll.title}"`,
          };
        }
      )
    );
  }

  // ── Site Feedback ───────────────────────────────────────────────────────
  if (ctx.accessMode === "read_write") {
    server.registerTool(
      "submit_site_feedback",
      {
        description:
          "Submit a bug report, general feedback, or feature request attributed to the authenticated member.",
        inputSchema: {
          category: z.enum(["bug", "feedback", "feature"]),
          message: z.string().min(5).max(3000),
          page_url: z.string().max(500).optional(),
        },
      },
      withMcpTool(
        ctx,
        { name: "submit_site_feedback", isWrite: true },
        async (input: {
          category: "bug" | "feedback" | "feature";
          message: string;
          page_url?: string;
        }) => {
          const safePageUrl = sanitizePageUrl(input.page_url);
          const { data, error } = await ctx.supabase
            .from("site_feedback")
            .insert({
              category: input.category,
              message: input.message.trim(),
              page_url: safePageUrl,
              submitter_name: ctx.profile.full_name,
              submitter_email: ctx.profile.email,
              profile_id: ctx.profile.id,
              status: "open",
            })
            .select("id, category, status, created_at")
            .single();

          if (error) {
            throw new Error(`Could not submit feedback: ${error.message}`);
          }

          await notifyAdminsOfNewFeedback({
            id: data.id,
            category: input.category,
            message: input.message.trim(),
            pageUrl: safePageUrl,
            submitterName: ctx.profile.full_name,
            submitterEmail: ctx.profile.email,
            createdAt: data.created_at,
          });

          return {
            data,
            summary: `Submitted ${input.category} feedback (${data.id})`,
          };
        }
      )
    );
  }

  if (isOfficerOrAdmin(ctx.profile)) {
    server.registerTool(
      "list_site_feedback",
      {
        description:
          "Officer/Admin tool to list website bug reports, feedback, and feature requests.",
        inputSchema: {
          status: z
            .enum(["open", "reviewed", "resolved", "dismissed"])
            .optional(),
          category: z.enum(["bug", "feedback", "feature"]).optional(),
          limit: z.number().int().min(1).max(100).optional(),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "list_site_feedback",
          isWrite: false,
          checkPermission: isOfficerOrAdmin,
          permissionMessage: "Officer or Admin permissions required.",
        },
        async (input: {
          status?: string;
          category?: string;
          limit?: number;
        }) => {
          const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
          let query = ctx.supabase
            .from("site_feedback")
            .select(
              "id, category, message, page_url, submitter_name, submitter_email, profile_id, status, emailed_at, created_at"
            )
            .order("created_at", { ascending: false })
            .limit(limit);

          if (input.status) query = query.eq("status", input.status);
          if (input.category) query = query.eq("category", input.category);

          const { data, error } = await query;
          if (error) {
            throw new Error(`Failed to list feedback: ${error.message}`);
          }

          const items = data ?? [];
          return {
            data: { count: items.length, items },
            summary: `Listed ${items.length} site feedback item(s)`,
          };
        }
      )
    );

    if (ctx.accessMode === "read_write") {
      server.registerTool(
        "update_site_feedback_status",
        {
          description:
            "Officer/Admin tool to update the triage status of a site_feedback item (open, reviewed, resolved, or dismissed).",
          inputSchema: {
            id: z.string().uuid().describe("site_feedback row UUID."),
            status: z.enum(["open", "reviewed", "resolved", "dismissed"]),
          },
        },
        withMcpTool(
          ctx,
          {
            name: "update_site_feedback_status",
            isWrite: true,
            checkPermission: isOfficerOrAdmin,
            permissionMessage: "Officer or Admin permissions required.",
          },
          async (input: {
            id: string;
            status: "open" | "reviewed" | "resolved" | "dismissed";
          }) => {
            const { data, error } = await ctx.supabase
              .from("site_feedback")
              .update({ status: input.status })
              .eq("id", input.id)
              .select("id, category, status, created_at")
              .maybeSingle();

            if (error) {
              throw new Error(
                `Failed to update feedback status: ${error.message}`
              );
            }
            if (!data) {
              throw new Error("Feedback item not found.");
            }

            return {
              data,
              summary: `Updated feedback ${input.id} status to ${input.status}`,
            };
          }
        )
      );
    }
  }

  // ── dB Cafe ─────────────────────────────────────────────────────────────
  server.registerTool(
    "get_db_cafe_menu_and_hours",
    {
      description:
        "Load dB Cafe operating hours and menu items, including HKN member pricing.",
      inputSchema: {
        include_inactive: z
          .boolean()
          .optional()
          .describe("Include inactive items (allowed for dB Cafe managers only)."),
      },
    },
    withMcpTool(
      ctx,
      { name: "get_db_cafe_menu_and_hours", isWrite: false },
      async (input: { include_inactive?: boolean }) => {
        const showInactive =
          Boolean(input.include_inactive) && canManageDbCafe(ctx.profile);

        let hoursQuery = ctx.supabase
          .from("db_cafe_hours")
          .select("id, day_label, hours_text, notes, sort_order, is_active")
          .order("sort_order", { ascending: true });
        if (!showInactive) hoursQuery = hoursQuery.eq("is_active", true);

        let menuQuery = ctx.supabase
          .from("db_cafe_menu_items")
          .select(
            "id, name, category, price_cents, hkn_price_cents, stock_quantity, description, in_stock, is_active, sort_order"
          )
          .order("sort_order", { ascending: true })
          .order("name", { ascending: true });
        if (!showInactive) menuQuery = menuQuery.eq("is_active", true);

        const [hoursRes, menuRes] = await Promise.all([hoursQuery, menuQuery]);
        if (hoursRes.error) {
          throw new Error(`Failed to load dB Cafe hours: ${hoursRes.error.message}`);
        }
        if (menuRes.error) {
          throw new Error(`Failed to load dB Cafe menu: ${menuRes.error.message}`);
        }

        const hours = hoursRes.data ?? [];
        const items = menuRes.data ?? [];
        return {
          data: { hours, items },
          summary: `Loaded ${hours.length} hours row(s) and ${items.length} menu item(s)`,
        };
      }
    )
  );

  if (ctx.accessMode === "read_write" && canManageDbCafe(ctx.profile)) {
    server.registerTool(
      "update_db_cafe_item_stock",
      {
        description:
          "dB Cafe manager/officer/admin tool to update stock availability and/or stock_quantity on a menu item.",
        inputSchema: {
          item_id: z.string().uuid().describe("db_cafe_menu_items UUID."),
          in_stock: z.boolean().optional().describe("Whether the item is in stock."),
          stock_quantity: z
            .number()
            .int()
            .min(0)
            .optional()
            .describe("New stock quantity count."),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "update_db_cafe_item_stock",
          isWrite: true,
          checkPermission: canManageDbCafe,
          permissionMessage:
            "dB Cafe Manager, Officer, or Admin permission required.",
        },
        async (input: {
          item_id: string;
          in_stock?: boolean;
          stock_quantity?: number;
        }) => {
          if (
            input.in_stock === undefined &&
            input.stock_quantity === undefined
          ) {
            throw new Error(
              "Provide at least one of in_stock or stock_quantity."
            );
          }

          const payload: Record<string, unknown> = {
            updated_at: new Date().toISOString(),
          };
          if (typeof input.in_stock === "boolean") {
            payload.in_stock = input.in_stock;
          }
          if (typeof input.stock_quantity === "number") {
            payload.stock_quantity = Math.max(0, Math.round(input.stock_quantity));
            if (input.in_stock === undefined) {
              payload.in_stock = payload.stock_quantity !== 0;
            }
          }

          const { data, error } = await ctx.supabase
            .from("db_cafe_menu_items")
            .update(payload)
            .eq("id", input.item_id)
            .select("id, name, in_stock, stock_quantity, updated_at")
            .maybeSingle();

          if (error) {
            throw new Error(`Could not update stock: ${error.message}`);
          }
          if (!data) {
            throw new Error("Menu item not found.");
          }

          return {
            data,
            summary: `Updated stock for "${data.name}"`,
          };
        }
      )
    );
  }

  // ── Reimbursements & Finance ────────────────────────────────────────────
  server.registerTool(
    "list_my_reimbursements",
    {
      description:
        "List the authenticated member's own reimbursement requests.",
      inputSchema: {},
    },
    withMcpTool(
      ctx,
      { name: "list_my_reimbursements", isWrite: false },
      async () => {
        const { data, error } = await ctx.supabase
          .from("reimbursement_requests")
          .select(
            "id, semester_id, event_id, title, category, amount_cents, expected_amount_cents, vendor, purchase_date, payment_method, status, reviewer_notes, reviewed_at, paid_at, created_at, updated_at"
          )
          .eq("requester_id", ctx.profile.id)
          .order("created_at", { ascending: false });

        if (error) {
          throw new Error(
            `Failed to load your reimbursements: ${error.message}`
          );
        }

        const reimbursements = data ?? [];
        return {
          data: { count: reimbursements.length, reimbursements },
          summary: `Listed ${reimbursements.length} personal reimbursement request(s)`,
        };
      }
    )
  );

  if (isOfficerOrAdmin(ctx.profile)) {
    server.registerTool(
      "list_chapter_reimbursements",
      {
        description:
          "Officer/Admin tool to list chapter reimbursement requests, filterable by status or semester.",
        inputSchema: {
          status: z
            .enum(["submitted", "approved", "paid", "rejected"])
            .optional(),
          semester_id: z.string().uuid().optional(),
          limit: z.number().int().min(1).max(200).optional(),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "list_chapter_reimbursements",
          isWrite: false,
          checkPermission: isOfficerOrAdmin,
          permissionMessage:
            "Officer or Admin permissions required for Treasury & Finance.",
        },
        async (input: {
          status?: string;
          semester_id?: string;
          limit?: number;
        }) => {
          const limit = Math.min(Math.max(input.limit ?? 100, 1), 200);
          let query = ctx.supabase
            .from("reimbursement_requests")
            .select(
              "id, semester_id, event_id, requester_id, title, category, amount_cents, expected_amount_cents, vendor, purchase_date, payment_method, status, reviewer_id, reviewer_notes, reviewed_at, paid_at, created_at, updated_at, requester:profiles!reimbursement_requests_requester_id_fkey(full_name, email)"
            )
            .order("created_at", { ascending: false })
            .limit(limit);

          if (input.status) query = query.eq("status", input.status);
          if (input.semester_id) query = query.eq("semester_id", input.semester_id);

          const { data, error } = await query;
          if (error) {
            throw new Error(
              `Failed to list chapter reimbursements: ${error.message}`
            );
          }

          const reimbursements = data ?? [];
          return {
            data: { count: reimbursements.length, reimbursements },
            summary: `Listed ${reimbursements.length} chapter reimbursement request(s)`,
          };
        }
      )
    );

    if (ctx.accessMode === "read_write") {
      server.registerTool(
        "review_reimbursement",
        {
          description:
            "Officer/Admin tool to approve, mark paid (auto-logging finance_transactions expense if not already linked), or reject a reimbursement request.",
          inputSchema: {
            id: z.string().uuid().describe("reimbursement_requests UUID."),
            next_status: z.enum(["approved", "paid", "rejected"]),
            reviewer_notes: z.string().max(1000).optional(),
          },
        },
        withMcpTool(
          ctx,
          {
            name: "review_reimbursement",
            isWrite: true,
            checkPermission: isOfficerOrAdmin,
            permissionMessage:
              "Officer or Admin permissions required for Treasury & Finance.",
          },
          async (input: {
            id: string;
            next_status: "approved" | "paid" | "rejected";
            reviewer_notes?: string;
          }) => {
            const { data: existing, error: fetchErr } = await ctx.supabase
              .from("reimbursement_requests")
              .select(
                "id, semester_id, event_id, requester_id, title, category, amount_cents, vendor, purchase_date, status"
              )
              .eq("id", input.id)
              .maybeSingle();

            if (fetchErr || !existing) {
              throw new Error("Reimbursement request not found.");
            }

            const now = new Date().toISOString();
            const trimmedNotes = input.reviewer_notes?.trim() || null;

            const updatePayload: Record<string, unknown> = {
              status: input.next_status,
              reviewer_id: ctx.profile.id,
              reviewed_at: now,
              updated_at: now,
            };
            if (trimmedNotes !== null) {
              updatePayload.reviewer_notes = trimmedNotes;
            }
            if (input.next_status === "paid") {
              updatePayload.paid_at = now;
            }

            const { error: updateErr } = await ctx.supabase
              .from("reimbursement_requests")
              .update(updatePayload)
              .eq("id", input.id);

            if (updateErr) {
              throw new Error(
                `Could not update reimbursement: ${updateErr.message}`
              );
            }

            let ledgerCreated = false;
            if (input.next_status === "paid") {
              const { data: linkedTx } = await ctx.supabase
                .from("finance_transactions")
                .select("id")
                .eq("reimbursement_id", input.id)
                .neq("status", "void")
                .limit(1)
                .maybeSingle();

              if (!linkedTx) {
                const desc = existing.vendor
                  ? `${existing.title} (${existing.vendor})`
                  : existing.title;
                const { error: txErr } = await ctx.supabase
                  .from("finance_transactions")
                  .insert({
                    semester_id: existing.semester_id,
                    event_id: existing.event_id,
                    reimbursement_id: existing.id,
                    tx_type: "expense",
                    status: "confirmed",
                    category: existing.category,
                    description: desc,
                    amount_cents: existing.amount_cents,
                    occurred_on: existing.purchase_date,
                    source: "reimbursement",
                    created_by: ctx.profile.id,
                    confirmed_by: ctx.profile.id,
                    confirmed_at: now,
                  });
                if (txErr) {
                  throw new Error(
                    `Marked paid, but failed to log ledger expense: ${txErr.message}`
                  );
                }
                ledgerCreated = true;
              }
            }

            // Best-effort notification & email
            if (existing.requester_id) {
              try {
                const statusLabel =
                  REIMBURSEMENT_STATUS_LABELS[input.next_status];
                const amountFormatted = formatCents(existing.amount_cents);
                const notifBody = trimmedNotes
                  ? `${amountFormatted} · ${statusLabel}. Treasurer note: ${trimmedNotes}`
                  : `${amountFormatted} · Status updated to ${statusLabel}.`;

                await createUserNotification({
                  userId: existing.requester_id,
                  kind: "reimbursement_status",
                  title: `Reimbursement ${statusLabel}: ${existing.title}`,
                  body: notifBody,
                  href: "/reimbursements",
                });

                const { data: requester } = await ctx.supabase
                  .from("profiles")
                  .select("email, full_name, email_prefs")
                  .eq("id", existing.requester_id)
                  .maybeSingle<{
                    email: string | null;
                    full_name: string | null;
                    email_prefs: Record<string, boolean> | null;
                  }>();

                if (
                  requester?.email &&
                  requester.email_prefs?.reimbursements !== false
                ) {
                  const portalUrl = `${getPortalBaseUrl()}/reimbursements`;
                  const paragraphs = [
                    requester.full_name ? `Hi ${requester.full_name},` : "Hi,",
                    `Your IEEE-HKN reimbursement request "${existing.title}" for ${amountFormatted} has been updated to ${statusLabel}.`,
                  ];
                  if (trimmedNotes) {
                    paragraphs.push(`Treasurer note: ${trimmedNotes}`);
                  }
                  const html = renderHknEmailLayout({
                    eyebrow: "IEEE-HKN Beta Epsilon · Chapter Treasury",
                    heading: `Reimbursement ${statusLabel}`,
                    bodyParagraphs: paragraphs,
                    ctaLabel: "View My Reimbursements",
                    ctaUrl: portalUrl,
                  });
                  await sendEmail({
                    to: requester.email,
                    subject: `IEEE-HKN Reimbursement ${statusLabel}: ${existing.title}`,
                    text: `${paragraphs.join("\n\n")}\n\n${portalUrl}`,
                    html,
                  });
                }
              } catch {
                // Best-effort notification only
              }
            }

            return {
              data: {
                ok: true,
                id: input.id,
                next_status: input.next_status,
                ledger_expense_created: ledgerCreated,
              },
              summary: `Updated reimbursement "${existing.title}" to ${input.next_status}`,
            };
          }
        )
      );
    }

    server.registerTool(
      "get_finance_summary",
      {
        description:
          "Officer/Admin tool to summarize semester finance_transactions, category budgets, dB Cafe revenue, and pending reimbursements.",
        inputSchema: {
          semester_id: z
            .string()
            .uuid()
            .optional()
            .describe("Optional semester UUID (defaults to active semester)."),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "get_finance_summary",
          isWrite: false,
          checkPermission: isOfficerOrAdmin,
          permissionMessage:
            "Officer or Admin permissions required for Treasury & Finance.",
        },
        async (input: { semester_id?: string }) => {
          const { data: semRows, error: semErr } = await ctx.supabase
            .from("semesters")
            .select("id, name, slug, starts_on, ends_on, is_active")
            .order("starts_on", { ascending: false, nullsFirst: false });
          if (semErr) {
            throw new Error(`Failed to load semesters: ${semErr.message}`);
          }

          const semesters = semRows ?? [];
          const activeSemester =
            (input.semester_id
              ? semesters.find((s) => s.id === input.semester_id)
              : null) ??
            semesters.find((s) => s.is_active) ??
            semesters[0] ??
            null;
          const activeId = activeSemester?.id ?? null;

          let cafeQuery = ctx.supabase
            .from("db_cafe_transactions")
            .select("total_cents, payment_method, unit_cost_cents, quantity, transaction_type")
            .in("transaction_type", ["sale", "return", "void"]);
          if (activeSemester?.starts_on) {
            cafeQuery = cafeQuery.gte(
              "created_at",
              `${activeSemester.starts_on}T00:00:00Z`
            );
          }
          if (activeSemester?.ends_on) {
            cafeQuery = cafeQuery.lte(
              "created_at",
              `${activeSemester.ends_on}T23:59:59Z`
            );
          }

          const [txRes, budgetRes, reimbRes, eventRes, cafeRes] =
            await Promise.all([
              activeId
                ? ctx.supabase
                    .from("finance_transactions")
                    .select(
                      "id, tx_type, status, category, description, amount_cents, occurred_on, source, event_id, reimbursement_id"
                    )
                    .or(`semester_id.eq.${activeId},semester_id.is.null`)
                : ctx.supabase
                    .from("finance_transactions")
                    .select(
                      "id, tx_type, status, category, description, amount_cents, occurred_on, source, event_id, reimbursement_id"
                    ),
              activeId
                ? ctx.supabase
                    .from("finance_budgets")
                    .select("id, category, allocated_cents, notes")
                    .eq("semester_id", activeId)
                : Promise.resolve({ data: [], error: null }),
              activeId
                ? ctx.supabase
                    .from("reimbursement_requests")
                    .select("id, amount_cents, status")
                    .or(`semester_id.eq.${activeId},semester_id.is.null`)
                : ctx.supabase
                    .from("reimbursement_requests")
                    .select("id, amount_cents, status"),
              activeId
                ? ctx.supabase
                    .from("events")
                    .select(
                      "id, expected_revenue_cents, expected_cost_cents, actual_revenue_cents, actual_cost_cents, finance_confirmed_at"
                    )
                    .eq("semester_id", activeId)
                : Promise.resolve({ data: [], error: null }),
              cafeQuery,
            ]);

          if (txRes.error) {
            throw new Error(`Failed to load transactions: ${txRes.error.message}`);
          }
          if (reimbRes.error) {
            throw new Error(
              `Failed to load reimbursements: ${reimbRes.error.message}`
            );
          }

          let dbCafeRevenueCents = 0;
          for (const row of cafeRes.data ?? []) {
            dbCafeRevenueCents += Number(row.total_cents ?? 0);
          }

          const transactions = (txRes.data ?? []) as FinanceTransactionLike[];
          const budgets = (budgetRes.data ?? []) as FinanceBudgetLike[];
          const reimbursements = (reimbRes.data ??
            []) as FinanceReimbursementLike[];
          const events = (eventRes.data ?? []) as FinanceEventLike[];

          const summary = computeFinanceSummary(
            transactions,
            events,
            reimbursements,
            dbCafeRevenueCents
          );
          const categoryBudgets = computeCategoryBudgetRollup(
            budgets,
            transactions
          );

          return {
            data: {
              semester: activeSemester,
              summary,
              category_budgets: categoryBudgets,
            },
            summary: `Finance summary for ${activeSemester?.name ?? "all semesters"}: net ${formatCents(summary.netProfitCents)}`,
          };
        }
      )
    );
  }
}
