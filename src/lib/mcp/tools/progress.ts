import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { canManageProgress, canViewRoster } from "@/lib/auth/policy";
import { sendEmail } from "@/lib/email/mailer";
import { getPortalBaseUrl, renderHknEmailLayout } from "@/lib/email/templates";
import { computeMemberProgress } from "@/lib/progress/engine";
import {
  awardTrackKey,
  isAwardTrack,
  isRequirementTrack,
  resolveMemberProgressTrack,
  type AdhocCreditRow,
  type AwardTrackRow,
  type BaseRequirementTrack,
  type ManualCheckRow,
  type MemberAwardProgress,
  type MemberProgressRow,
  type ProgressEventEntry,
  type RequirementCategoryRow,
  type RequirementSubmissionRow,
  type RequirementTrack,
  type SemesterRow,
} from "@/lib/progress/types";
import { withMcpTool, type McpRequestContext } from "../context";

const AWARD_TRACK_COLUMNS =
  "id, semester_id, slug, name, description, applies_to_tracks, requires_base_completion, sort_order";
const REQUIREMENT_CATEGORY_COLUMNS =
  "id, semester_id, track, slug, name, description, unit, target_value, sort_order, requires_pdf_upload, parent_slug, feature_hook";
const MANUAL_CHECK_COLUMNS =
  "id, semester_id, requirement_category_id, profile_id, completed, notes, completed_at";
const ADHOC_CREDIT_COLUMNS =
  "id, semester_id, requirement_category_id, profile_id, credits, reason, created_at";
const SUBMISSION_COLUMNS =
  "id, semester_id, requirement_category_id, profile_id, storage_path, file_name, file_size_bytes, submitted_at, updated_at";

type RawRegistrationRow = {
  id: string;
  profile_id: string;
  event_id: string;
  rsvp_status: ProgressEventEntry["rsvp_status"];
  attendance_status: ProgressEventEntry["attendance_status"];
  credits_awarded: number | null;
  events:
    | {
        id: string;
        title: string;
        semester_id: string | null;
        requirement_category_id: string | null;
        requirement_category_slugs?: string[] | null;
        default_credit_value: number;
      }
    | Array<{
        id: string;
        title: string;
        semester_id: string | null;
        requirement_category_id: string | null;
        requirement_category_slugs?: string[] | null;
        default_credit_value: number;
      }>;
  event_shifts:
    | {
        id: string;
        label: string;
        start_time: string;
        credit_override: number | null;
      }
    | Array<{
        id: string;
        label: string;
        start_time: string;
        credit_override: number | null;
      }>;
};

function mapRegistrationRowsToEntries(
  rows: RawRegistrationRow[],
  categorySlugById: Map<string, string>
): ProgressEventEntry[] {
  return rows.map((row) => {
    const evt = Array.isArray(row.events) ? row.events[0] : row.events;
    const shift = Array.isArray(row.event_shifts)
      ? row.event_shifts[0]
      : row.event_shifts;
    const effective =
      row.credits_awarded ??
      shift?.credit_override ??
      evt?.default_credit_value ??
      1;
    return {
      registration_id: row.id,
      profile_id: row.profile_id,
      event_id: row.event_id,
      event_title: evt?.title ?? "Chapter Event",
      shift_label: shift?.label ?? "Main Session",
      start_time: shift?.start_time ?? "",
      semester_id: evt?.semester_id ?? null,
      requirement_category_id: evt?.requirement_category_id ?? null,
      requirement_category_slug: evt?.requirement_category_id
        ? (categorySlugById.get(evt.requirement_category_id) ?? null)
        : null,
      requirement_category_slugs: Array.isArray(evt?.requirement_category_slugs)
        ? evt.requirement_category_slugs
        : [],
      rsvp_status: row.rsvp_status,
      attendance_status: row.attendance_status,
      effective_credits: Number(effective),
    };
  });
}

