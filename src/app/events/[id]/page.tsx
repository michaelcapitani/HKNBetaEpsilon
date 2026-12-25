import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canApproveEvent, isHknMember } from "@/lib/auth/policy";
import {
  EVENT_TYPE_LABELS,
  VISIBILITY_LABELS,
  type EventRegistrationWithProfile,
} from "@/lib/events/types";
import { getVisibleEventById } from "@/lib/events/queries";
import { EventDetailClient } from "@/components/events/event-detail-client";
import { buildEventJsonLd } from "@/lib/seo/site-url";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const profile = await getCurrentProfile();
  const event = await getVisibleEventById(id, profile?.id ?? null);

  if (!event) {
    return {
      title: "Event",
      robots: { index: false, follow: false },
    };
  }

  const isPublic = event.visibility === "public";
  const description = event.description
    ? event.description.replace(/\s+/g, " ").trim().slice(0, 160)
    : `IEEE-HKN Beta Epsilon ${EVENT_TYPE_LABELS[event.event_type]} event at the University of Michigan.`;

  return {
    title: event.title,
    description,
    ...(isPublic
      ? {
          alternates: { canonical: `/events/${event.id}` },
          openGraph: {
            title: event.title,
            description,
            url: `/events/${event.id}`,
          },
        }
      : {
          robots: { index: false, follow: false },
        }),
  };
}

function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

export default async function EventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ shift?: string; checkin?: string }>;
}) {
  const { id } = await params;
  const { shift, checkin } = await searchParams;
  const profile = await getCurrentProfile();
  const event = await getVisibleEventById(id, profile?.id ?? null);

  if (!event) {
    notFound();
  }

  const canApprove = canApproveEvent(profile, event.created_by);
  let registrations: EventRegistrationWithProfile[] = [];
  const shiftSecrets: Record<string, string> = {};

  if (canApprove) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const [{ data }, { data: secretRows }] = await Promise.all([
        supabase
          .from("event_registrations")
          .select(
            "id, event_id, shift_id, profile_id, rsvp_status, attendance_status, is_walkin, credits_awarded, approved_by, approved_at, notes, created_at, profile:profiles!event_registrations_profile_id_fkey(id, full_name, email, uniqname, membership_status)"
          )
          .eq("event_id", event.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("event_shift_secrets")
          .select("shift_id, checkin_code")
          .eq("event_id", event.id),
      ]);

      for (const s of secretRows ?? []) {
        shiftSecrets[String(s.shift_id)] = String(s.checkin_code);
      }

      registrations = ((data ?? []) as unknown as Array<
        Omit<EventRegistrationWithProfile, "profile"> & {
          profile:
            | EventRegistrationWithProfile["profile"]
            | Array<NonNullable<EventRegistrationWithProfile["profile"]>>;
        }
      >).map((row) => ({
        ...row,
        profile: Array.isArray(row.profile)
          ? (row.profile[0] ?? null)
          : row.profile,
      }));
    }
  }

  interface StudentSignupRow {
    id: string;
    shift_id: string;
    student_name: string;
    student_email: string;
    preferred_advisor_name: string | null;
    course_or_topic: string | null;
    notes: string | null;
    created_at: string;
  }
  let studentSignups: StudentSignupRow[] = [];
  if (event.event_type === "tutoring" && isHknMember(profile)) {
    const supabase = await createServerSupabaseClient();
    const shiftIds = event.shifts.map((sh) => sh.id);
    if (supabase && shiftIds.length > 0) {
      const { data } = await supabase
        .from("tutoring_student_signups")
        .select(
          "id, shift_id, student_name, student_email, preferred_advisor_name, course_or_topic, notes, created_at"
        )
        .in("shift_id", shiftIds)
        .order("created_at", { ascending: true });
      studentSignups = (data ?? []) as StudentSignupRow[];
    }
  }

  const eventJsonLd =
    event.visibility === "public" ? buildEventJsonLd(event) : null;

  return (
    <div>
      {eventJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(eventJsonLd) }}
        />
      )}
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-3">
          <Link
            href="/events"
            className="inline-flex min-h-[44px] items-center font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C] hover:underline"
          >
            ← Back to Events
          </Link>

          <div className="flex flex-wrap items-center gap-2 font-tech text-xs uppercase tracking-wider text-slate-300">
            <span className="border border-white/30 px-2 py-0.5 text-white">
              {EVENT_TYPE_LABELS[event.event_type]}
            </span>
            <span>{VISIBILITY_LABELS[event.visibility]}</span>
            <span className="tabular-nums">
              · {Number(event.default_credit_value).toFixed(1)} Credit(s)
            </span>
          </div>

          <h1 className="font-editorial text-3xl sm:text-4xl font-normal text-balance">
            {event.title}
          </h1>

          {event.location && (
            <div className="flex items-center gap-1.5 text-sm text-slate-200">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{event.location}</span>
            </div>
          )}

          {event.description && (
            <p className="max-w-[75ch] text-sm leading-relaxed text-slate-200">
              {event.description}
            </p>
          )}
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10">
        <EventDetailClient
          event={event}
          registrations={registrations}
          shiftSecrets={shiftSecrets}
          isSignedIn={Boolean(profile)}
          canApprove={canApprove}
          initialShiftId={shift}
          initialCheckinCode={checkin}
        />

        {event.event_type === "tutoring" && isHknMember(profile) && (
          <section
            className="mt-10 border p-5 space-y-4"
            style={{ borderColor: "var(--border-rule)", backgroundColor: "var(--bg-surface)" }}
            aria-labelledby="student-signups-heading"
          >
            <div>
              <h2
                id="student-signups-heading"
                className="font-editorial text-2xl font-normal"
              >
                Student Sign-ups
              </h2>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                Students who signed up to attend. Visible to IEEE-HKN members only — please
                keep their contact details private.
              </p>
            </div>
            {event.shifts.map((sh) => {
              const rows = studentSignups.filter((r) => r.shift_id === sh.id);
              return (
                <div key={sh.id} className="space-y-2">
                  <h3 className="font-tech text-xs font-bold uppercase tracking-wider tabular-nums">
                    {sh.label || "Shift"} ·{" "}
                    {new Date(sh.start_time).toLocaleString("en-US", {
                      timeZone: "America/Detroit",
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}{" "}
                    · {rows.length} student{rows.length === 1 ? "" : "s"}
                  </h3>
                  {rows.length === 0 ? (
                    <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                      No student sign-ups yet.
                    </p>
                  ) : (
                    <ul
                      className="divide-y border-t border-b"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      {rows.map((r) => (
                        <li
                          key={r.id}
                          className="py-3 text-sm space-y-0.5"
                          style={{ borderColor: "var(--border-rule)" }}
                        >
                          <div className="font-semibold">
                            {r.student_name}{" "}
                            <a
                              href={`mailto:${r.student_email}`}
                              className="font-normal underline"
                            >
                              {r.student_email}
                            </a>
                          </div>
                          {(r.course_or_topic || r.preferred_advisor_name) && (
                            <div style={{ color: "var(--text-muted)" }}>
                              {r.course_or_topic && <>Topic: {r.course_or_topic}</>}
                              {r.course_or_topic && r.preferred_advisor_name && " · "}
                              {r.preferred_advisor_name && (
                                <>Wants to talk with: {r.preferred_advisor_name}</>
                              )}
                            </div>
                          )}
                          {r.notes && <div className="whitespace-pre-wrap">{r.notes}</div>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </section>
        )}
      </div>
    </div>
  );
}
