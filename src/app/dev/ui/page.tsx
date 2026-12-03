import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HairlineSection, ResponsiveLedger } from "@/components/ui/hairline-section";
import { StatusLabel } from "@/components/ui/status-label";
import { CapacityBar } from "@/components/ui/capacity-bar";
import { DualProgressBar } from "@/components/ui/dual-progress-bar";
import { ChapterLockup } from "@/components/ui/chapter-lockup";

export const metadata: Metadata = {
  title: "UI Primitive Kit",
  robots: { index: false, follow: false },
};

/**
 * Development-only UI Primitive Kit showcase so collaborators across Phases 1–5
 * can inspect every Architectural IEEE component in Light/Dark and Desktop/Mobile.
 */
export default function DevUiShowcasePage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <div>
      <HairlineSection
        eyebrow="Development-Only · Design System Kit"
        eyebrowTone="gold"
        title="Architectural IEEE UI Primitives"
      >
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div
            className="space-y-3 border p-5"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div className="font-tech text-xs uppercase" style={{ color: "var(--text-muted)" }}>
              ChapterLockup (Adaptive)
            </div>
            <ChapterLockup />
          </div>
          <div className="space-y-3 bg-[#002855] p-5">
            <div className="font-tech text-xs uppercase text-[#FFC72C]">
              ChapterLockup (On IEEE-HKN Navy)
            </div>
            <ChapterLockup onNavy />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 border-t border-b py-5" style={{ borderColor: "var(--border-rule)" }}>
          <StatusLabel tone="approved" label="Approved / Complete" />
          <StatusLabel tone="pending" label="Signed Up / Projected" />
          <StatusLabel tone="alert" label="Pending / Full" />
          <StatusLabel tone="neutral" label="Private / Do Not Contact" />
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <CapacityBar filled={4} capacity={10} />
          <CapacityBar filled={7} capacity={10} />
          <CapacityBar filled={10} capacity={10} />
        </div>

        <div className="divide-y border-t border-b" style={{ borderColor: "var(--border-rule)" }}>
          <DualProgressBar
            title="Service Hours"
            approved={6}
            projected={3}
            target={10}
            unit="hrs"
            helperText="1.0 hour remaining beyond signed-up shifts"
          />
          <DualProgressBar
            title="Social Events"
            approved={2}
            projected={0}
            target={2}
            unit="events"
            helperText="Requirement met for Fall 2026 Electee Track"
          />
        </div>

        <ResponsiveLedger
          rows={[
            {
              id: "r1",
              primary: "North Campus Clean-Up Day",
              secondary: "2026-11-18 · Service · 6.0 hrs (creator override from 5.0)",
              status: <StatusLabel tone="approved" label="Approved" />,
              accentTone: "blue",
            },
            {
              id: "r2",
              primary: "Detroit STEM Outreach — Shift 1",
              secondary: "2026-12-06 · Service · +3.0 hrs",
              status: <StatusLabel tone="pending" label="Signed Up" />,
              accentTone: "gold",
            },
          ]}
        />
      </HairlineSection>
    </div>
  );
}
