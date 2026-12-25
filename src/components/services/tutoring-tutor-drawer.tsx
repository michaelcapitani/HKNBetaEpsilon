"use client";

import * as React from "react";
import { ExternalLink, X } from "lucide-react";
import {
  deriveClassStanding,
  formatDegreeAndMajor,
  type PublicTutorInfo,
} from "@/lib/events/tutoring-shared";

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

function DrawerChip({
  children,
  highlight,
}: {
  children: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <span
      className="border px-2 py-0.5 font-tech text-xs font-semibold"
      style={{
        borderColor: highlight ? "var(--brand-gold)" : "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
        color: "var(--brand-ieee-blue)",
      }}
    >
      {children}
    </span>
  );
}

/**
 * Native HTML <dialog class="hkn-drawer"> slide-over for full tutor profile (T3.1).
 * Replaces 3-level nested accordions with a clean, focus-trapped, Escape-dismissible drawer.
 */
export function TutorProfileDrawer({
  tutor,
  activeCourse,
  activeTopic,
  onClose,
  onSignUpWith,
}: {
  tutor: PublicTutorInfo | null;
  activeCourse: string;
  activeTopic: string;
  onClose: () => void;
  onSignUpWith: (name: string) => void;
}) {
  const dialogRef = React.useRef<HTMLDialogElement | null>(null);
  const closeBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const pointerDownBackdropRef = React.useRef(false);
  const titleId = React.useId();

  React.useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (tutor) {
      if (!el.open) {
        if (typeof el.showModal === "function") el.showModal();
        else el.setAttribute("open", "");
      }
      closeBtnRef.current?.focus();
    } else if (el.open) {
      el.close();
    }
  }, [tutor]);

  if (!tutor) {
    return <dialog ref={dialogRef} className="hkn-drawer" aria-hidden="true" />;
  }

  const degree = formatDegreeAndMajor(tutor.academic_stage, tutor.major);
  const standing = tutor.academic_stage
    ? deriveClassStanding(tutor.academic_stage, tutor.grad_term)
    : null;
  const standingLine = [standing, tutor.grad_term].filter(Boolean).join(" · ");
  const links = [
    { label: "LinkedIn", href: tutor.linkedin_url },
    { label: "GitHub", href: tutor.github_url },
    { label: "Website", href: tutor.website_url },
  ].filter((l): l is { label: string; href: string } => Boolean(l.href));

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="hkn-drawer"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => {
        pointerDownBackdropRef.current = e.target === dialogRef.current;
      }}
      onClick={(e) => {
        if (
          pointerDownBackdropRef.current &&
          e.target === dialogRef.current
        ) {
          onClose();
        }
        pointerDownBackdropRef.current = false;
      }}
    >
      <div className="flex h-full flex-col">
        {/* Sticky Drawer Header */}
        <div
          className="flex items-start justify-between gap-3 border-b p-5"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            {tutor.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={tutor.avatar_url}
                alt=""
                width={52}
                height={52}
                referrerPolicy="no-referrer"
                className="h-[52px] w-[52px] shrink-0 border object-cover"
                style={{ borderColor: "var(--border-rule)" }}
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-[52px] w-[52px] shrink-0 items-center justify-center bg-[#002855] font-tech text-sm font-bold text-[#FFC72C]"
              >
                {getInitials(tutor.full_name)}
              </div>
            )}
            <div className="min-w-0">
              <div
                className="font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                IEEE-HKN Advisor &amp; Tutor
              </div>
              <h2
                id={titleId}
                className="font-editorial text-2xl font-normal leading-tight"
              >
                {tutor.full_name}
              </h2>
              {degree && (
                <p
                  className="text-xs mt-0.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {degree}
                </p>
              )}
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close tutor profile"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center border transition-colors hover:bg-[var(--bg-canvas)]"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Profile Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-6">
          {standingLine && (
            <div
              className="border-l-2 pl-3 text-xs font-medium"
              style={{ borderColor: "var(--brand-gold)" }}
            >
              <span style={{ color: "var(--text-muted)" }}>Standing: </span>
              <span>{standingLine}</span>
            </div>
          )}

          {tutor.bio && (
            <div className="space-y-1.5">
              <h3
                className="font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                About
              </h3>
              <p
                className="whitespace-pre-line text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {tutor.bio}
              </p>
            </div>
          )}

          {tutor.contact_topics.length > 0 && (
            <div className="space-y-2">
              <h3
                className="font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Ask Me About
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {tutor.contact_topics.map((t) => (
                  <DrawerChip key={t} highlight={t === activeTopic}>
                    {t}
                  </DrawerChip>
                ))}
              </div>
            </div>
          )}

          {tutor.interests.length > 0 && (
            <div className="space-y-2">
              <h3
                className="font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Interests
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {tutor.interests.map((item) => (
                  <DrawerChip key={item}>{item}</DrawerChip>
                ))}
              </div>
            </div>
          )}

          {(tutor.eecs_courses_taken.length > 0 ||
            tutor.eecs_special_topics.length > 0 ||
            tutor.non_eecs_courses.length > 0) && (
            <div className="space-y-3">
              <h3
                className="font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Courses Taken
              </h3>

              {tutor.eecs_courses_taken.length > 0 && (
                <div className="space-y-1.5">
                  <div
                    className="font-tech text-xs uppercase"
                    style={{ color: "var(--text-muted)" }}
                  >
                    EECS
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {tutor.eecs_courses_taken.map((c) => (
                      <DrawerChip
                        key={c}
                        highlight={
                          activeCourse !== "all" && c.startsWith(activeCourse)
                        }
                      >
                        {c}
                      </DrawerChip>
                    ))}
                  </div>
                </div>
              )}

              {tutor.eecs_special_topics.length > 0 && (
                <div className="space-y-1.5">
                  <div
                    className="font-tech text-xs uppercase"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Special Topics
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {tutor.eecs_special_topics.map((s) => {
                      const label = `${s.code}: ${s.topic}`;
                      return (
                        <DrawerChip
                          key={label}
                          highlight={
                            activeCourse !== "all" &&
                            label.startsWith(activeCourse)
                          }
                        >
                          {label}
                        </DrawerChip>
                      );
                    })}
                  </div>
                </div>
              )}

              {tutor.non_eecs_courses.length > 0 && (
                <div className="space-y-1.5">
                  <div
                    className="font-tech text-xs uppercase"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Non-EECS
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {tutor.non_eecs_courses.map((c) => (
                      <DrawerChip
                        key={c}
                        highlight={
                          activeCourse !== "all" && c.startsWith(activeCourse)
                        }
                      >
                        {c}
                      </DrawerChip>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {links.length > 0 && (
            <div className="flex flex-wrap gap-4 border-t pt-4" style={{ borderColor: "var(--border-rule)" }}>
              {links.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 font-ui text-xs font-bold uppercase tracking-wider hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  <span>{l.label}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Drawer Footer Action */}
        <div
          className="border-t p-4"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <button
            type="button"
            onClick={() => {
              const name = tutor.full_name;
              onClose();
              onSignUpWith(name);
            }}
            className="inline-flex min-h-[44px] w-full items-center justify-center bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] dark:bg-[#FFC72C] dark:text-[#002855]"
          >
            Sign Up to Talk With {firstName(tutor.full_name)} →
          </button>
        </div>
      </div>
    </dialog>
  );
}
