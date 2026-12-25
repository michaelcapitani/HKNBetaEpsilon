"use client";

import * as React from "react";
import Link from "next/link";
import {
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  MapPin,
  XCircle,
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
import {
  cancelShiftRsvpAction,
  rsvpShiftAction,
  toggleGcalAutoSyncAction,
} from "@/app/events/actions";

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

  return (
    <div className="space-y-8">
      {/* Simplified Google Calendar RSVP Auto-Sync Panel */}
      {isSignedIn && rsvpsFeedUrl && gcalSubscribeUrl ? (
        <div
          className="border-l-4 p-5 space-y-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--brand-gold)",
          }}
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
                <Calendar className="h-4 w-4" aria-hidden="true" />
                <span>Google Calendar · Auto-Sync My RSVPs</span>
              </div>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Turn on auto-sync and click{" "}
                <strong>Link Google Calendar</strong> once — every event you
                sign up for will automatically appear on your calendar (and
                clear if you cancel).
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
      ) : !isSignedIn ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-l-4 px-4 py-3 text-xs"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--brand-ieee-blue)",
          }}
        >
          <span style={{ color: "var(--text-secondary)" }}>
            Sign in with your <code>@umich.edu</code> account to RSVP to shifts
            and auto-sync your schedule to Google Calendar or Apple/Outlook iCal.
          </span>
          <Link
            href="/login?next=/events"
            className="inline-flex min-h-[44px] items-center font-ui text-xs font-bold uppercase tracking-wider hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Sign In to Sync →
          </Link>
        </div>
      ) : null}

      {banner && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 border-l-4 px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: banner.ok
              ? "var(--status-approved)"
              : "var(--brand-scarlet)",
          }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              {banner.ok ? (
                <CheckCircle2
                  className="h-4 w-4 shrink-0"
                  style={{ color: "var(--status-approved)" }}
                  aria-hidden="true"
                />
              ) : (
                <XCircle
                  className="h-4 w-4 shrink-0"
                  style={{ color: "var(--brand-scarlet)" }}
                  aria-hidden="true"
                />
              )}
              <span>{banner.message}</span>
            </div>
            {banner.ok && banner.gcalUrl && (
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
            )}
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="inline-flex min-h-[44px] items-center px-2 font-tech text-xs font-bold uppercase underline"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Segmented Tabs + Type Filter + Create CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:border-b" style={{ borderColor: "var(--border-rule)" }}>
        <div
          role="tablist"
          aria-label="Filter events by time"
          className="flex flex-wrap gap-5 border-b sm:gap-6 sm:border-b-0"
          style={{ borderColor: "var(--border-rule)" }}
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
                onClick={() => setTab(item.key)}
                className="-mb-px inline-flex min-h-[48px] items-center whitespace-nowrap border-b-2 font-ui text-sm font-semibold transition-colors"
                style={{
                  borderColor: active ? "var(--brand-gold)" : "transparent",
                  color: active ? "var(--text-primary)" : "var(--text-muted)",
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:pb-2.5">
          <div className="relative w-full sm:w-auto">
            <select
              aria-label="Filter by event category"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="min-h-[44px] w-full cursor-pointer appearance-none border py-2.5 pl-3 pr-10 font-ui text-sm font-medium leading-tight sm:w-auto"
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
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            />
          </div>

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

      {/* Hairline Event Ledger */}
      <div
        className="divide-y border-b"
        style={{ borderColor: "var(--border-rule)" }}
      >
        {filteredEvents.map((evt) => (
          <article key={evt.id} className="py-8 space-y-5">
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
                  {!evt.is_published && (
                    <StatusLabel tone="pending" label="Draft" />
                  )}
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
                        <span className="font-semibold text-sm">
                          {shift.label}
                        </span>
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
        ))}

        {filteredEvents.length === 0 && (
          <div className="py-12 text-center space-y-4">
            <p className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
              {tab === "my_rsvps"
                ? "You have not RSVPed to any shifts yet."
                : "No events are posted in this view yet."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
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
          </div>
        )}
      </div>
    </div>
  );
}
