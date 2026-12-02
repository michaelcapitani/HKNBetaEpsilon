import * as React from "react";

const BUG_REPORT_URL =
  "https://github.com/michaelcapitani/HKNBetaEpsilon/issues/new?template=bug_report.md";

/**
 * Architectural IEEE 45° Wedge Footer with strict UMich VSO compliance attribution.
 */
export function WedgeFooter() {
  return (
    <footer className="mt-auto bg-[#002855] text-[#E2E8F0]">
      <div className="flex w-full" aria-hidden="true">
        <div className="ieee-wedge-right h-2 w-[38%] bg-[#FFC72C]" />
        <div className="h-2 flex-1 bg-[#001B3A]" />
      </div>

      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-7 sm:flex-row sm:items-center sm:px-6 lg:px-8 text-xs">
        <div className="space-y-1">
          <div className="font-ui font-bold tracking-wide text-white">
            IEEE-Eta Kappa Nu (IEEE-HKN) · Beta Epsilon Chapter
          </div>
          <p className="text-[#CBD5E1]">
            A Voluntary Student Organization at the University of Michigan · EECS
            Building, Ann Arbor, MI
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 font-tech">
          <a
            href={BUG_REPORT_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center font-bold uppercase tracking-wider text-[#FFC72C] underline underline-offset-4 hover:text-white"
          >
            Report a Bug
          </a>
          <a
            href="mailto:hkn-officers@umich.edu"
            className="inline-flex min-h-[44px] items-center text-[#CBD5E1] hover:text-white"
          >
            hkn-officers@umich.edu
          </a>
        </div>
      </div>
    </footer>
  );
}
