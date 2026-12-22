import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  canApproveEvent,
  canCreateEvents,
  canViewRoster,
  isHknMember,
  type UserProfile,
} from "@/lib/auth/policy";
import { sendEmail } from "@/lib/email/mailer";
import {
  buildRsvpConfirmationEmail,
  buildWaitlistPromotionEmail,
} from "@/lib/email/templates";
import { buildGoogleCalendarUrl, formatShiftTimeRange } from "@/lib/events/calendar";
import { DEFAULT_TUTORING_LOCATION } from "@/lib/events/tutoring-shared";
import type {
  AttendanceStatus,
  ChapterEventRow,
  EventShiftRow,
  EventType,
  EventVisibility,
  RsvpStatus,
} from "@/lib/events/types";
import { withMcpTool, type McpRequestContext } from "../context";

const EVENT_COLUMNS =
  "id, semester_id, requirement_category_id, requirement_category_slugs, title, description, location, event_type, visibility, default_credit_value, created_by, is_published, qr_checkin_enabled, expected_revenue_cents, expected_cost_cents, actual_revenue_cents, actual_cost_cents, finance_confirmed_at, created_at, updated_at";

const EVENT_TYPE_SCHEMA = z.enum([
  "general",
  "service",
  "professional",
  "social",
  "tutoring",
  "db_cafe",
  "electee",
]);

const EVENT_VISIBILITY_SCHEMA = z.enum(["public", "umich", "hkn_only"]);

const ATTENDANCE_STATUS_SCHEMA = z.enum([
  "pending",
  "approved",
  "rejected",
  "no_show",
]);

const SHIFT_INPUT_SCHEMA = z.object({
  id: z.string().uuid().optional(),
  label: z.string().max(120).optional(),
  start_time: z.string().min(1),
  end_time: z.string().min(1),
  capacity: z.number().int().min(1).nullable().optional(),
  credit_override: z.number().min(0).nullable().optional(),
});

function resolveDefaultLocation(location: string, eventType: EventType): string {
  const trimmed = location.trim();
  if (trimmed) return trimmed;
  if (eventType === "tutoring") return DEFAULT_TUTORING_LOCATION;
  if (eventType === "db_cafe") return "EECS 1222 · The dB Cafe";
  return "";
}

function isEventPrivilegedViewer(
  event: Pick<ChapterEventRow, "created_by">,
  profile: UserProfile
): boolean {
  return Boolean(
    profile.is_admin ||
      profile.is_advisor ||
      profile.is_officer ||
      profile.can_create_events ||
      profile.can_approve_any_attendance ||
      (event.created_by && event.created_by === profile.id)
  );
}

function isEventVisibleToProfile(
  event: Pick<ChapterEventRow, "visibility" | "is_published" | "created_by">,
  profile: UserProfile
): boolean {
  if (isEventPrivilegedViewer(event, profile)) return true;
  if (!event.is_published) return false;
  if (event.visibility === "hkn_only") return isHknMember(profile);
  return true;
}

function normalizeShiftInputs(
  shifts: Array<z.infer<typeof SHIFT_INPUT_SCHEMA>>
): Array<{
  id?: string;
  label: string;
  start_time: string;
  end_time: string;
  capacity: number | null;
  credit_override: number | null;
  sort_order: number;
}> {
  if (!shifts || shifts.length === 0) {
    throw new Error("Add at least one shift with start and end times.");
  }

  return shifts.map((s, idx) => {
    const start = new Date(s.start_time);
    const end = new Date(s.end_time);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new Error(`Shift ${idx + 1}: enter valid start and end timestamps.`);
    }
    if (end <= start) {
      throw new Error(`Shift ${idx + 1}: end time must be after start time.`);
    }
    return {
      id: s.id,
      label: s.label?.trim() || `Shift ${idx + 1}`,
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      capacity:
        typeof s.capacity === "number" && Number.isFinite(s.capacity)
          ? Math.max(1, Math.floor(s.capacity))
          : null,
      credit_override:
        typeof s.credit_override === "number" && Number.isFinite(s.credit_override)
          ? Math.max(0, s.credit_override)
          : null,
      sort_order: idx + 1,
    };
  });
}

