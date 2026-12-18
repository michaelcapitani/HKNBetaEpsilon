"use client";

import * as React from "react";
import Link from "next/link";
import { HairlineSection, ResponsiveLedger } from "@/components/ui/hairline-section";
import { StatusLabel } from "@/components/ui/status-label";
import { DisclosureRow } from "@/components/ui/disclosure-row";
import { useAuthProfile } from "@/components/providers/auth-profile-provider";
import { isHknMember } from "@/lib/auth/policy";
import type { RequirementCategory } from "@/lib/cms/types";

export type RequirementsTabKey = "invitation" | "electing" | "active";
export type ElecteeSubtrack = "undergrad" | "grad";

interface RequirementsHubClientProps {
  initialTab: RequirementsTabKey;
  semesterName: string;
  undergradCategories: RequirementCategory[];
  gradCategories: RequirementCategory[];
  activeCategories: RequirementCategory[];
  invitationHtml: React.ReactNode;
  electingNotesHtml: React.ReactNode;
  activeNotesHtml: React.ReactNode;
}

const TABS: Array<{ key: RequirementsTabKey; step: string; label: string }> = [
  { key: "invitation", step: "01", label: "Invitation" },
  { key: "electing", step: "02", label: "Electing" },
  { key: "active", step: "03", label: "Active Member" },
];

function formatTargetUnit(value: number, unit: string): string {
  const trimmed = unit.trim();
  if (value === 1 && trimmed.endsWith("s") && trimmed.length > 1) {
    return `${value} ${trimmed.slice(0, -1)}`;
  }
  return `${value} ${trimmed}`;
}

function summarizeTrack(categories: RequirementCategory[]) {
  let hours = 0;
  let events = 0;
  for (const cat of categories) {
    if (cat.unit === "hours") hours += cat.target_value;
    else if (cat.unit === "events") events += cat.target_value;
  }
  return {
    hours,
    events,
    categoryCount: categories.length,
  };
}

