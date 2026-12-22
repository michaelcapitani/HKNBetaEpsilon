import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { canCreateEvents } from "@/lib/auth/policy";
import type { McpRequestContext } from "./context";

export function registerMcpPrompts(
  server: McpServer,
  ctx: McpRequestContext
): void {
  server.registerPrompt(
    "check-my-electee-progress",
    {
      title: "Check My Electee Progress",
      description:
        "Review your current semester requirements, remaining items, and upcoming events that help complete them.",
    },
    async () => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Please review my IEEE-HKN Beta Epsilon progress for the active semester using my progress tool/resource (hkn://me/progress) and list upcoming events (hkn://events/upcoming). Summarize:
1. Requirements I have already completed.
2. Remaining requirements and how many hours/credits/events are left.
3. Recommended upcoming events I can RSVP to in order to finish them.`,
          },
        },
      ],
    })
  );

  if (canCreateEvents(ctx.profile)) {
    server.registerPrompt(
      "officer-plan-event",
      {
        title: "Officer: Plan Chapter Event",
        description:
          "Draft and prepare a new IEEE-HKN Beta Epsilon event with shifts, requirement category mapping, and announcement text.",
        argsSchema: {
          title: z.string().optional().describe("Proposed event title."),
          event_type: z
            .string()
            .optional()
            .describe("Event type (e.g. service, social, tutoring, corporate)."),
        },
      },
      async (args) => ({
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: `Help me plan a new IEEE-HKN Beta Epsilon event${args.title ? ` titled "${args.title}"` : ""}${args.event_type ? ` (${args.event_type})` : ""}.
1. Check existing upcoming events (hkn://events/upcoming) to avoid scheduling conflicts.
2. Propose shift times, capacity, location (e.g., EECS Building), and requirement credit mapping.
3. Draft a concise announcement message for chapter members. Do NOT publish or send announcements without my explicit confirmation (keep test_only = true first).`,
            },
          },
        ],
      })
    );
  }

  if (
    canCreateEvents(ctx.profile) ||
    ctx.profile.can_approve_any_attendance ||
    ctx.profile.is_admin
  ) {
    server.registerPrompt(
      "officer-review-attendance",
      {
        title: "Officer: Review Event Attendance",
        description:
          "Review recent event registrations and check-ins pending officer attendance approval.",
      },
      async () => ({
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: `Help me review IEEE-HKN Beta Epsilon event attendance that needs approval.
1. List recent events and identify any shifts with pending/unapproved attendance.
2. Summarize registered attendees and check-in counts clearly before making any approval changes.
3. Wait for my confirmation before approving or rejecting attendance records.`,
            },
          },
        ],
      })
    );
  }
}
