"use client";

import * as React from "react";
import { HairlineSection } from "@/components/ui/hairline-section";

export type ProfileTabKey = "profile" | "privacy" | "standing";

interface ProfileTabsClientProps {
  profileEditorNode: React.ReactNode;
  privacySummaryNode: React.ReactNode;
  resumeCardNode: React.ReactNode | null;
  standingNode: React.ReactNode;
  isHknMember: boolean;
}

const TABS: Array<{ key: ProfileTabKey; label: string }> = [
  { key: "profile", label: "Profile & Courses" },
  { key: "privacy", label: "Privacy & Résumé" },
  { key: "standing", label: "Standing & Recognition" },
];

export function ProfileTabsClient({
  profileEditorNode,
  privacySummaryNode,
  resumeCardNode,
  standingNode,
  isHknMember,
}: ProfileTabsClientProps) {
  const [tab, setTab] = React.useState<ProfileTabKey>("profile");

  return (
    <div>
      <div
        className="border-b"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div
          role="tablist"
          aria-label="Profile sections"
          className="mx-auto flex w-full flex-wrap gap-2 px-4 sm:gap-6 sm:px-6 lg:px-10 xl:px-14"
        >
          {TABS.map((item) => {
            const active = tab === item.key;
            const label =
              item.key === "privacy" && !isHknMember
                ? "Privacy Settings"
                : item.label;

            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.key)}
                className="-mb-px inline-flex min-h-[48px] items-center border-b-2 px-2 font-ui text-sm font-semibold transition-colors hover:opacity-80 sm:px-0"
                style={{
                  borderColor: active ? "var(--brand-gold)" : "transparent",
                  color: active ? "var(--text-primary)" : "var(--text-muted)",
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === "profile" && (
        <div className="stream-reveal">
          <HairlineSection
            eyebrow="Directory Profile"
            eyebrowTone="blue"
            title="Edit Your Profile & EECS Courses"
          >
            {profileEditorNode}
          </HairlineSection>
        </div>
      )}

      {tab === "privacy" && (
        <div className="stream-reveal">
          {resumeCardNode && (
            <HairlineSection
              eyebrow="Career & Recruiting"
              eyebrowTone="gold"
              title="Opt-In Corporate Résumé Book"
            >
              {resumeCardNode}
            </HairlineSection>
          )}
          <HairlineSection
            eyebrow="Visibility"
            eyebrowTone="blue"
            title="Directory Privacy Status"
          >
            {privacySummaryNode}
          </HairlineSection>
        </div>
      )}

      {tab === "standing" && (
        <div className="stream-reveal">{standingNode}</div>
      )}
    </div>
  );
}