export function RequirementsHubClient({
  initialTab,
  semesterName,
  undergradCategories,
  gradCategories,
  activeCategories,
  invitationHtml,
  electingNotesHtml,
  activeNotesHtml,
}: RequirementsHubClientProps) {
  const { profile, loaded } = useAuthProfile();
  const showSignInCta = loaded && !profile;
  const showProgressLink = loaded && isHknMember(profile);
  const [tab, setTab] = React.useState<RequirementsTabKey>(initialTab);
  const [electeeTrack, setElecteeTrack] =
    React.useState<ElecteeSubtrack>("undergrad");

  const selectTab = React.useCallback((next: RequirementsTabKey) => {
    setTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", next);
      window.history.replaceState(null, "", url.toString());
    }
  }, []);

  const currentElecteeCategories =
    electeeTrack === "undergrad" ? undergradCategories : gradCategories;
  const electeeSummary = React.useMemo(
    () => summarizeTrack(currentElecteeCategories),
    [currentElecteeCategories]
  );
  const activeSummary = React.useMemo(
    () => summarizeTrack(activeCategories),
    [activeCategories]
  );

  return (
    <div>
      {/* Unified Stage Tabs */}
      <div
        className="border-b"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div
          role="tablist"
          aria-label="Membership requirement stages"
          className="mx-auto flex w-full flex-wrap gap-2 px-4 sm:gap-6 sm:px-6 lg:px-10 xl:px-14"
        >
          {TABS.map((item) => {
            const isActive = tab === item.key;
            return (
              <button
                key={item.key}
                id={`req-tab-${item.key}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`req-panel-${item.key}`}
                onClick={() => selectTab(item.key)}
                className="-mb-px inline-flex min-h-[48px] items-center gap-2 border-b-2 px-2 font-ui text-sm font-semibold transition-colors hover:opacity-80 sm:px-0"
                style={{
                  borderColor: isActive ? "var(--brand-gold)" : "transparent",
                  color: isActive ? "var(--text-primary)" : "var(--text-muted)",
                }}
              >
                <span
                  className="font-tech text-xs font-bold tabular-nums"
                  style={{
                    color: isActive
                      ? "var(--brand-ieee-blue)"
                      : "var(--text-muted)",
                  }}
                >
                  {item.step}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Stage 01: Invitation */}
      {tab === "invitation" && (
        <div
          id="req-panel-invitation"
          role="tabpanel"
          aria-labelledby="req-tab-invitation"
          className="stream-reveal"
        >
          <HairlineSection
            eyebrow="Stage 01 · Academic Standing"
            eyebrowTone="blue"
            title="Invitation Thresholds"
            action={
              <button
                type="button"
                onClick={() => selectTab("electing")}
                className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                Next: Electing Targets →
              </button>
            }
          >
            <div className="space-y-8">
              <div
                className="grid divide-y border md:grid-cols-3 md:divide-x md:divide-y-0"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <div className="p-5 space-y-1" style={{ borderColor: "var(--border-rule)" }}>
                  <div
                    className="font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    Juniors · EE / CE / CS
                  </div>
                  <div className="font-editorial text-2xl">Top 25%</div>
                  <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    Top quarter of junior class by CoE / LSA standing.
                  </p>
                </div>

                <div className="p-5 space-y-1" style={{ borderColor: "var(--border-rule)" }}>
                  <div
                    className="font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--brand-gold-ink)" }}
                  >
                    Seniors · EE / CE / CS
                  </div>
                  <div className="font-editorial text-2xl">Top 33%</div>
                  <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    Top third of senior class by CoE / LSA standing.
                  </p>
                </div>

                <div className="p-5 space-y-1" style={{ borderColor: "var(--border-rule)" }}>
                  <div
                    className="font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--brand-scarlet)" }}
                  >
                    Graduate · ECE / CSE
                  </div>
                  <div className="font-editorial text-2xl">Strong Standing</div>
                  <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    Eligible graduate standing in Michigan ECE or CSE.
                  </p>
                </div>
              </div>

              <div className="grid gap-8 lg:grid-cols-12">
                <div className={showSignInCta ? "lg:col-span-8" : "lg:col-span-12"}>
                  {invitationHtml}
                </div>
                {showSignInCta && (
                  <aside
                    className="self-start border-t-2 pt-4 space-y-3 lg:col-span-4"
                    style={{ borderColor: "var(--brand-ieee-blue)" }}
                  >
                    <div
                      className="font-tech text-xs font-semibold uppercase tracking-wider"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      Received an Invite?
                    </div>
                    <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                      Sign in with your <code>@umich.edu</code> Google account to
                      confirm electee status and track semester credits.
                    </p>
                    <div className="flex flex-col gap-2 pt-1">
                      <Link
                        href="/login"
                        className="inline-flex min-h-[44px] items-center justify-center bg-[#002855] px-4 font-ui text-sm font-semibold text-white hover:bg-[#001B3A]"
                      >
                        Sign In With @umich.edu →
                      </Link>
                    </div>
                  </aside>
                )}
              </div>
            </div>
          </HairlineSection>
        </div>
      )}

      {/* Stage 02: Electing */}
      {tab === "electing" && (
        <div
          id="req-panel-electing"
          role="tabpanel"
          aria-labelledby="req-tab-electing"
          className="stream-reveal"
        >
          <HairlineSection
            eyebrow={`Stage 02 · ${semesterName}`}
            eyebrowTone="gold"
            title="Electing Semester Targets"
            action={
              <button
                type="button"
                onClick={() => selectTab("active")}
                className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                Next: Active Member Standing →
              </button>
            }
          >
            <div className="space-y-6">
              {/* Track Switcher + Computed Commitment Strip */}
              <div
                className="flex flex-col gap-4 border p-4 sm:flex-row sm:items-center sm:justify-between"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={electeeTrack === "undergrad"}
                    onClick={() => setElecteeTrack("undergrad")}
                    className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider transition-colors"
                    style={{
                      borderColor:
                        electeeTrack === "undergrad"
                          ? "#002855"
                          : "var(--border-rule)",
                      backgroundColor:
                        electeeTrack === "undergrad"
                          ? "#002855"
                          : "var(--bg-canvas)",
                      color:
                        electeeTrack === "undergrad"
                          ? "#FFFFFF"
                          : "var(--text-primary)",
                    }}
                  >
                    Undergraduate Track
                  </button>
                  <button
                    type="button"
                    aria-pressed={electeeTrack === "grad"}
                    onClick={() => setElecteeTrack("grad")}
                    className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider transition-colors"
                    style={{
                      borderColor:
                        electeeTrack === "grad"
                          ? "#002855"
                          : "var(--border-rule)",
                      backgroundColor:
                        electeeTrack === "grad"
                          ? "#002855"
                          : "var(--bg-canvas)",
                      color:
                        electeeTrack === "grad"
                          ? "#FFFFFF"
                          : "var(--text-primary)",
                    }}
                  >
                    Graduate Track
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-4 font-tech text-xs">
                  <span>
                    <strong>{electeeSummary.hours}</strong> hrs
                  </span>
                  <span style={{ color: "var(--border-rule)" }}>·</span>
                  <span>
                    <strong>{electeeSummary.events}</strong> events
                  </span>
                  <span style={{ color: "var(--border-rule)" }}>·</span>
                  <span style={{ color: "var(--text-muted)" }}>
                    {electeeSummary.categoryCount} categories
                  </span>
                </div>
              </div>

              <ResponsiveLedger
                rows={currentElecteeCategories.map((cat) => ({
                  id: cat.id,
                  primary: cat.name,
                  secondary: cat.description,
                  meta: formatTargetUnit(cat.target_value, cat.unit),
                  status: (
                    <StatusLabel
                      tone={electeeTrack === "undergrad" ? "pending" : "approved"}
                      label={electeeTrack === "undergrad" ? "Undergrad" : "Grad"}
                    />
                  ),
                  accentTone: electeeTrack === "undergrad" ? "gold" : "blue",
                }))}
              />

              <DisclosureRow
                label="Dues, Makeup Policy & Key Notes"
                badge="Policy"
              >
                {electingNotesHtml}
              </DisclosureRow>
            </div>
          </HairlineSection>
        </div>
      )}

      {/* Stage 03: Active Member */}
      {tab === "active" && (
        <div
          id="req-panel-active"
          role="tabpanel"
          aria-labelledby="req-tab-active"
          className="stream-reveal"
        >
          <HairlineSection
            eyebrow={`Stage 03 · ${semesterName}`}
            eyebrowTone="blue"
            title="Active Member Credit Categories"
            action={
              showSignInCta ? (
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Sign In To Member Portal →
                </Link>
              ) : showProgressLink ? (
                <Link
                  href="/progress"
                  className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  View My Progress →
                </Link>
              ) : undefined
            }
          >
            <div className="space-y-6">
              <div
                className="flex flex-wrap items-center justify-between gap-4 border p-4"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                <span className="font-ui text-sm font-semibold">
                  {semesterName} Active Member Commitment
                </span>
                <div className="flex flex-wrap items-center gap-4 font-tech text-xs">
                  <span>
                    <strong>{activeSummary.hours}</strong> hrs
                  </span>
                  <span style={{ color: "var(--border-rule)" }}>·</span>
                  <span>
                    <strong>{activeSummary.events}</strong> events
                  </span>
                  <span style={{ color: "var(--border-rule)" }}>·</span>
                  <span style={{ color: "var(--text-muted)" }}>
                    {activeSummary.categoryCount} categories
                  </span>
                </div>
              </div>

              <ResponsiveLedger
                rows={activeCategories.map((cat) => ({
                  id: cat.id,
                  primary: cat.name,
                  secondary: cat.description,
                  meta: formatTargetUnit(cat.target_value, cat.unit),
                  status: <StatusLabel tone="approved" label="Active Track" />,
                  accentTone: "blue",
                }))}
              />

              <DisclosureRow
                label="Lifelong Membership & Active Standing Benefits"
                badge="Info"
              >
                {activeNotesHtml}
              </DisclosureRow>
            </div>
          </HairlineSection>
        </div>
      )}
    </div>
  );
}
