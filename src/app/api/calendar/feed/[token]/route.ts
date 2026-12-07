import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { buildIcsCalendar } from "@/lib/events/calendar";

export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token: rawToken } = await context.params;
  const token = rawToken.replace(/\.ics$/i, "");
  const url = new URL(request.url);
  const rsvpsOnly =
    url.searchParams.get("rsvps_only") === "1" ||
    url.searchParams.get("rsvps_only") === "true";

  if (!UUID_REGEX.test(token)) {
    return NextResponse.json({ error: "Invalid calendar token" }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const { data, error } = await supabase.rpc("get_ical_feed_events", {
    p_token: token,
  });

  if (error) {
    return NextResponse.json(
      { error: "Unable to load calendar feed" },
      { status: 500 }
    );
  }

  const allRows = (data ?? []) as Array<{
    shift_id: string;
    title: string;
    shift_label: string;
    description: string;
    location: string;
    start_time: string;
    end_time: string;
    rsvp_status: string | null;
  }>;

  const rows = rsvpsOnly
    ? allRows.filter(
        (r) => r.rsvp_status === "registered" || r.rsvp_status === "waitlisted"
      )
    : allRows;

  const ics = buildIcsCalendar(
    rows.map((row) => {
      const prefix =
        row.rsvp_status === "registered"
          ? "[RSVP] "
          : row.rsvp_status === "waitlisted"
            ? "[Waitlist] "
            : "";
      const shiftSuffix =
        row.shift_label && row.shift_label !== "Main Session"
          ? ` · ${row.shift_label}`
          : "";
      return {
        uid: row.shift_id,
        title: `${prefix}${row.title}${shiftSuffix}`,
        location: row.location,
        description: row.description,
        startTime: row.start_time,
        endTime: row.end_time,
      };
    }),
    rsvpsOnly
      ? "IEEE-HKN Beta Epsilon · My RSVPs"
      : "IEEE-HKN Beta Epsilon · My Chapter Schedule"
  );

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="hkn-beta-epsilon.ics"',
      "Cache-Control": "no-store",
    },
  });
}
