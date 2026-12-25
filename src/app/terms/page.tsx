import type { Metadata } from "next";
import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms of Service for the IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter website and member portal at the University of Michigan.",
  alternates: { canonical: "/terms" },
};

export default function TermsOfServicePage() {
  return (
    <div>
      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-14 space-y-2">
          <div
            className="font-tech text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Legal &amp; Terms
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Terms of Service
          </h1>
          <p
            className="max-w-2xl text-sm sm:text-base leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Terms governing use of the IEEE-Eta Kappa Nu (IEEE-HKN) Beta
            Epsilon Chapter website and member portal.
          </p>
        </div>
      </section>

      <HairlineSection
        eyebrow="Usage Terms"
        eyebrowTone="blue"
        title="Using the IEEE-HKN Beta Epsilon Website"
      >
        <div className="max-w-[75ch] space-y-6 text-sm sm:text-base leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-editorial text-xl">
              1. Organization Identity
            </h2>
            <p style={{ color: "var(--text-secondary)" }}>
              This website (<code>hkn.eecs.umich.edu</code>) is operated by the{" "}
              <strong>IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter</strong>
              , a Voluntary Student Organization (VSO) at the University of
              Michigan.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-editorial text-xl">
              2. Acceptable Use &amp; Member Portal
            </h2>
            <p style={{ color: "var(--text-secondary)" }}>
              Access to authenticated portal features (event check-ins,
              requirement tracking, member directory, elections, and officer
              tools) is limited to eligible University of Michigan students,
              faculty advisors, and authorized guests. Users agree not to
              misrepresent attendance, share private member data outside the
              chapter, or attempt to bypass access controls.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-editorial text-xl">
              3. Tutoring &amp; Informational Content
            </h2>
            <p style={{ color: "var(--text-secondary)" }}>
              Peer tutoring schedules, dB Café hours, and chapter event listings
              are provided on a best-effort basis by student volunteers and may
              change without notice.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-editorial text-xl">
              4. Corporate Recruiter Access
            </h2>
            <p style={{ color: "var(--text-secondary)" }}>
              Time-limited links to the opt-in chapter Résumé Book are provided
              exclusively to authorized corporate sponsors for recruiting
              purposes and may not be redistributed or scraped.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-editorial text-xl">5. Privacy &amp; Contact</h2>
            <p style={{ color: "var(--text-secondary)" }}>
              Use of this site is also subject to our{" "}
              <Link href="/privacy" className="underline">
                Privacy Policy
              </Link>
              . Questions may be directed to{" "}
              <a
                href="mailto:hkn-officers@umich.edu"
                className="underline"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                hkn-officers@umich.edu
              </a>
              .
            </p>
          </section>
        </div>
      </HairlineSection>
    </div>
  );
}
