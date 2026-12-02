export interface CalendarEventItem {
  uid: string;
  title: string;
  description?: string | null;
  location?: string | null;
  startTime: string | Date;
  endTime: string | Date;
}

export function formatIcsDateUtc(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

export function escapeIcsText(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/\\/g, "\\\\")
    .replace(/\r\n/g, "\\n")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function buildIcsCalendar(
  items: readonly CalendarEventItem[],
  calendarName = "IEEE-HKN Beta Epsilon Events"
): string {
  const dtStamp = formatIcsDateUtc(new Date());
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//IEEE-HKN Beta Epsilon//Chapter Portal//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  for (const item of items) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${escapeIcsText(item.uid)}@hkn.eecs.umich.edu`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART:${formatIcsDateUtc(item.startTime)}`);
    lines.push(`DTEND:${formatIcsDateUtc(item.endTime)}`);
    lines.push(`SUMMARY:${escapeIcsText(item.title)}`);
    if (item.location) {
      lines.push(`LOCATION:${escapeIcsText(item.location)}`);
    }
    if (item.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(item.description)}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

export function buildGoogleCalendarUrl(item: CalendarEventItem): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: item.title,
    dates: `${formatIcsDateUtc(item.startTime)}/${formatIcsDateUtc(item.endTime)}`,
  });
  if (item.location) params.set("location", item.location);
  if (item.description) params.set("details", item.description);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function formatShiftTimeRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);

  const datePart = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "America/Detroit",
  }).format(start);

  const timeFmt = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Detroit",
  });

  return `${datePart} · ${timeFmt.format(start)} – ${timeFmt.format(end)} ET`;
}
