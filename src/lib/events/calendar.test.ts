import { describe, expect, it } from "vitest";
import {
  buildGoogleCalendarUrl,
  buildIcsCalendar,
  escapeIcsText,
  formatIcsDateUtc,
} from "./calendar";

describe("calendar ICS & Google Calendar utilities", () => {
  it("formats UTC dates in RFC-5545 format", () => {
    expect(formatIcsDateUtc("2026-10-15T18:30:00.000Z")).toBe(
      "20261015T183000Z"
    );
  });

  it("escapes commas, semicolons, backslashes, and newlines", () => {
    expect(escapeIcsText("EECS 2901, Room A; Bring laptop\nLine 2")).toBe(
      "EECS 2901\\, Room A\\; Bring laptop\\nLine 2"
    );
  });

  it("builds a valid VCALENDAR payload with CRLF line endings", () => {
    const ics = buildIcsCalendar([
      {
        uid: "shift-123",
        title: "Peer Tutoring · Shift 1",
        location: "EECS 2901, Ann Arbor",
        description: "Help students with EECS 280\nBring notes",
        startTime: "2026-10-15T18:00:00.000Z",
        endTime: "2026-10-15T19:30:00.000Z",
      },
    ]);

    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("UID:shift-123@hkn.eecs.umich.edu\r\n");
    expect(ics).toContain("DTSTART:20261015T180000Z\r\n");
    expect(ics).toContain("DTEND:20261015T193000Z\r\n");
    expect(ics).toContain("LOCATION:EECS 2901\\, Ann Arbor\r\n");
    expect(ics).toContain("END:VCALENDAR\r\n");
  });

  it("builds a Google Calendar deep-link URL", () => {
    const url = buildGoogleCalendarUrl({
      uid: "shift-1",
      title: "HKN Tech Talk",
      location: "EECS 1500",
      description: "Hardware overview",
      startTime: "2026-10-20T22:00:00.000Z",
      endTime: "2026-10-20T23:30:00.000Z",
    });

    expect(url).toContain("https://calendar.google.com/calendar/render?");
    expect(url).toContain("action=TEMPLATE");
    expect(url).toContain("text=HKN+Tech+Talk");
    expect(url).toContain("dates=20261020T220000Z%2F20261020T233000Z");
  });
});
