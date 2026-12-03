"use client";

import * as React from "react";
import Link from "next/link";
import {
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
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
} from "@/app/events/actions";

interface EventsCatalogClientProps {
  events: EventWithShifts[];
  isSignedIn: boolean;
  calendarFeedToken: string | null;
  canCreate: boolean;
}

type TimeTab = "upcoming" | "my_rsvps" | "past";

export function EventsCatalogClient({
  events,
  isSignedIn,
  calendarFeedToken,
  canCreate,
}: EventsCatalogClientProps) {
  const [tab, setTab] = React.useState<TimeTab>("upcoming");
  const [typeFilter, setTypeFilter] = React.useState<string>("all");
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [copiedFeed, setCopiedFeed] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const [origin, setOrigin] = React.useState("");
  React.useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const feedUrl = calendarFeedToken
    ? `${origin}/api/calendar/feed/${calendarFeedToken}.ics`
    : null;

  const nowMs = Date.now();

  const filteredEvents = React.useMemo(() => {
    return events.filter((evt) => {
      if (typeFilter !== "all" && evt.event_type !== typeFilter) return false;

      const latestEnd = evt.shifts.reduce((max, s) => {
        const end = new Date(s.end_time).getTime();
        return end > max ? end : max;
      }, 0);

      const isPast = evt.shifts.length > 0 && latestEnd < nowMs;
      const hasMyRsvp = evt.shifts.some(
        (s) => s.my_rsvp_status === "registered" || s.my_rsvp_status === "waitlisted"
      );

      if (tab === "upcoming") return !isPast;
      if (tab === "past") return isPast;
      if (tab === "my_rsvps") return hasMyRsvp;
      return true;
    });
  }, [events, tab, typeFilter, nowMs]);

  function handleRsvp(shiftId: string, eventId: string) {
    startTransition(async () => {
      const res = await rsvpShiftAction(shiftId, eventId);
      setBanner(res);
    });
  }

  function handleCancel(shiftId: string, eventId: string) {
    startTransition(async () => {
      const res = await cancelShiftRsvpAction(shiftId, eventId);
      setBanner(res);
    });
  }

  async function handleCopyFeed() {
    if (!feedUrl) return;
    try {
      await navigator.clipboard.writeText(feedUrl);
      setCopiedFeed(true);
      setTimeout(() => setCopiedFeed(false), 2500);
    } catch {
      setBanner({
        ok: false,
        message: "Could not copy automatically. Select and copy the URL manually.",
      });
    }
  }

  return (
    <div className="space-y-8">
      {/* Personal Subscribable iCal Feed Panel */}
      {isSignedIn && feedUrl && (
        <div
          className="flex flex-col gap-4 border-l-4 p-5 lg:flex-row lg:items-center lg:justify-between"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--brand-gold)",
          }}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
              <Calendar className="h-4 w-4" aria-hidden="true" />
              <span>Personal Subscribable Calendar Feed (iCal / Google Calendar)</span>
            </div>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Subscribe once in Google Calendar, Apple Calendar, or Outlook to
              keep your RSVPs and chapter events automatically synced.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <code
              className="w-full sm:max-w-xs truncate border px-3 py-2 font-tech text-[11px]"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            >
              {feedUrl}
            </code>
            <button
              type="button"
              onClick={handleCopyFeed}
              className="inline-flex min-h-[44px] items-center gap-2 px-4 font-ui text-xs font-bold uppercase tracking-wider text-white"
              style={{
                backgroundColor: "#002855",
                borderBottom: "3px solid #FFC72C",
              }}
            >
              {copiedFeed ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy Feed URL</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {banner && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 border-l-4 px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: banner.ok
              ? "var(--status-approved)"
              : "var(--brand-scarlet)",
          }}
        >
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
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="font-tech text-xs font-bold uppercase underline"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Segmented Tabs + Type Filter + Create CTA */}
      <div
        className="flex flex-col gap-4 border-b pb-3 sm:flex-row sm:items-end sm:justify-between"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <div
          role="tablist"
          aria-label="Filter events by time"
          className="flex flex-wrap gap-6"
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
                className="-mb-[13px] inline-flex min-h-[48px] items-center border-b-2 font-ui text-xs font-bold uppercase tracking-wider transition-colors"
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

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by event category"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="min-h-[44px] border px-3 text-xs font-medium"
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

          {canCreate && (
            <Link
              href="/admin/events"
              className="inline-flex min-h-[44px] items-center px-4 font-ui text-xs font-bold uppercase tracking-wider text-white"
              style={{
                backgroundColor: "#002855",
                borderBottom: "3px solid #FFC72C",
              }}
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
                  <span style={{ color: "var(--text-muted)" }}>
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
                className="inline-flex min-h-[44px] shrink-0 items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider hover:opacity-80"
                style={{
                  borderColor: "var(--border-rule)",
                  color: "var(--brand-ieee-blue)",
                }}
              >
                Details & Check-In →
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
                const isRegistered = shift.my_rsvp_status === "registered";
                const isWaitlisted = shift.my_rsvp_status === "waitlisted";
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
                        className="font-tech text-xs"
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
                          className="font-tech text-xs"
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

                      {isSignedIn ? (
                        isRegistered || isWaitlisted ? (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleCancel(shift.id, evt.id)}
                            className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                            style={{
                              borderColor: "var(--brand-scarlet)",
                              color: "var(--brand-scarlet)",
                              backgroundColor: "var(--bg-canvas)",
                            }}
                          >
                            Cancel RSVP
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleRsvp(shift.id, evt.id)}
                            className="inline-flex min-h-[44px] items-center px-4 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
                            style={{
                              backgroundColor: "#002855",
                              borderBottom: "3px solid #FFC72C",
                            }}
                          >
                            {isFull ? "Join Waitlist" : "RSVP"}
                          </button>
                        )
                      ) : (
                        <Link
                          href="/login?next=/events"
                          className="inline-flex min-h-[44px] items-center px-4 font-ui text-xs font-bold uppercase tracking-wider text-white"
                          style={{
                            backgroundColor: "#002855",
                            borderBottom: "3px solid #FFC72C",
                          }}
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
          <div
            className="py-12 text-center text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            {tab === "my_rsvps"
              ? "You have not RSVPed to any shifts yet."
              : "No events found in this view."}
          </div>
        )}
      </div>
    </div>
  );
}
