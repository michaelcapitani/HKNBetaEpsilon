"use client";

import * as React from "react";
import { Building2, Instagram, Keyboard, Linkedin } from "lucide-react";
import { useShortcutOverlay } from "./keyboard-shortcuts";

const BUG_REPORT_URL =
  "https://github.com/michaelcapitani/HKNBetaEpsilon/issues/new?template=bug_report.md";

const CHAPTER_SOCIALS = [
  {
    href: "https://www.instagram.com/hkn_umich/",
    label: "Instagram",
    ariaLabel: "IEEE-HKN Beta Epsilon on Instagram (@hkn_umich)",
    Icon: Instagram,
  },
  {
    href: "https://www.linkedin.com/in/hkn-uofm",
    label: "LinkedIn Profile",
    ariaLabel: "IEEE-HKN Beta Epsilon LinkedIn Profile (hkn-uofm)",
    Icon: Linkedin,
  },
  {
    href: "https://www.linkedin.com/company/hkn-umich",
    label: "LinkedIn Company",
    ariaLabel: "IEEE-HKN Beta Epsilon LinkedIn Company Page (hkn-umich)",
    Icon: Building2,
  },
] as const;

/**
 * Architectural IEEE 45° Wedge Footer with strict UMich VSO compliance attribution,
 * official IEEE-HKN Crest (with >= 1/4x clear space), and chapter social links.
 */
export function WedgeFooter() {
  const { openShortcuts } = useShortcutOverlay();

  return (
    <footer className="mt-auto bg-[#002855] text-[#E2E8F0]">
      <div className="flex w-full" aria-hidden="true">
        <div className="ieee-wedge-right h-2 w-[38%] bg-[#FFC72C]" />
        <div className="h-2 flex-1 bg-[#001B3A]" />
      </div>

      <div className="mx-auto w-full max-w-[1680px] px-4 py-8 sm:px-6 lg:px-10 space-y-6 text-xs">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-5">
            {/* Official IEEE-HKN Full-Color Crest: >= 50px height, >= 1/4x clear space, unboxed */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/ieee-hkn-crest.png"
              alt="IEEE-Eta Kappa Nu Crest"
              className="h-14 w-auto shrink-0 select-none"
            />
            <div className="space-y-1">
              <div className="font-ui font-bold tracking-wide text-white">
                IEEE-Eta Kappa Nu (IEEE-HKN) · Beta Epsilon Chapter
              </div>
              <p className="text-[#CBD5E1]">
                A Voluntary Student Organization at the University of Michigan ·
                EECS Building, Ann Arbor, MI
              </p>
            </div>
          </div>

          <div
            aria-label="Chapter social media"
            className="flex flex-wrap items-center gap-4 font-tech"
          >
            {CHAPTER_SOCIALS.map(({ href, label, ariaLabel, Icon }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={ariaLabel}
                className="inline-flex min-h-[44px] items-center gap-1.5 uppercase tracking-wider text-[#CBD5E1] transition-colors hover:text-[#FFC72C]"
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                <span>{label}</span>
              </a>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-4 font-tech">
          <div className="flex flex-wrap items-center gap-5">
            <a
              href="mailto:hkn-officers@umich.edu"
              className="inline-flex min-h-[44px] items-center text-[#CBD5E1] hover:text-white"
            >
              hkn-officers@umich.edu
            </a>
            <a
              href="https://hkn.ieee.org/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center uppercase tracking-wider text-[#CBD5E1] hover:text-[#FFC72C]"
            >
              IEEE-HKN Nationals ↗
            </a>
            <a
              href="https://hkn.ieee.org/hkn-chapters/all-chapters/beta_epsilon"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center uppercase tracking-wider text-[#CBD5E1] hover:text-[#FFC72C]"
            >
              Beta Epsilon Chapter Page ↗
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={openShortcuts}
              className="inline-flex min-h-[44px] items-center gap-1.5 uppercase tracking-wider text-[#CBD5E1] transition-colors hover:text-white"
              title="View keyboard shortcuts (?)"
            >
              <Keyboard className="h-3.5 w-3.5" aria-hidden={true} />
              <span>Shortcuts</span>
              <kbd className="border border-white/25 px-1 py-0.5 text-[10px] text-[#FFC72C]">
                ?
              </kbd>
            </button>
            <a
              href={BUG_REPORT_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center font-bold uppercase tracking-wider text-[#FFC72C] underline underline-offset-4 hover:text-white"
            >
              Report a Bug
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
