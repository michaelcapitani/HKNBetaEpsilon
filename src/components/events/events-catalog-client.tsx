"use client";

import * as React from "react";
import Link from "next/link";
import {
  Calendar,
  CalendarPlus,
  Check,
  ChevronDown,
  Copy,
  Download,
  MapPin,
} from "lucide-react";
import {
  EVENT_TYPE_LABELS,
  VISIBILITY_LABELS,
  type EventType,
  type EventWithShifts,
} from "@/lib/events/types";
import {
  buildGoogleCalendarUrl,
  formatShiftTimeRange,
} from "@/lib/events/calendar";
import { CapacityBar } from "@/components/ui/capacity-bar";
import { StatusLabel } from "@/components/ui/status-label";
import { ConsoleBanner } from "@/components/ui/console-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { runViewTransition } from "@/lib/ui/view-transition";
import {
  cancelShiftRsvpAction,
  rsvpShiftAction,
  toggleGcalAutoSyncAction,
} from "@/app/events/actions";

const DETROIT_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Detroit",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function detroitDayNumber(date: Date): number {
  const parts = DETROIT_DATE_FORMATTER.formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value ?? 1970);
  const month = Number(parts.find((p) => p.type === "month")?.value ?? 1);
  const day = Number(parts.find((p) => p.type === "day")?.value ?? 1);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

type EventTimeBucket = "today" | "this_week" | "later";

function groupUpcomingEventsByWindow(
  items: EventWithShifts[],
  referenceNowMs: number
): Array<{ key: EventTimeBucket; label: string; events: EventWithShifts[] }> {
  const todayDay = detroitDayNumber(new Date(referenceNowMs));
  const buckets: Record<EventTimeBucket, EventWithShifts[]> = {
    today: [],
    this_week: [],
    later: [],
  };

  for (const evt of items) {
    const earliestUpcoming = evt.shifts.reduce<number | null>((min, s) => {
      const endMs = new Date(s.end_time).getTime();
      const startMs = new Date(s.start_time).getTime();
      if (endMs < referenceNowMs) return min;
      if (min === null || startMs < min) return startMs;
      return min;
    }, null);

    if (earliestUpcoming === null) {
      buckets.later.push(evt);
      continue;
    }

    const diffDays = detroitDayNumber(new Date(earliestUpcoming)) - todayDay;
    if (diffDays <= 0) buckets.today.push(evt);
    else if (diffDays <= 7) buckets.this_week.push(evt);
    else buckets.later.push(evt);
  }

  const ordered: Array<{
    key: EventTimeBucket;
    label: string;
    events: EventWithShifts[];
  }> = [
    { key: "today", label: "Happening Today", events: buckets.today },
    { key: "this_week", label: "This Week", events: buckets.this_week },
    { key: "later", label: "Coming Up Later", events: buckets.later },
  ];

  return ordered.filter((g) => g.events.length > 0);
}

interface EventsCatalogClientProps {
  events: EventWithShifts[];
  isSignedIn: boolean;
  calendarFeedToken: string | null;
  gcalAutoSync?: boolean;
  canCreate: boolean;
  serverNowIso?: string;
  initialTypeFilter?: string;
}

type TimeTab = "upcoming" | "my_rsvps" | "past";