export function registerEventTools(
  server: McpServer,
  ctx: McpRequestContext
): void {
  const isReadWrite = ctx.accessMode === "read_write";
  const canCreate = canCreateEvents(ctx.profile);
  const canRoster =
    canCreateEvents(ctx.profile) ||
    canViewRoster(ctx.profile) ||
    Boolean(ctx.profile.can_approve_any_attendance);
  const canApproveAnyOrCreate =
    canCreateEvents(ctx.profile) ||
    Boolean(ctx.profile.can_approve_any_attendance) ||
    Boolean(ctx.profile.is_admin);

  server.registerTool(
    "list_events",
    {
      description:
        "List IEEE-HKN events visible to the authenticated member, including shifts, registration counts, and the member's RSVP/attendance status.",
      inputSchema: {
        upcoming_only: z.boolean().optional(),
        event_type: EVENT_TYPE_SCHEMA.optional(),
        semester_id: z.string().uuid().optional(),
        my_rsvps_only: z.boolean().optional(),
        search: z.string().max(120).optional(),
        limit: z.number().int().min(1).max(100).optional(),
      },
    },
    withMcpTool(ctx, { name: "list_events", isWrite: false }, async (input) => {
      const upcomingOnly = input.upcoming_only ?? true;
      const limit = input.limit ?? 25;
      const searchLower = input.search?.trim().toLowerCase() ?? "";

      let query = ctx.supabase
        .from("events")
        .select(EVENT_COLUMNS)
        .order("created_at", { ascending: false });

      if (input.event_type) {
        query = query.eq("event_type", input.event_type);
      }
      if (input.semester_id) {
        query = query.eq("semester_id", input.semester_id);
      }

      const { data: eventRows, error: eventError } = await query;
      if (eventError) {
        throw new Error(`Could not list events: ${eventError.message}`);
      }

      const visibleEvents = ((eventRows ?? []) as ChapterEventRow[]).filter((e) =>
        isEventVisibleToProfile(e, ctx.profile)
      );

      if (visibleEvents.length === 0) {
        return {
          data: { events: [], total: 0 },
          summary: "Returned 0 events",
        };
      }

      const eventIds = visibleEvents.map((e) => e.id);
      const [{ data: shiftRows }, { data: countRows }, { data: myRegs }] =
        await Promise.all([
          ctx.supabase
            .from("event_shifts")
            .select(
              "id, event_id, label, start_time, end_time, capacity, credit_override, sort_order"
            )
            .in("event_id", eventIds)
            .order("sort_order", { ascending: true })
            .order("start_time", { ascending: true }),
          ctx.supabase.rpc("get_shift_counts", { p_event_ids: eventIds }),
          ctx.supabase
            .from("event_registrations")
            .select("shift_id, rsvp_status, attendance_status, credits_awarded")
            .eq("profile_id", ctx.profile.id)
            .in("event_id", eventIds),
        ]);

      const countsByShift = new Map<
        string,
        { registered: number; waitlisted: number }
      >();
      for (const row of (countRows ?? []) as Array<{
        shift_id: string;
        registered_count: number;
        waitlisted_count: number;
      }>) {
        countsByShift.set(row.shift_id, {
          registered: row.registered_count ?? 0,
          waitlisted: row.waitlisted_count ?? 0,
        });
      }

      const myRegByShift = new Map<
        string,
        {
          rsvp_status: RsvpStatus;
          attendance_status: AttendanceStatus;
          credits_awarded: number | null;
        }
      >();
      for (const row of (myRegs ?? []) as Array<{
        shift_id: string;
        rsvp_status: RsvpStatus;
        attendance_status: AttendanceStatus;
        credits_awarded: number | null;
      }>) {
        myRegByShift.set(row.shift_id, {
          rsvp_status: row.rsvp_status,
          attendance_status: row.attendance_status,
          credits_awarded: row.credits_awarded,
        });
      }

      const shiftsByEvent = new Map<
        string,
        Array<
          EventShiftRow & {
            registered_count: number;
            waitlisted_count: number;
            my_rsvp_status: RsvpStatus | null;
            my_attendance_status: AttendanceStatus | null;
            my_credits_awarded: number | null;
          }
        >
      >();

      for (const s of (shiftRows ?? []) as EventShiftRow[]) {
        const counts = countsByShift.get(s.id) ?? {
          registered: 0,
          waitlisted: 0,
        };
        const myReg = myRegByShift.get(s.id);
        const list = shiftsByEvent.get(s.event_id) ?? [];
        list.push({
          ...s,
          registered_count: counts.registered,
          waitlisted_count: counts.waitlisted,
          my_rsvp_status: myReg?.rsvp_status ?? null,
          my_attendance_status: myReg?.attendance_status ?? null,
          my_credits_awarded: myReg?.credits_awarded ?? null,
        });
        shiftsByEvent.set(s.event_id, list);
      }

      const nowMs = Date.now();
      let combined = visibleEvents.map((evt) => ({
        ...evt,
        shifts: shiftsByEvent.get(evt.id) ?? [],
      }));

      if (upcomingOnly) {
        combined = combined.filter((evt) =>
          evt.shifts.some((s) => Date.parse(s.end_time) >= nowMs)
        );
      }

      if (input.my_rsvps_only) {
        combined = combined.filter((evt) =>
          evt.shifts.some(
            (s) =>
              s.my_rsvp_status === "registered" ||
              s.my_rsvp_status === "waitlisted"
          )
        );
      }

      if (searchLower) {
        combined = combined.filter(
          (evt) =>
            evt.title.toLowerCase().includes(searchLower) ||
            evt.description.toLowerCase().includes(searchLower) ||
            evt.location.toLowerCase().includes(searchLower)
        );
      }

      combined.sort((a, b) => {
        const aTime = a.shifts[0]?.start_time ?? a.created_at;
        const bTime = b.shifts[0]?.start_time ?? b.created_at;
        return new Date(aTime).getTime() - new Date(bTime).getTime();
      });

      const sliced = combined.slice(0, limit);
      return {
        data: {
          events: sliced,
          total: combined.length,
        },
        summary: `Returned ${sliced.length} of ${combined.length} matching event(s)`,
      };
    })
  );

  server.registerTool(
    "get_event_details",
    {
      description:
        "Get full details for a single IEEE-HKN event by UUID, including shifts, counts, caller's RSVP/attendance status, and Google Calendar add links.",
      inputSchema: {
        event_id: z.string().uuid(),
      },
    },
    withMcpTool(
      ctx,
      { name: "get_event_details", isWrite: false },
      async (input) => {
        const { data: evt, error } = await ctx.supabase
          .from("events")
          .select(EVENT_COLUMNS)
          .eq("id", input.event_id)
          .maybeSingle<ChapterEventRow>();

        if (error) {
          throw new Error(`Could not load event: ${error.message}`);
        }
        if (!evt || !isEventVisibleToProfile(evt, ctx.profile)) {
          throw new Error("Event not found or not visible to your account.");
        }

        const [{ data: shiftRows }, { data: countRows }, { data: myRegs }] =
          await Promise.all([
            ctx.supabase
              .from("event_shifts")
              .select(
                "id, event_id, label, start_time, end_time, capacity, credit_override, sort_order"
              )
              .eq("event_id", evt.id)
              .order("sort_order", { ascending: true })
              .order("start_time", { ascending: true }),
            ctx.supabase.rpc("get_shift_counts", { p_event_ids: [evt.id] }),
            ctx.supabase
              .from("event_registrations")
              .select("id, shift_id, rsvp_status, attendance_status, credits_awarded, notes")
              .eq("profile_id", ctx.profile.id)
              .eq("event_id", evt.id),
          ]);

        const countsByShift = new Map<
          string,
          { registered: number; waitlisted: number }
        >();
        for (const row of (countRows ?? []) as Array<{
          shift_id: string;
          registered_count: number;
          waitlisted_count: number;
        }>) {
          countsByShift.set(row.shift_id, {
            registered: row.registered_count ?? 0,
            waitlisted: row.waitlisted_count ?? 0,
          });
        }

        const myRegByShift = new Map<
          string,
          {
            id: string;
            rsvp_status: RsvpStatus;
            attendance_status: AttendanceStatus;
            credits_awarded: number | null;
            notes: string | null;
          }
        >();
        for (const row of (myRegs ?? []) as Array<{
          id: string;
          shift_id: string;
          rsvp_status: RsvpStatus;
          attendance_status: AttendanceStatus;
          credits_awarded: number | null;
          notes: string | null;
        }>) {
          myRegByShift.set(row.shift_id, row);
        }

        const shifts = ((shiftRows ?? []) as EventShiftRow[]).map((s) => {
          const counts = countsByShift.get(s.id) ?? {
            registered: 0,
            waitlisted: 0,
          };
          const myReg = myRegByShift.get(s.id);
          const shiftSuffix =
            s.label && s.label !== "Main Session" ? ` · ${s.label}` : "";
          return {
            ...s,
            registered_count: counts.registered,
            waitlisted_count: counts.waitlisted,
            my_registration_id: myReg?.id ?? null,
            my_rsvp_status: myReg?.rsvp_status ?? null,
            my_attendance_status: myReg?.attendance_status ?? null,
            my_credits_awarded: myReg?.credits_awarded ?? null,
            my_notes: myReg?.notes ?? null,
            google_calendar_url: buildGoogleCalendarUrl({
              uid: s.id,
              title: `${evt.title}${shiftSuffix}`,
              location: evt.location,
              description: evt.description || "IEEE-HKN Beta Epsilon Event",
              startTime: s.start_time,
              endTime: s.end_time,
            }),
          };
        });

        return {
          data: {
            ...evt,
            shifts,
          },
          summary: `Loaded event "${evt.title}" (${shifts.length} shift(s))`,
        };
      }
    )
  );

  if (isReadWrite) {
    server.registerTool(
      "rsvp_for_shift",
      {
        description:
          "RSVP the authenticated member for an event shift. Automatically waitlists if the shift is at capacity.",
        inputSchema: {
          shift_id: z.string().uuid(),
        },
      },
      withMcpTool(ctx, { name: "rsvp_for_shift", isWrite: true }, async (input) => {
        const { data, error } = await ctx.supabase.rpc("mcp_rsvp_for_shift", {
          p_profile_id: ctx.profile.id,
          p_shift_id: input.shift_id,
        });

        if (error) {
          throw new Error(error.message);
        }

        const status = String(data ?? "registered") as "registered" | "waitlisted";

        let gcalUrl: string | null = null;
        try {
          const { data: shiftRow } = await ctx.supabase
            .from("event_shifts")
            .select("label, start_time, end_time, events(id, title, location)")
            .eq("id", input.shift_id)
            .maybeSingle();

          if (shiftRow?.events) {
            const evt = Array.isArray(shiftRow.events)
              ? shiftRow.events[0]
              : shiftRow.events;
            const shiftSuffix =
              shiftRow.label && shiftRow.label !== "Main Session"
                ? ` · ${shiftRow.label}`
                : "";
            gcalUrl = buildGoogleCalendarUrl({
              uid: input.shift_id,
              title: `${evt.title}${shiftSuffix}`,
              location: evt.location,
              description: "IEEE-HKN Beta Epsilon Event RSVP",
              startTime: shiftRow.start_time,
              endTime: shiftRow.end_time,
            });
            const mail = buildRsvpConfirmationEmail({
              memberName: ctx.profile.full_name || ctx.profile.uniqname || "Member",
              eventTitle: evt.title,
              shiftLabel: shiftRow.label,
              timeRange: formatShiftTimeRange(
                shiftRow.start_time,
                shiftRow.end_time
              ),
              location: evt.location,
              status,
              eventId: evt.id,
            });
            await sendEmail({ to: ctx.profile.email, ...mail });
          }
        } catch {
          // Best-effort confirmation email must never fail the RSVP response.
        }

        return {
          data: {
            shift_id: input.shift_id,
            rsvp_status: status,
            google_calendar_url: gcalUrl,
          },
          summary: `RSVP ${status} for shift ${input.shift_id}`,
        };
      })
    );

    server.registerTool(
      "cancel_shift_rsvp",
      {
        description:
          "Cancel the authenticated member's RSVP for an event shift. Automatically promotes and notifies the next waitlisted member if a spot opens.",
        inputSchema: {
          shift_id: z.string().uuid(),
        },
      },
      withMcpTool(
        ctx,
        { name: "cancel_shift_rsvp", isWrite: true },
        async (input) => {
          const { data: promotedData, error } = await ctx.supabase.rpc(
            "mcp_cancel_shift_rsvp",
            {
              p_profile_id: ctx.profile.id,
              p_shift_id: input.shift_id,
            }
          );

          if (error) {
            throw new Error(error.message);
          }

          const promotedProfileId =
            typeof promotedData === "string" && promotedData
              ? promotedData
              : null;

          if (promotedProfileId) {
            try {
              const [{ data: memberRow }, { data: shiftRow }] = await Promise.all([
                ctx.supabase
                  .from("profiles")
                  .select("email, full_name, email_prefs")
                  .eq("id", promotedProfileId)
                  .maybeSingle(),
                ctx.supabase
                  .from("event_shifts")
                  .select("label, start_time, end_time, events(id, title, location)")
                  .eq("id", input.shift_id)
                  .maybeSingle(),
              ]);

              if (shiftRow?.events) {
                const evt = Array.isArray(shiftRow.events)
                  ? shiftRow.events[0]
                  : shiftRow.events;
                const timeRange = formatShiftTimeRange(
                  shiftRow.start_time,
                  shiftRow.end_time
                );

                await ctx.supabase.from("user_notifications").insert({
                  user_id: promotedProfileId,
                  kind: "event_waitlist_promoted",
                  title: `Waitlist promoted: ${evt.title}`,
                  body: `A spot opened up and you are now registered for ${shiftRow.label} (${timeRange}).`,
                  href: `/events/${evt.id}`,
                });

                const emailPrefs =
                  memberRow?.email_prefs &&
                  typeof memberRow.email_prefs === "object"
                    ? (memberRow.email_prefs as Record<string, unknown>)
                    : {};
                const wantsEventEmails = emailPrefs.events !== false;

                if (memberRow?.email && wantsEventEmails) {
                  const mail = buildWaitlistPromotionEmail({
                    memberName: memberRow.full_name || "Member",
                    eventTitle: evt.title,
                    shiftLabel: shiftRow.label,
                    timeRange,
                    location: evt.location,
                    eventId: evt.id,
                  });
                  await sendEmail({ to: memberRow.email, ...mail });
                }
              }
            } catch {
              // Best-effort notification/email must never fail cancellation.
            }
          }

          return {
            data: {
              shift_id: input.shift_id,
              cancelled: true,
              waitlist_promoted: Boolean(promotedProfileId),
            },
            summary: `Cancelled RSVP for shift ${input.shift_id}${
              promotedProfileId ? " (waitlisted member promoted)" : ""
            }`,
          };
        }
      )
    );

    server.registerTool(
      "checkin_with_qr_code",
      {
        description:
          "Check in to an event shift using its QR check-in code for the authenticated member.",
        inputSchema: {
          shift_id: z.string().uuid(),
          code: z.string().min(1).max(64),
        },
      },
      withMcpTool(
        ctx,
        { name: "checkin_with_qr_code", isWrite: true },
        async (input) => {
          const { data: shift, error: shiftError } = await ctx.supabase
            .from("event_shifts")
            .select("id, event_id, checkin_code")
            .eq("id", input.shift_id)
            .maybeSingle<{
              id: string;
              event_id: string;
              checkin_code: string | null;
            }>();

          if (shiftError || !shift) {
            throw new Error("Shift not found.");
          }

          const { data: evt, error: eventError } = await ctx.supabase
            .from("events")
            .select("id, title, is_published, visibility, qr_checkin_enabled, created_by")
            .eq("id", shift.event_id)
            .maybeSingle<{
              id: string;
              title: string;
              is_published: boolean;
              visibility: EventVisibility;
              qr_checkin_enabled: boolean;
              created_by: string | null;
            }>();

          if (eventError || !evt) {
            throw new Error("Event not found.");
          }

          if (!isEventVisibleToProfile(evt, ctx.profile)) {
            throw new Error("Event is not accessible to your account.");
          }

          if (!evt.qr_checkin_enabled) {
            throw new Error("QR check-in is disabled for this event.");
          }

          const normalizedInput = input.code.trim().toUpperCase();
          const expectedCode = (shift.checkin_code ?? "").trim().toUpperCase();
          if (!expectedCode || normalizedInput !== expectedCode) {
            throw new Error("Invalid check-in code.");
          }

          const { data: existing } = await ctx.supabase
            .from("event_registrations")
            .select("id, notes")
            .eq("shift_id", shift.id)
            .eq("profile_id", ctx.profile.id)
            .maybeSingle<{ id: string; notes: string | null }>();

          const nowIso = new Date().toISOString();
          if (existing) {
            const nextNotes =
              existing.notes && existing.notes.trim().length > 0
                ? existing.notes
                : "Checked in via QR code";
            const { error: updateError } = await ctx.supabase
              .from("event_registrations")
              .update({
                rsvp_status: "registered",
                notes: nextNotes,
                updated_at: nowIso,
              })
              .eq("id", existing.id);

            if (updateError) {
              throw new Error(`Check-in failed: ${updateError.message}`);
            }
          } else {
            const { error: insertError } = await ctx.supabase
              .from("event_registrations")
              .insert({
                event_id: evt.id,
                shift_id: shift.id,
                profile_id: ctx.profile.id,
                rsvp_status: "registered",
                attendance_status: "pending",
                is_walkin: true,
                notes: "Checked in via QR code",
              });

            if (insertError) {
              throw new Error(`Check-in failed: ${insertError.message}`);
            }
          }

          return {
            data: {
              event_id: evt.id,
              shift_id: shift.id,
              status: "checked_in",
              is_walkin: !existing,
            },
            summary: `Checked in to "${evt.title}" (${shift.id})`,
          };
        }
      )
    );
  }

  if (isReadWrite && canCreate) {
    server.registerTool(
      "create_event",
      {
        description:
          "Create a new IEEE-HKN event with one or more shifts. Requires officer, admin, or can_create_events permission.",
        inputSchema: {
          title: z.string().min(1).max(200),
          description: z.string().max(10000).optional(),
          location: z.string().max(300).optional(),
          event_type: EVENT_TYPE_SCHEMA,
          visibility: EVENT_VISIBILITY_SCHEMA,
          semester_id: z.string().uuid().nullable().optional(),
          requirement_category_id: z.string().uuid().nullable().optional(),
          requirement_category_slugs: z.array(z.string().max(80)).max(20).optional(),
          default_credit_value: z.number().min(0).optional(),
          qr_checkin_enabled: z.boolean().optional(),
          expected_revenue_cents: z.number().int().min(0).optional(),
          expected_cost_cents: z.number().int().min(0).optional(),
          is_published: z.boolean().optional(),
          shifts: z.array(SHIFT_INPUT_SCHEMA).min(1).max(50),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "create_event",
          isWrite: true,
          checkPermission: canCreateEvents,
          permissionMessage:
            "Event creation permission (Officer, Admin, or can_create_events) required.",
        },
        async (input) => {
          const title = input.title.trim();
          if (!title) {
            throw new Error("Event title is required.");
          }

          const normalizedShifts = normalizeShiftInputs(input.shifts);
          const defaultCredits =
            typeof input.default_credit_value === "number"
              ? Math.max(0, input.default_credit_value)
              : 1;

          const slugs = Array.from(
            new Set(
              (input.requirement_category_slugs ?? [])
                .map((s) => s.trim().toLowerCase())
                .filter(Boolean)
            )
          );

          let resolvedCategoryId = input.requirement_category_id ?? null;
          if (!resolvedCategoryId && slugs.length > 0 && input.semester_id) {
            const { data: catMatch } = await ctx.supabase
              .from("requirement_categories")
              .select("id")
              .eq("semester_id", input.semester_id)
              .in("slug", slugs)
              .limit(1)
              .maybeSingle<{ id: string }>();
            resolvedCategoryId = catMatch?.id ?? null;
          }

          const { data: createdEvent, error: eventError } = await ctx.supabase
            .from("events")
            .insert({
              title,
              description: (input.description ?? "").trim(),
              location: resolveDefaultLocation(
                input.location ?? "",
                input.event_type
              ),
              event_type: input.event_type,
              visibility: input.visibility,
              semester_id: input.semester_id ?? null,
              requirement_category_id: resolvedCategoryId,
              requirement_category_slugs: slugs,
              default_credit_value: defaultCredits,
              qr_checkin_enabled: input.qr_checkin_enabled ?? false,
              expected_revenue_cents: input.expected_revenue_cents ?? 0,
              expected_cost_cents: input.expected_cost_cents ?? 0,
              is_published: input.is_published ?? true,
              created_by: ctx.profile.id,
            })
            .select(EVENT_COLUMNS)
            .single<ChapterEventRow>();

          if (eventError || !createdEvent) {
            throw new Error(
              `Could not create event: ${eventError?.message ?? "Unknown error"}`
            );
          }

          const { data: createdShifts, error: shiftsError } = await ctx.supabase
            .from("event_shifts")
            .insert(
              normalizedShifts.map(({ id: _unusedId, ...s }) => {
                void _unusedId;
                return {
                  ...s,
                  event_id: createdEvent.id,
                };
              })
            )
            .select(
              "id, event_id, label, start_time, end_time, capacity, credit_override, sort_order"
            );

          if (shiftsError) {
            await ctx.supabase.from("events").delete().eq("id", createdEvent.id);
            throw new Error(`Could not create shifts: ${shiftsError.message}`);
          }

          return {
            data: {
              ...createdEvent,
              shifts: createdShifts ?? [],
            },
            summary: `Created event "${title}" with ${normalizedShifts.length} shift(s)`,
          };
        }
      )
    );

    server.registerTool(
      "update_event",
      {
        description:
          "Update an existing IEEE-HKN event and optionally replace/sync its shifts. Caller must be the event creator, Admin, or Attendance Approver.",
        inputSchema: {
          event_id: z.string().uuid(),
          title: z.string().min(1).max(200).optional(),
          description: z.string().max(10000).optional(),
          location: z.string().max(300).optional(),
          event_type: EVENT_TYPE_SCHEMA.optional(),
          visibility: EVENT_VISIBILITY_SCHEMA.optional(),
          semester_id: z.string().uuid().nullable().optional(),
          requirement_category_id: z.string().uuid().nullable().optional(),
          requirement_category_slugs: z.array(z.string().max(80)).max(20).optional(),
          default_credit_value: z.number().min(0).optional(),
          qr_checkin_enabled: z.boolean().optional(),
          expected_revenue_cents: z.number().int().min(0).optional(),
          expected_cost_cents: z.number().int().min(0).optional(),
          is_published: z.boolean().optional(),
          shifts: z.array(SHIFT_INPUT_SCHEMA).min(1).max(50).optional(),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "update_event",
          isWrite: true,
          checkPermission: canCreateEvents,
          permissionMessage:
            "Event management permission (Officer, Admin, or can_create_events) required.",
        },
        async (input) => {
          const { data: existing, error: fetchError } = await ctx.supabase
            .from("events")
            .select("id, created_by, event_type, semester_id")
            .eq("id", input.event_id)
            .maybeSingle<{
              id: string;
              created_by: string | null;
              event_type: EventType;
              semester_id: string | null;
            }>();

          if (fetchError || !existing) {
            throw new Error("Event not found.");
          }

          if (!canApproveEvent(ctx.profile, existing.created_by)) {
            throw new Error("Not authorized to edit this event.");
          }

          const updatePayload: Record<string, unknown> = {};
          if (input.title !== undefined) {
            const trimmed = input.title.trim();
            if (!trimmed) throw new Error("Event title cannot be empty.");
            updatePayload.title = trimmed;
          }
          if (input.description !== undefined) {
            updatePayload.description = input.description.trim();
          }
          if (input.event_type !== undefined) {
            updatePayload.event_type = input.event_type;
          }
          if (input.location !== undefined) {
            updatePayload.location = resolveDefaultLocation(
              input.location,
              input.event_type ?? existing.event_type
            );
          }
          if (input.visibility !== undefined) {
            updatePayload.visibility = input.visibility;
          }
          if (input.semester_id !== undefined) {
            updatePayload.semester_id = input.semester_id;
          }
          if (input.requirement_category_id !== undefined) {
            updatePayload.requirement_category_id = input.requirement_category_id;
          }
          if (input.requirement_category_slugs !== undefined) {
            const slugs = Array.from(
              new Set(
                input.requirement_category_slugs
                  .map((s) => s.trim().toLowerCase())
                  .filter(Boolean)
              )
            );
            updatePayload.requirement_category_slugs = slugs;
            const targetSemester =
              input.semester_id !== undefined
                ? input.semester_id
                : existing.semester_id;
            if (
              input.requirement_category_id === undefined &&
              slugs.length > 0 &&
              targetSemester
            ) {
              const { data: catMatch } = await ctx.supabase
                .from("requirement_categories")
                .select("id")
                .eq("semester_id", targetSemester)
                .in("slug", slugs)
                .limit(1)
                .maybeSingle<{ id: string }>();
              updatePayload.requirement_category_id = catMatch?.id ?? null;
            }
          }
          if (input.default_credit_value !== undefined) {
            updatePayload.default_credit_value = Math.max(
              0,
              input.default_credit_value
            );
          }
          if (input.qr_checkin_enabled !== undefined) {
            updatePayload.qr_checkin_enabled = input.qr_checkin_enabled;
          }
          if (input.expected_revenue_cents !== undefined) {
            updatePayload.expected_revenue_cents = input.expected_revenue_cents;
          }
          if (input.expected_cost_cents !== undefined) {
            updatePayload.expected_cost_cents = input.expected_cost_cents;
          }
          if (input.is_published !== undefined) {
            updatePayload.is_published = input.is_published;
          }

          if (Object.keys(updatePayload).length > 0) {
            const { error: updateErr } = await ctx.supabase
              .from("events")
              .update(updatePayload)
              .eq("id", input.event_id);

            if (updateErr) {
              throw new Error(`Could not update event: ${updateErr.message}`);
            }
          }

          if (input.shifts !== undefined) {
            const normalizedShifts = normalizeShiftInputs(input.shifts);
            const { data: existingShifts } = await ctx.supabase
              .from("event_shifts")
              .select("id")
              .eq("event_id", input.event_id);

            const existingIds = new Set(
              (existingShifts ?? []).map((s) => String(s.id))
            );
            const keptIds = new Set<string>();

            for (const s of normalizedShifts) {
              if (s.id && existingIds.has(s.id)) {
                keptIds.add(s.id);
                const { error: uErr } = await ctx.supabase
                  .from("event_shifts")
                  .update({
                    label: s.label,
                    start_time: s.start_time,
                    end_time: s.end_time,
                    capacity: s.capacity,
                    credit_override: s.credit_override,
                    sort_order: s.sort_order,
                  })
                  .eq("id", s.id)
                  .eq("event_id", input.event_id);
                if (uErr) {
                  throw new Error(`Shift update failed: ${uErr.message}`);
                }
              } else {
                const { error: iErr } = await ctx.supabase
                  .from("event_shifts")
                  .insert({
                    event_id: input.event_id,
                    label: s.label,
                    start_time: s.start_time,
                    end_time: s.end_time,
                    capacity: s.capacity,
                    credit_override: s.credit_override,
                    sort_order: s.sort_order,
                  });
                if (iErr) {
                  throw new Error(`Could not add shift: ${iErr.message}`);
                }
              }
            }

            const idsToDelete = Array.from(existingIds).filter(
              (id) => !keptIds.has(id)
            );
            if (idsToDelete.length > 0) {
              await ctx.supabase
                .from("event_shifts")
                .delete()
                .eq("event_id", input.event_id)
                .in("id", idsToDelete);
            }
          }

          const [{ data: updatedEvent }, { data: updatedShifts }] =
            await Promise.all([
              ctx.supabase
                .from("events")
                .select(EVENT_COLUMNS)
                .eq("id", input.event_id)
                .single<ChapterEventRow>(),
              ctx.supabase
                .from("event_shifts")
                .select(
                  "id, event_id, label, start_time, end_time, capacity, credit_override, sort_order"
                )
                .eq("event_id", input.event_id)
                .order("sort_order", { ascending: true })
                .order("start_time", { ascending: true }),
            ]);

          return {
            data: {
              ...updatedEvent,
              shifts: updatedShifts ?? [],
            },
            summary: `Updated event ${input.event_id}`,
          };
        }
      )
    );

    server.registerTool(
      "delete_event",
      {
        description:
          "Permanently delete an IEEE-HKN event and its shifts/registrations. Requires confirm: true and caller must be creator, Admin, or Attendance Approver.",
        inputSchema: {
          event_id: z.string().uuid(),
          confirm: z.literal(true),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "delete_event",
          isWrite: true,
          checkPermission: canCreateEvents,
          permissionMessage:
            "Event management permission (Officer, Admin, or can_create_events) required.",
        },
        async (input) => {
          const { data: evt, error: fetchError } = await ctx.supabase
            .from("events")
            .select("id, title, created_by")
            .eq("id", input.event_id)
            .maybeSingle<{
              id: string;
              title: string;
              created_by: string | null;
            }>();

          if (fetchError || !evt) {
            throw new Error("Event not found.");
          }

          if (!canApproveEvent(ctx.profile, evt.created_by)) {
            throw new Error("Not authorized to delete this event.");
          }

          const { error } = await ctx.supabase
            .from("events")
            .delete()
            .eq("id", input.event_id);

          if (error) {
            throw new Error(`Delete failed: ${error.message}`);
          }

          return {
            data: { deleted: true, event_id: evt.id, title: evt.title },
            summary: `Deleted event "${evt.title}"`,
          };
        }
      )
    );
  }

  if (canRoster) {
    server.registerTool(
      "get_event_roster",
      {
        description:
          "Get the shift-by-shift registrant roster for an event, including member names, uniqnames, emails, RSVP status, attendance status, and credits awarded.",
        inputSchema: {
          event_id: z.string().uuid(),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "get_event_roster",
          isWrite: false,
          checkPermission: (p) =>
            canCreateEvents(p) ||
            canViewRoster(p) ||
            Boolean(p.can_approve_any_attendance),
          permissionMessage: "Officer or roster-viewing permission required.",
        },
        async (input) => {
          const { data: evt, error: evtErr } = await ctx.supabase
            .from("events")
            .select("id, title, created_by, default_credit_value")
            .eq("id", input.event_id)
            .maybeSingle<{
              id: string;
              title: string;
              created_by: string | null;
              default_credit_value: number;
            }>();

          if (evtErr || !evt) {
            throw new Error("Event not found.");
          }

          if (
            !canViewRoster(ctx.profile) &&
            !canApproveEvent(ctx.profile, evt.created_by)
          ) {
            throw new Error("Not authorized to view this event's roster.");
          }

          const [{ data: shiftRows }, { data: regRows }] = await Promise.all([
            ctx.supabase
              .from("event_shifts")
              .select("id, label, start_time, end_time, capacity, credit_override, sort_order")
              .eq("event_id", evt.id)
              .order("sort_order", { ascending: true })
              .order("start_time", { ascending: true }),
            ctx.supabase
              .from("event_registrations")
              .select(
                "id, shift_id, profile_id, rsvp_status, attendance_status, is_walkin, credits_awarded, notes, created_at, profile:profiles!event_registrations_profile_id_fkey(id, full_name, uniqname, email, membership_status)"
              )
              .eq("event_id", evt.id)
              .order("created_at", { ascending: true }),
          ]);

          type RawRegRow = {
            id: string;
            shift_id: string;
            profile_id: string;
            rsvp_status: RsvpStatus;
            attendance_status: AttendanceStatus;
            is_walkin: boolean;
            credits_awarded: number | null;
            notes: string | null;
            created_at: string;
            profile:
              | {
                  id: string;
                  full_name: string;
                  uniqname: string | null;
                  email: string;
                  membership_status: string;
                }
              | Array<{
                  id: string;
                  full_name: string;
                  uniqname: string | null;
                  email: string;
                  membership_status: string;
                }>
              | null;
          };

          const regsByShift = new Map<
            string,
            Array<{
              registration_id: string;
              profile_id: string;
              full_name: string | null;
              uniqname: string | null;
              email: string | null;
              membership_status: string | null;
              rsvp_status: RsvpStatus;
              attendance_status: AttendanceStatus;
              is_walkin: boolean;
              credits_awarded: number | null;
              notes: string | null;
            }>
          >();

          for (const row of (regRows ?? []) as unknown as RawRegRow[]) {
            const prof = Array.isArray(row.profile)
              ? row.profile[0]
              : row.profile;
            const list = regsByShift.get(row.shift_id) ?? [];
            list.push({
              registration_id: row.id,
              profile_id: row.profile_id,
              full_name: prof?.full_name ?? null,
              uniqname: prof?.uniqname ?? null,
              email: prof?.email ?? null,
              membership_status: prof?.membership_status ?? null,
              rsvp_status: row.rsvp_status,
              attendance_status: row.attendance_status,
              is_walkin: row.is_walkin,
              credits_awarded: row.credits_awarded,
              notes: row.notes,
            });
            regsByShift.set(row.shift_id, list);
          }

          const shifts = (shiftRows ?? []).map((s) => ({
            ...s,
            registrants: regsByShift.get(s.id) ?? [],
          }));

          return {
            data: {
              event_id: evt.id,
              title: evt.title,
              default_credit_value: evt.default_credit_value,
              shifts,
            },
            summary: `Loaded roster for "${evt.title}" (${(regRows ?? []).length} registration(s))`,
          };
        }
      )
    );
  }

  if (isReadWrite && canApproveAnyOrCreate) {
    server.registerTool(
      "update_event_attendance",
      {
        description:
          "Update attendance status (pending, approved, rejected, or no_show) and optional credit override for one or more registrations of an event.",
        inputSchema: {
          event_id: z.string().uuid(),
          registration_ids: z.array(z.string().uuid()).min(1).max(200),
          attendance_status: ATTENDANCE_STATUS_SCHEMA,
          credits_awarded: z.number().min(0).nullable().optional(),
        },
      },
      withMcpTool(
        ctx,
        {
          name: "update_event_attendance",
          isWrite: true,
          checkPermission: (p) =>
            canCreateEvents(p) ||
            Boolean(p.can_approve_any_attendance) ||
            Boolean(p.is_admin),
          permissionMessage:
            "Event creator, Attendance Approver, or Admin permission required.",
        },
        async (input) => {
          const { data: evt, error: evtErr } = await ctx.supabase
            .from("events")
            .select("id, created_by, default_credit_value")
            .eq("id", input.event_id)
            .maybeSingle<{
              id: string;
              created_by: string | null;
              default_credit_value: number;
            }>();

          if (evtErr || !evt) {
            throw new Error("Event not found.");
          }

          if (!canApproveEvent(ctx.profile, evt.created_by)) {
            throw new Error(
              "Only the event creator, Admins, or Attendance Approvers can modify attendance."
            );
          }

          const nowIso = new Date().toISOString();
          const creditsToAward =
            input.attendance_status === "approved"
              ? (input.credits_awarded ?? Number(evt.default_credit_value ?? 1))
              : (input.credits_awarded ?? null);

          const uniqueIds = Array.from(new Set(input.registration_ids));
          const { error } = await ctx.supabase
            .from("event_registrations")
            .update({
              attendance_status: input.attendance_status,
              credits_awarded: creditsToAward,
              approved_by: ctx.profile.id,
              approved_at: nowIso,
              updated_at: nowIso,
            })
            .eq("event_id", input.event_id)
            .in("id", uniqueIds);

          if (error) {
            throw new Error(`Attendance update failed: ${error.message}`);
          }

          return {
            data: {
              ok: true,
              event_id: input.event_id,
              updated_count: uniqueIds.length,
              attendance_status: input.attendance_status,
              credits_awarded: creditsToAward,
            },
            summary: `Updated ${uniqueIds.length} registration(s) to ${input.attendance_status}`,
          };
        }
      )
    );
  }
}
