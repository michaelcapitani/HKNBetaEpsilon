import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { buildIcsCalendar } from "@/lib/events/calendar";

export const dynamic = "force-dynamic";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ shiftId: string }> }
) {
  const { shiftId } = await context.params;
  if (!UUID_RE.test(shiftId)) {
    return NextResponse.json({ error: "Invalid shift ID" }, { status: 400 });
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const { data: shift } = await supabase
    .from("event_shifts")
    .select(
      "id, label, start_time, end_time, events(id, title, description, location)"
    )
    .eq("id", shiftId)
    .maybeSingle();

  if (!shift || !shift.events) {
    return NextResponse.json({ error: "Event shift not found" }, { status: 404 });
  }

  const evt = Array.isArray(shift.events) ? shift.events[0] : shift.events;
  const summary =
    shift.label && shift.label !== "Main Session"
      ? `${evt.title} (${shift.label})`
      : evt.title;

  const ics = buildIcsCalendar([
    {
      uid: shift.id,
      title: summary,
      location: evt.location,
      description: evt.description,
      startTime: shift.start_time,
      endTime: shift.end_time,
    },
  ]);

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="hkn-event-${shift.id.slice(0, 8)}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