async function resolveSemester(
  ctx: McpRequestContext,
  semesterId?: string
): Promise<SemesterRow> {
  if (semesterId) {
    const { data, error } = await ctx.supabase
      .from("semesters")
      .select("id, slug, name, starts_on, ends_on, is_active")
      .eq("id", semesterId)
      .maybeSingle<SemesterRow>();
    if (error || !data) {
      throw new Error("Semester not found.");
    }
    return data;
  }

  const { data: activeRows, error } = await ctx.supabase
    .from("semesters")
    .select("id, slug, name, starts_on, ends_on, is_active")
    .order("is_active", { ascending: false })
    .order("starts_on", { ascending: false })
    .limit(1);

  if (error || !activeRows || activeRows.length === 0) {
    throw new Error("No semesters configured.");
  }

  return activeRows[0] as SemesterRow;
}

export function registerProgressTools(
  server: McpServer,
  ctx: McpRequestContext
): void {
  const isReadWrite = ctx.accessMode === "read_write";
  const canViewMatrix =
    canManageProgress(ctx.profile) || canViewRoster(ctx.profile);
  const canManage = canManageProgress(ctx.profile);

  server.registerTool(
    "list_semesters",
    {
      description:
        "List all IEEE-HKN chapter semesters ordered by active status and start date.",
      inputSchema: {},
    },
    withMcpTool(ctx, { name: "list_semesters", isWrite: false }, async () => {
      const { data, error } = await ctx.supabase
        .from("semesters")
        .select("id, slug, name, starts_on, ends_on, is_active")
        .order("is_active", { ascending: false })
        .order("starts_on", { ascending: false });

      if (error) {
        throw new Error(`Could not list semesters: ${error.message}`);
      }

      const semesters = (data ?? []) as SemesterRow[];
      return {
        data: { semesters },
        summary: `Returned ${semesters.length} semester(s)`,
      };
    })
  );

  server.registerTool(
    "get_my_progress",
    {
      description:
        "Get the authenticated member's membership requirement progress and applicable award track progress for a semester (defaults to the active semester).",
      inputSchema: {
        semester_id: z.string().uuid().optional(),
      },
    },
    withMcpTool(ctx, { name: "get_my_progress", isWrite: false }, async (input) => {
      const semester = await resolveSemester(ctx, input.semester_id);
      const baseTrack = resolveMemberProgressTrack(ctx.profile);
      const profileSummary: MemberProgressRow["profile"] = {
        id: ctx.profile.id,
        full_name: ctx.profile.full_name,
        email: ctx.profile.email,
        uniqname: ctx.profile.uniqname,
        membership_status: ctx.profile.membership_status,
        electee_level: ctx.profile.electee_level ?? null,
      };

      const [
        { data: allSemCatRows },
        { data: allAwardRows },
        { data: regRows },
        { data: checkRows },
        { data: adhocRows },
        { data: submissionRows },
      ] = await Promise.all([
        ctx.supabase
          .from("requirement_categories")
          .select(REQUIREMENT_CATEGORY_COLUMNS)
          .eq("semester_id", semester.id)
          .order("sort_order", { ascending: true }),
        ctx.supabase
          .from("award_tracks")
          .select(AWARD_TRACK_COLUMNS)
          .eq("semester_id", semester.id)
          .order("sort_order", { ascending: true })
          .order("name", { ascending: true }),
        ctx.supabase
          .from("event_registrations")
          .select(
            "id, profile_id, event_id, rsvp_status, attendance_status, credits_awarded, events!inner(id, title, semester_id, requirement_category_id, requirement_category_slugs, default_credit_value), event_shifts!inner(id, label, start_time, credit_override)"
          )
          .eq("profile_id", ctx.profile.id)
          .eq("events.semester_id", semester.id),
        ctx.supabase
          .from("manual_requirement_checks")
          .select(MANUAL_CHECK_COLUMNS)
          .eq("semester_id", semester.id)
          .eq("profile_id", ctx.profile.id),
        ctx.supabase
          .from("adhoc_credits")
          .select(ADHOC_CREDIT_COLUMNS)
          .eq("semester_id", semester.id)
          .eq("profile_id", ctx.profile.id)
          .order("created_at", { ascending: false }),
        ctx.supabase
          .from("requirement_submissions")
          .select(SUBMISSION_COLUMNS)
          .eq("semester_id", semester.id)
          .eq("profile_id", ctx.profile.id),
      ]);

      const allSemCategories = (allSemCatRows ?? []) as RequirementCategoryRow[];
      const categorySlugById = new Map(
        allSemCategories.map((c) => [c.id, c.slug])
      );
      const eventEntries = mapRegistrationRowsToEntries(
        (regRows ?? []) as unknown as RawRegistrationRow[],
        categorySlugById
      );
      const checks = (checkRows ?? []) as ManualCheckRow[];
      const adhoc = (adhocRows ?? []) as AdhocCreditRow[];
      const submissions = (submissionRows ?? []) as RequirementSubmissionRow[];

      const baseCategories = allSemCategories.filter((c) => c.track === baseTrack);
      const baseProgress = computeMemberProgress(
        profileSummary,
        baseCategories,
        eventEntries,
        checks,
        adhoc,
        submissions,
        allSemCategories
      );

      const allAwards = (allAwardRows ?? []) as AwardTrackRow[];
      const applicableAwards = allAwards.filter((a) =>
        a.applies_to_tracks.includes(baseTrack)
      );

      const awardTracksProgress: MemberAwardProgress[] = applicableAwards.map(
        (award) => {
          const awardCats = allSemCategories.filter(
            (c) => c.track === awardTrackKey(award.slug)
          );
          const rawAwardRow = computeMemberProgress(
            profileSummary,
            awardCats,
            eventEntries,
            checks,
            adhoc,
            submissions,
            allSemCategories
          );

          const baseComplete = baseProgress.allComplete;
          const baseProjectedComplete = baseProgress.allProjectedComplete;
          const extraComplete =
            rawAwardRow.totalCategories === 0
              ? true
              : rawAwardRow.completedCount === rawAwardRow.totalCategories;
          const extraProjected =
            rawAwardRow.totalCategories === 0
              ? true
              : rawAwardRow.categories.every((c) => c.isProjectedComplete);

          const earned = award.requires_base_completion
            ? baseComplete && extraComplete
            : extraComplete;
          const onTrack = award.requires_base_completion
            ? baseProjectedComplete && extraProjected
            : extraProjected;

          const progressRow: MemberProgressRow = award.requires_base_completion
            ? {
                ...rawAwardRow,
                baseComplete,
                allComplete: baseComplete && rawAwardRow.allComplete,
                allProjectedComplete:
                  baseProjectedComplete && rawAwardRow.allProjectedComplete,
              }
            : rawAwardRow;

          return {
            award,
            progress: progressRow,
            baseComplete,
            baseProjectedComplete,
            earned,
            onTrack,
          };
        }
      );

      return {
        data: {
          semester,
          track: baseTrack,
          progress: baseProgress,
          award_tracks: awardTracksProgress,
        },
        summary: `${semester.name} progress (${baseTrack}): ${baseProgress.completedCount}/${baseProgress.totalCategories} complete`,
      };
    })
  );

  if (canViewMatrix) {
    server.registerTool(
      "get_chapter_progress_matrix",
      {
        description:
          "Compute the chapter requirement progress matrix for a track (electee_undergrad, electee_grad, active_member, or award:<slug>). Requires officer/roster or progress management permission.",
        inputSchema: {
          semester_id: z.string().uuid().optional(),
          track: z.string().min(1).max(120),
          incomplete_only: z.boolean().optional(),
          search: z.string().max(120).optional(),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "get_chapter_progress_matrix",
          isWrite: false,
          checkPermission: (p) => canManageProgress(p) || canViewRoster(p),
          permissionMessage:
            "Progress management or roster viewing permission required.",
        },
        async (input) => {
          if (!isRequirementTrack(input.track)) {
            throw new Error(
              'Invalid track. Use "electee_undergrad", "electee_grad", "active_member", or "award:<slug>".'
            );
          }

          const track: RequirementTrack = input.track;
          const semester = await resolveSemester(ctx, input.semester_id);
          const searchLower = input.search?.trim().toLowerCase() ?? "";

          const [{ data: allCatRows }, { data: awardTrackRows }] =
            await Promise.all([
              ctx.supabase
                .from("requirement_categories")
                .select(REQUIREMENT_CATEGORY_COLUMNS)
                .eq("semester_id", semester.id)
                .order("sort_order", { ascending: true }),
              isAwardTrack(track)
                ? ctx.supabase
                    .from("award_tracks")
                    .select(AWARD_TRACK_COLUMNS)
                    .eq("semester_id", semester.id)
                : Promise.resolve({ data: [] }),
            ]);

          const allSemCategories = (allCatRows ?? []) as RequirementCategoryRow[];
          const categorySlugById = new Map(
            allSemCategories.map((c) => [c.id, c.slug])
          );
          const categories = allSemCategories.filter((c) => c.track === track);

          let awardTrackMeta: AwardTrackRow | null = null;
          let targetProfiles: MemberProgressRow["profile"][] = [];

          if (isAwardTrack(track)) {
            const slug = track.slice("award:".length);
            awardTrackMeta =
              ((awardTrackRows ?? []) as AwardTrackRow[]).find(
                (t) => t.slug === slug
              ) ?? null;
            const appliesTo = new Set<BaseRequirementTrack>(
              awardTrackMeta?.applies_to_tracks ?? [
                "electee_undergrad",
                "electee_grad",
                "active_member",
              ]
            );
            const { data: profRows } = await ctx.supabase
              .from("profiles")
              .select(
                "id, full_name, email, uniqname, membership_status, electee_level"
              )
              .in("membership_status", [
                "electee",
                "active_member",
                "inactive_member",
              ])
              .order("full_name", { ascending: true });
            targetProfiles = (
              (profRows ?? []) as MemberProgressRow["profile"][]
            ).filter((p) => appliesTo.has(resolveMemberProgressTrack(p)));
          } else if (track === "electee_undergrad" || track === "electee_grad") {
            const { data: profRows } = await ctx.supabase
              .from("profiles")
              .select(
                "id, full_name, email, uniqname, membership_status, electee_level"
              )
              .eq("membership_status", "electee")
              .order("full_name", { ascending: true });
            targetProfiles = (
              (profRows ?? []) as MemberProgressRow["profile"][]
            ).filter((p) => {
              const level = p.electee_level === "grad" ? "grad" : "undergrad";
              return track === "electee_grad"
                ? level === "grad"
                : level === "undergrad";
            });
          } else {
            const { data: profRows } = await ctx.supabase
              .from("profiles")
              .select(
                "id, full_name, email, uniqname, membership_status, electee_level"
              )
              .in("membership_status", ["active_member", "inactive_member"])
              .order("full_name", { ascending: true });
            targetProfiles = (profRows ?? []) as MemberProgressRow["profile"][];
          }

          if (searchLower) {
            targetProfiles = targetProfiles.filter(
              (p) =>
                (p.full_name ?? "").toLowerCase().includes(searchLower) ||
                (p.email ?? "").toLowerCase().includes(searchLower) ||
                (p.uniqname ?? "").toLowerCase().includes(searchLower)
            );
          }

          if (targetProfiles.length === 0) {
            return {
              data: {
                semester,
                track,
                categories,
                rows: [],
                total_members: 0,
              },
              summary: `No matching members in ${track} for ${semester.name}`,
            };
          }

          const profileIds = targetProfiles.map((p) => p.id);
          const [
            { data: regRows },
            { data: checkRows },
            { data: adhocRows },
            { data: submissionRows },
          ] = await Promise.all([
            ctx.supabase
              .from("event_registrations")
              .select(
                "id, profile_id, event_id, rsvp_status, attendance_status, credits_awarded, events!inner(id, title, semester_id, requirement_category_id, requirement_category_slugs, default_credit_value), event_shifts!inner(id, label, start_time, credit_override)"
              )
              .in("profile_id", profileIds)
              .eq("events.semester_id", semester.id),
            ctx.supabase
              .from("manual_requirement_checks")
              .select(MANUAL_CHECK_COLUMNS)
              .eq("semester_id", semester.id)
              .in("profile_id", profileIds),
            ctx.supabase
              .from("adhoc_credits")
              .select(ADHOC_CREDIT_COLUMNS)
              .eq("semester_id", semester.id)
              .in("profile_id", profileIds)
              .order("created_at", { ascending: false }),
            ctx.supabase
              .from("requirement_submissions")
              .select(SUBMISSION_COLUMNS)
              .eq("semester_id", semester.id)
              .in("profile_id", profileIds),
          ]);

          const eventEntries = mapRegistrationRowsToEntries(
            (regRows ?? []) as unknown as RawRegistrationRow[],
            categorySlugById
          );
          const checks = (checkRows ?? []) as ManualCheckRow[];
          const adhoc = (adhocRows ?? []) as AdhocCreditRow[];
          const submissions = (submissionRows ?? []) as RequirementSubmissionRow[];

          let rows = targetProfiles.map((prof) => {
            const row = computeMemberProgress(
              prof,
              categories,
              eventEntries,
              checks,
              adhoc,
              submissions,
              allSemCategories
            );

            if (awardTrackMeta?.requires_base_completion) {
              const baseTrack = resolveMemberProgressTrack(prof);
              const baseCats = allSemCategories.filter(
                (c) => c.track === baseTrack
              );
              const baseRow = computeMemberProgress(
                prof,
                baseCats,
                eventEntries,
                checks,
                adhoc,
                submissions,
                allSemCategories
              );
              return {
                ...row,
                baseComplete: baseRow.allComplete,
                allComplete: baseRow.allComplete && row.allComplete,
                allProjectedComplete:
                  baseRow.allProjectedComplete && row.allProjectedComplete,
              };
            }

            return row;
          });

          if (input.incomplete_only) {
            rows = rows.filter((r) => !r.allComplete);
          }

          return {
            data: {
              semester,
              track,
              categories,
              rows,
              total_members: rows.length,
            },
            summary: `Returned ${rows.length} member row(s) for ${track} (${semester.name})`,
          };
        }
      )
    );
  }

  if (isReadWrite && canManage) {
    server.registerTool(
      "set_manual_requirement_check",
      {
        description:
          "Mark a manual checklist requirement category complete or incomplete for a member in a semester. Sends a best-effort notification if a PDF submission exists.",
        inputSchema: {
          semester_id: z.string().uuid(),
          requirement_category_id: z.string().uuid(),
          profile_id: z.string().uuid(),
          completed: z.boolean(),
          notes: z.string().max(1000).nullable().optional(),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "set_manual_requirement_check",
          isWrite: true,
          checkPermission: canManageProgress,
          permissionMessage: "Progress management permission required.",
        },
        async (input) => {
          const nowIso = new Date().toISOString();
          const upsertPayload: Record<string, unknown> = {
            semester_id: input.semester_id,
            requirement_category_id: input.requirement_category_id,
            profile_id: input.profile_id,
            completed: input.completed,
            completed_by: ctx.profile.id,
            completed_at: nowIso,
          };
          if (input.notes !== undefined) {
            upsertPayload.notes =
              input.notes === null ? null : input.notes.trim() || null;
          }

          const { error } = await ctx.supabase
            .from("manual_requirement_checks")
            .upsert(upsertPayload, {
              onConflict: "semester_id,requirement_category_id,profile_id",
            });

          if (error) {
            throw new Error(`Checklist update failed: ${error.message}`);
          }

          // Best-effort notification/email if a PDF submission exists for this requirement
          try {
            const { data: submission } = await ctx.supabase
              .from("requirement_submissions")
              .select("id, file_name")
              .eq("semester_id", input.semester_id)
              .eq("requirement_category_id", input.requirement_category_id)
              .eq("profile_id", input.profile_id)
              .maybeSingle<{ id: string; file_name: string | null }>();

            if (submission) {
              const [{ data: category }, { data: member }] = await Promise.all([
                ctx.supabase
                  .from("requirement_categories")
                  .select("name")
                  .eq("id", input.requirement_category_id)
                  .maybeSingle<{ name: string | null }>(),
                ctx.supabase
                  .from("profiles")
                  .select("email, full_name, email_prefs")
                  .eq("id", input.profile_id)
                  .maybeSingle<{
                    email: string | null;
                    full_name: string | null;
                    email_prefs: Record<string, boolean> | null;
                  }>(),
              ]);

              const categoryName =
                category?.name?.trim() || "Requirement Submission";
              const fileLabel = submission.file_name
                ? ` (${submission.file_name})`
                : "";
              const decisionLabel = input.completed
                ? "Approved"
                : "Needs Revision";

              await ctx.supabase.from("user_notifications").insert({
                user_id: input.profile_id,
                kind: "requirement_decision",
                title: `${categoryName}: ${decisionLabel}`,
                body: input.completed
                  ? `Your PDF submission${fileLabel} has been verified by an officer.`
                  : `Your PDF submission${fileLabel} was reset to incomplete. Please check your progress portal or contact an officer.`,
                href: "/progress",
              });

              const wantsEmails = member?.email_prefs?.requirements !== false;
              if (member?.email && wantsEmails) {
                const portalUrl = `${getPortalBaseUrl()}/progress`;
                const greeting = member.full_name
                  ? `Hi ${member.full_name},`
                  : "Hi,";
                const bodyLine = input.completed
                  ? `Your IEEE-HKN requirement PDF submission for "${categoryName}"${fileLabel} has been approved and verified by an officer.`
                  : `Your IEEE-HKN requirement PDF submission for "${categoryName}"${fileLabel} was not approved and has been reset to incomplete. Please review and re-upload if needed, or reach out to an officer with any questions.`;

                const paragraphs = [greeting, bodyLine];
                const subject = `IEEE-HKN Requirement ${decisionLabel}: ${categoryName}`;
                const html = renderHknEmailLayout({
                  eyebrow: "IEEE-HKN Beta Epsilon · Membership Progress",
                  heading: `Requirement ${decisionLabel}`,
                  bodyParagraphs: paragraphs,
                  ctaLabel: "View My Progress",
                  ctaUrl: portalUrl,
                  footerNote:
                    "You can manage requirement email preferences in your IEEE-HKN profile settings.",
                });

                await sendEmail({
                  to: member.email,
                  subject,
                  text: `${paragraphs.join("\n\n")}\n\n${portalUrl}`,
                  html,
                });
              }
            }
          } catch {
            // Best-effort notification/email must never fail the tool call.
          }

          return {
            data: {
              ok: true,
              semester_id: input.semester_id,
              requirement_category_id: input.requirement_category_id,
              profile_id: input.profile_id,
              completed: input.completed,
              completed_at: nowIso,
            },
            summary: `Set manual requirement check to ${input.completed}`,
          };
        }
      )
    );

    server.registerTool(
      "award_adhoc_credit",
      {
        description:
          "Award ad-hoc requirement credit to a member for a specific semester and requirement category.",
        inputSchema: {
          semester_id: z.string().uuid(),
          requirement_category_id: z.string().uuid(),
          profile_id: z.string().uuid(),
          credits: z.number().finite(),
          reason: z.string().min(1).max(500),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "award_adhoc_credit",
          isWrite: true,
          checkPermission: canManageProgress,
          permissionMessage: "Progress management permission required.",
        },
        async (input) => {
          const reason = input.reason.trim();
          if (!reason) {
            throw new Error("A reason is required when awarding ad-hoc credit.");
          }

          const { data: created, error } = await ctx.supabase
            .from("adhoc_credits")
            .insert({
              semester_id: input.semester_id,
              requirement_category_id: input.requirement_category_id,
              profile_id: input.profile_id,
              credits: input.credits,
              reason,
              awarded_by: ctx.profile.id,
            })
            .select(ADHOC_CREDIT_COLUMNS)
            .single<AdhocCreditRow>();

          if (error || !created) {
            throw new Error(
              `Could not award credit: ${error?.message ?? "Unknown error"}`
            );
          }

          return {
            data: { credit: created },
            summary: `Awarded ${input.credits} ad-hoc credit(s) to ${input.profile_id}`,
          };
        }
      )
    );

    server.registerTool(
      "revoke_adhoc_credit",
      {
        description: "Delete (revoke) an ad-hoc requirement credit by ID.",
        inputSchema: {
          credit_id: z.string().uuid(),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "revoke_adhoc_credit",
          isWrite: true,
          checkPermission: canManageProgress,
          permissionMessage: "Progress management permission required.",
        },
        async (input) => {
          const { data: existing, error: fetchError } = await ctx.supabase
            .from("adhoc_credits")
            .select("id, profile_id, credits, reason")
            .eq("id", input.credit_id)
            .maybeSingle<{
              id: string;
              profile_id: string;
              credits: number;
              reason: string;
            }>();

          if (fetchError || !existing) {
            throw new Error("Ad-hoc credit record not found.");
          }

          const { error } = await ctx.supabase
            .from("adhoc_credits")
            .delete()
            .eq("id", input.credit_id);

          if (error) {
            throw new Error(`Could not revoke credit: ${error.message}`);
          }

          return {
            data: {
              revoked: true,
              credit_id: existing.id,
              profile_id: existing.profile_id,
              credits: existing.credits,
            },
            summary: `Revoked ad-hoc credit ${existing.id}`,
          };
        }
      )
    );
  }
}