export function EventsCatalogClient({
  events,
  isSignedIn,
  calendarFeedToken,
  gcalAutoSync = false,
  canCreate,
  serverNowIso,
  initialTypeFilter,
}: EventsCatalogClientProps) {
  const [tab, setTab] = React.useState<TimeTab>("upcoming");
  const [typeFilter, setTypeFilter] = React.useState<string>(() =>
    initialTypeFilter && initialTypeFilter in EVENT_TYPE_LABELS
      ? initialTypeFilter
      : "all"
  );
  const [autoSync, setAutoSync] = React.useState<boolean>(gcalAutoSync);
  const [syncPanelOpen, setSyncPanelOpen] = React.useState(false);
  const [showAdvancedFeed, setShowAdvancedFeed] = React.useState(false);
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
    gcalUrl?: string;
  } | null>(null);
  const [copiedFeedKey, setCopiedFeedKey] = React.useState<"rsvps" | "all" | null>(
    null
  );
  const [isPending, startTransition] = React.useTransition();

  const [origin, setOrigin] = React.useState("");
  React.useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const rsvpsFeedUrl =
    calendarFeedToken && origin
      ? `${origin}/api/calendar/feed/${calendarFeedToken}.ics?rsvps_only=1`
      : null;
  const allEventsFeedUrl =
    calendarFeedToken && origin
      ? `${origin}/api/calendar/feed/${calendarFeedToken}.ics`
      : null;
  const gcalSubscribeUrl = rsvpsFeedUrl
    ? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(
        rsvpsFeedUrl.replace(/^https?:\/\//i, "webcal://")
      )}`
    : null;

  const [nowMs] = React.useState(() =>
    serverNowIso ? new Date(serverNowIso).getTime() : Date.now()
  );
  const [pendingShiftId, setPendingShiftId] = React.useState<string | null>(null);
  const [optimisticStatus, setOptimisticStatus] = React.useState<
    Record<string, "registered" | "waitlisted" | "cancelled">
  >({});

  const filteredEvents = React.useMemo(() => {
    return events.filter((evt) => {
      if (typeFilter !== "all" && evt.event_type !== typeFilter) return false;

      const latestEnd = evt.shifts.reduce((max, s) => {
        const end = new Date(s.end_time).getTime();
        return end > max ? end : max;
      }, 0);

      const isPast = evt.shifts.length > 0 && latestEnd < nowMs;
      const hasMyRsvp = evt.shifts.some((s) => {
        const status = optimisticStatus[s.id] ?? s.my_rsvp_status;
        return status === "registered" || status === "waitlisted";
      });

      if (tab === "upcoming") return !isPast;
      if (tab === "past") return isPast;
      if (tab === "my_rsvps") return hasMyRsvp;
      return true;
    });
  }, [events, tab, typeFilter, nowMs, optimisticStatus]);

  function handleRsvp(shiftId: string, eventId: string, isFull: boolean) {
    setPendingShiftId(shiftId);
    setOptimisticStatus((prev) => ({
      ...prev,
      [shiftId]: isFull ? "waitlisted" : "registered",
    }));
    startTransition(async () => {
      const res = await rsvpShiftAction(shiftId, eventId);
      if (!res.ok) {
        setOptimisticStatus((prev) => {
          const next = { ...prev };
          delete next[shiftId];
          return next;
        });
      }
      setBanner(res);
      setPendingShiftId(null);
    });
  }

  function handleCancel(shiftId: string, eventId: string) {
    setPendingShiftId(shiftId);
    setOptimisticStatus((prev) => ({ ...prev, [shiftId]: "cancelled" }));
    startTransition(async () => {
      const res = await cancelShiftRsvpAction(shiftId, eventId);
      if (!res.ok) {
        setOptimisticStatus((prev) => {
          const next = { ...prev };
          delete next[shiftId];
          return next;
        });
      }
      setBanner(res);
      setPendingShiftId(null);
    });
  }

  function handleToggleAutoSync() {
    const next = !autoSync;
    setAutoSync(next);
    startTransition(async () => {
      const res = await toggleGcalAutoSyncAction(next);
      if (!res.ok) setAutoSync(!next);
      setBanner(res);
    });
  }

  async function handleCopyFeed(url: string | null, key: "rsvps" | "all") {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedFeedKey(key);
      setTimeout(() => setCopiedFeedKey((curr) => (curr === key ? null : curr)), 2500);
    } catch {
      setBanner({
        ok: false,
        message: "Could not copy automatically. Select and copy the URL manually.",
      });
    }
  }

  const upcomingGroups = React.useMemo(
    () =>
      tab === "upcoming"
        ? groupUpcomingEventsByWindow(filteredEvents, nowMs)
        : null,
    [tab, filteredEvents, nowMs]
  );

  function renderEventArticle(evt: EventWithShifts) {
    return (
      <article key={evt.id} className="py-7 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 font-tech text-xs uppercase tracking-wider">
              <span
                className="border px-2 py-0.5 font-bold"
                style={{
                  borderColor: "var(--brand-ieee-blue)",
                  color: "var(--brand-ieee-blue)",
                }}
              >
                {EVENT_TYPE_LABELS[evt.event_type]}
              </span>
              <span style={{ color: "var(--text-muted)" }}>
                {VISIBILITY_LABELS[evt.visibility]}
              </span>
              <span className="tabular-nums" style={{ color: "var(--text-muted)" }}>
                · {Number(evt.default_credit_value).toFixed(1)} Credit(s)
              </span>
              {!evt.is_published && <StatusLabel tone="pending" label="Draft" />}
            </div>

            <h2 className="font-editorial text-2xl sm:text-3xl font-normal">
              <Link href={`/events/${evt.id}`} className="hover:underline">
                {evt.title}
              </Link>
            </h2>

            {evt.location && (
              <div
                className="flex items-center gap-1.5 text-xs font-medium"
                style={{ color: "var(--text-muted)" }}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{evt.location}</span>
              </div>
            )}

            {evt.description && (
              <p
                className="max-w-3xl text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {evt.description}
              </p>
            )}
          </div>

          <Link
            href={`/events/${evt.id}`}
            className="inline-flex min-h-[44px] shrink-0 self-start items-center whitespace-nowrap border px-4 font-ui text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-surface)]"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--brand-ieee-blue)",
            }}
          >
            Details &amp; Check-In →
          </Link>
        </div>

        {/* Multi-Shift List */}
        <div
          className="divide-y border"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          {evt.shifts.map((shift) => {
            const effectiveStatus =
              optimisticStatus[shift.id] ?? shift.my_rsvp_status;
            const isRegistered = effectiveStatus === "registered";
            const isWaitlisted = effectiveStatus === "waitlisted";
            const isEnded = new Date(shift.end_time).getTime() < nowMs;
            const isFull =
              shift.capacity !== null &&
              shift.registered_count >= shift.capacity;

            const gcalUrl = buildGoogleCalendarUrl({
              uid: shift.id,
              title:
                shift.label !== "Main Session"
                  ? `${evt.title} (${shift.label})`
                  : evt.title,
              location: evt.location,
              description: evt.description,
              startTime: shift.start_time,
              endTime: shift.end_time,
            });

            return (
              <div
                key={shift.id}
                className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">{shift.label}</span>
                    {isRegistered && (
                      <StatusLabel tone="approved" label="Registered" />
                    )}
                    {isWaitlisted && (
                      <StatusLabel tone="pending" label="Waitlisted" />
                    )}
                    {shift.my_attendance_status === "approved" && (
                      <StatusLabel tone="info" label="Credit Approved" />
                    )}
                  </div>

                  <div
                    className="font-tech text-xs tabular-nums"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {formatShiftTimeRange(shift.start_time, shift.end_time)}
                  </div>

                  {shift.capacity !== null ? (
                    <div className="max-w-xs pt-1">
                      <CapacityBar
                        filled={shift.registered_count}
                        capacity={shift.capacity}
                        label={
                          shift.waitlisted_count > 0
                            ? `${shift.registered_count}/${shift.capacity} FULL · ${shift.waitlisted_count} WAITLISTED`
                            : undefined
                        }
                      />
                    </div>
                  ) : (
                    <div
                      className="font-tech text-xs tabular-nums"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {shift.registered_count} registered · Open capacity
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={gcalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-semibold uppercase tracking-wider hover:opacity-80"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>GCal</span>
                  </a>

                  <a
                    href={`/api/calendar/event/${shift.id}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-semibold uppercase tracking-wider hover:opacity-80"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>.ics</span>
                  </a>

                  {isEnded ? (
                    <StatusLabel tone="neutral" label="Shift Ended" />
                  ) : isSignedIn ? (
                    effectiveStatus === "registered" ||
                    effectiveStatus === "waitlisted" ? (
                      <button
                        type="button"
                        disabled={pendingShiftId === shift.id}
                        onClick={() => handleCancel(shift.id, evt.id)}
                        className="inline-flex min-h-[44px] items-center whitespace-nowrap border px-4 font-ui text-xs font-semibold disabled:opacity-50"
                        style={{
                          borderColor: "var(--brand-scarlet)",
                          color: "var(--brand-scarlet)",
                          backgroundColor: "var(--bg-canvas)",
                        }}
                      >
                        {pendingShiftId === shift.id
                          ? "Cancelling..."
                          : "Cancel RSVP"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={pendingShiftId === shift.id}
                        onClick={() => handleRsvp(shift.id, evt.id, isFull)}
                        className="inline-flex min-h-[44px] items-center whitespace-nowrap bg-[#002855] px-4 font-ui text-xs font-semibold text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50 dark:bg-[#FFC72C] dark:text-[#002855] dark:hover:opacity-90"
                      >
                        {pendingShiftId === shift.id
                          ? "Saving..."
                          : isFull
                            ? "Join Waitlist"
                            : "RSVP"}
                      </button>
                    )
                  ) : (
                    <Link
                      href="/login?next=/events"
                      className="inline-flex min-h-[44px] items-center whitespace-nowrap bg-[#002855] px-4 font-ui text-xs font-semibold text-white transition-colors hover:bg-[#001B3A] dark:bg-[#FFC72C] dark:text-[#002855] dark:hover:opacity-90"
                    >
                      Sign In to RSVP
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-6">
      {banner && (
        <ConsoleBanner
          tone={banner.ok ? "success" : "error"}
          message={banner.message}
          action={
            banner.ok && banner.gcalUrl ? (
              <a
                href={banner.gcalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-semibold"
                style={{
                  borderColor: "var(--brand-ieee-blue)",
                  color: "var(--brand-ieee-blue)",
                }}
              >
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add to Google Calendar Now</span>
              </a>
            ) : undefined
          }
          onDismiss={() => setBanner(null)}
        />
      )}

      {/* Sticky Segmented Tabs + Category Filter + Compact Calendar Sync Toolbar (T3.1) */}
      <div
        className="sticky top-[68px] z-20 -mx-4 border-b px-4 pt-1 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10 xl:-mx-14 xl:px-14"
        style={{
          backgroundColor: "color-mix(in srgb, var(--bg-canvas) 96%, transparent)",
          borderColor: "var(--border-rule)",
          backdropFilter: "blur(6px)",
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div
            role="tablist"
            aria-label="Filter events by time"
            className="flex flex-wrap gap-5 sm:gap-6"
          >
            {(
              [
                { key: "upcoming", label: "Upcoming" },
                ...(isSignedIn ? [{ key: "my_rsvps", label: "My RSVPs" }] : []),
                { key: "past", label: "Past Events" },
              ] as Array<{ key: TimeTab; label: string }>
            ).map((item) => {
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => runViewTransition(() => setTab(item.key))}
                  className="tab-underline -mb-px inline-flex min-h-[48px] items-center whitespace-nowrap font-ui text-sm font-semibold"
                  style={{
                    color: active ? "var(--text-primary)" : "var(--text-muted)",
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pb-2.5">
            <select
              aria-label="Filter by event category"
              value={typeFilter}
              onChange={(e) =>
                runViewTransition(() => setTypeFilter(e.target.value))
              }
              className="min-h-[44px] w-full cursor-pointer select-clean border py-2.5 pl-3 pr-10 font-ui text-sm font-medium leading-tight sm:w-auto"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            >
              <option value="all">All Categories</option>
              {(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((key) => (
                <option key={key} value={key}>
                  {EVENT_TYPE_LABELS[key]}
                </option>
              ))}
            </select>

            {isSignedIn && rsvpsFeedUrl && gcalSubscribeUrl ? (
              <button
                type="button"
                aria-expanded={syncPanelOpen}
                onClick={() => setSyncPanelOpen((prev) => !prev)}
                className="inline-flex min-h-[44px] items-center gap-2 border px-3 font-tech text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-surface)]"
                style={{
                  borderColor: autoSync
                    ? "var(--status-approved)"
                    : "var(--border-rule)",
                  backgroundColor: autoSync
                    ? "color-mix(in srgb, var(--status-approved) 10%, var(--bg-canvas))"
                    : "var(--bg-canvas)",
                  color: autoSync
                    ? "var(--status-approved)"
                    : "var(--text-secondary)",
                }}
              >
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Calendar Sync: {autoSync ? "On ✓" : "Off"}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                    syncPanelOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
            ) : !isSignedIn ? (
              <Link
                href="/login?next=/events"
                className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-surface)]"
                style={{
                  borderColor: "var(--border-rule)",
                  color: "var(--brand-ieee-blue)",
                }}
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In to Sync</span>
              </Link>
            ) : null}

            {canCreate && (
              <Link
                href="/admin/events"
                className="inline-flex min-h-[44px] items-center whitespace-nowrap bg-[#002855] px-4 font-ui text-sm font-semibold text-white transition-colors hover:bg-[#001B3A] dark:bg-[#FFC72C] dark:text-[#002855] dark:hover:opacity-90"
              >
                + Create Event
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Expandable Google Calendar & iCal Auto-Sync Panel (on-demand so events stay above the fold) */}
      {isSignedIn && rsvpsFeedUrl && gcalSubscribeUrl && syncPanelOpen && (
        <div
          className="border border-l-4 p-5 space-y-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-rule)",
            borderLeftColor: "var(--brand-gold)",
          }}
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
                <Calendar className="h-4 w-4" aria-hidden="true" />
                <span>Google Calendar · Auto-Sync My RSVPs</span>
              </div>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Turn on auto-sync and click <strong>Link Google Calendar</strong>{" "}
                once — every event you sign up for will automatically appear on
                your calendar (and clear if you cancel).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={autoSync}
                disabled={isPending}
                onClick={handleToggleAutoSync}
                className="inline-flex min-h-[44px] items-center gap-2.5 border px-3.5 font-tech text-xs font-bold uppercase tracking-wider transition-colors"
                style={{
                  borderColor: autoSync
                    ? "var(--status-approved)"
                    : "var(--border-rule)",
                  backgroundColor: autoSync
                    ? "color-mix(in srgb, var(--status-approved) 12%, transparent)"
                    : "var(--bg-canvas)",
                  color: autoSync
                    ? "var(--status-approved)"
                    : "var(--text-secondary)",
                }}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 rounded-none"
                  style={{
                    backgroundColor: autoSync
                      ? "var(--status-approved)"
                      : "var(--text-muted)",
                  }}
                />
                <span>Auto-Sync: {autoSync ? "On" : "Off"}</span>
              </button>

              <a
                href={gcalSubscribeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap bg-[#002855] px-4 font-ui text-xs font-semibold text-white transition-colors hover:bg-[#001B3A] dark:bg-[#FFC72C] dark:text-[#002855] dark:hover:opacity-90"
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                <span>Link Google Calendar</span>
              </a>

              <button
                type="button"
                onClick={() => setShowAdvancedFeed((prev) => !prev)}
                className="inline-flex min-h-[44px] items-center px-2 font-tech text-xs font-semibold uppercase underline"
                style={{ color: "var(--text-muted)" }}
              >
                {showAdvancedFeed ? "Hide iCal URLs" : "Apple / Outlook iCal"}
              </button>
            </div>
          </div>

          {showAdvancedFeed && (
            <div
              className="grid gap-3 border-t pt-4 sm:grid-cols-2"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div className="space-y-1.5">
                <div className="font-tech text-xs font-bold uppercase tracking-wider">
                  My RSVPs Only (.ics)
                </div>
                <div className="flex items-center gap-2">
                  <code
                    className="min-w-0 flex-1 truncate border px-2.5 py-2.5 font-tech text-xs"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  >
                    {rsvpsFeedUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyFeed(rsvpsFeedUrl, "rsvps")}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 border px-3 font-ui text-xs font-semibold transition-colors hover:bg-[var(--bg-canvas)]"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    {copiedFeedKey === "rsvps" ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedFeedKey === "rsvps" ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-tech text-xs font-bold uppercase tracking-wider">
                  All Chapter Events (.ics)
                </div>
                <div className="flex items-center gap-2">
                  <code
                    className="min-w-0 flex-1 truncate border px-2.5 py-2.5 font-tech text-xs"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  >
                    {allEventsFeedUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyFeed(allEventsFeedUrl, "all")}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 border px-3 font-ui text-xs font-semibold transition-colors hover:bg-[var(--bg-canvas)]"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    {copiedFeedKey === "all" ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedFeedKey === "all" ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Hairline Event Ledger (Grouped Today / This Week / Later for Upcoming) */}
      {filteredEvents.length === 0 ? (
        <EmptyState
          title={
            tab === "my_rsvps"
              ? "No active RSVPs yet"
              : "No events are posted in this view yet"
          }
          description={
            typeFilter !== "all"
              ? `No ${EVENT_TYPE_LABELS[typeFilter as EventType] ?? typeFilter} events match the current tab.`
              : "Check electing requirements or visit IEEE-HKN Advising & Peer Tutoring for upcoming sessions."
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              {typeFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => runViewTransition(() => setTypeFilter("all"))}
                  className="inline-flex min-h-[44px] items-center bg-[#002855] px-4 font-ui text-sm font-semibold text-white transition-colors hover:bg-[#001B3A]"
                >
                  Show All Categories
                </button>
              )}
              <Link
                href="/requirements?tab=electing"
                className="inline-flex min-h-[44px] items-center border px-4 font-ui text-sm font-semibold hover:bg-[var(--bg-surface)]"
                style={{ borderColor: "var(--border-rule)" }}
              >
                Electing Requirements
              </Link>
              <Link
                href="/tutoring"
                className="inline-flex min-h-[44px] items-center border px-4 font-ui text-sm font-semibold hover:bg-[var(--bg-surface)]"
                style={{ borderColor: "var(--border-rule)" }}
              >
                IEEE-HKN Advising &amp; Peer Tutoring
              </Link>
            </div>
          }
        />
      ) : upcomingGroups && upcomingGroups.length > 0 ? (
        <div className="space-y-8">
          {upcomingGroups.map((group) => (
            <section key={group.key} className="space-y-2">
              <div
                className="flex items-center justify-between border-b pb-1.5"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <h2
                  className="font-tech text-xs font-bold uppercase tracking-widest tabular-nums"
                  style={{
                    color:
                      group.key === "today"
                        ? "var(--brand-gold-ink)"
                        : "var(--brand-ieee-blue)",
                  }}
                >
                  {group.label} ({group.events.length})
                </h2>
              </div>
              <div
                className="divide-y border-b"
                style={{ borderColor: "var(--border-rule)" }}
              >
                {group.events.map((evt) => renderEventArticle(evt))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div
          className="divide-y border-b"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {filteredEvents.map((evt) => renderEventArticle(evt))}
        </div>
      )}
    </div>
  );
}
