import type { Metadata } from "next";
import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Privacy Policy for the IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter website and member portal at the University of Michigan.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPolicyPage() {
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
            Legal &amp; Privacy
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Privacy Policy
          </h1>
          <p
            className="max-w-2xl text-sm sm:text-base leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            How IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter at the
            University of Michigan collects, uses, and protects your
            information.
          </p>
        </div>
      </section>

      <HairlineSection
        eyebrow="Data Practices"
        eyebrowTone="blue"
        title="What We Collect & How It Is Used"
      >
        <div className="max-w-[75ch] space-y-6 text-sm sm:text-base leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-editorial text-xl">
              1. Google Sign-In &amp; Account Information
            </h2>
            <p style={{ color: "var(--text-secondary)" }}>
              When you sign in to the member portal using your University of
              Michigan Google account (<code>@umich.edu</code>), we receive only
              your basic profile information (name, email address, and profile
              photo). We do not request access to your Gmail, Google Drive, or
              Google Calendar.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-editorial text-xl">
              2. Member Directory &amp; Opt-In Résumé Book
            </h2>
            <p style={{ color: "var(--text-secondary)" }}>
              Profile fields such as major, graduation year, tutoring courses,
              and résumés are optional. All newly imported or created profiles
              default to private contact settings. Your résumé is only shared
              with corporate sponsors if you explicitly upload it and opt in to
              the chapter Résumé Book in your{" "}
              <Link href="/profile" className="underline">
                Profile settings
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-editorial text-xl">
              3. Events, Tutoring &amp; Chapter Operations
            </h2>
            <p style={{ color: "var(--text-secondary)" }}>
              We record event RSVPs, check-ins, tutoring shifts, and requirement
              progress solely to administer electee and active-member
              requirements, secret-ballot chapter elections, and chapter
              operations. Officer elections store ballot choices separately from
              voter identity so ballots remain anonymous.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-editorial text-xl">
              4. Analytics &amp; Security
            </h2>
            <p style={{ color: "var(--text-secondary)" }}>
              We use privacy-friendly Vercel Analytics and Speed Insights to
              monitor site performance and reliability. We never sell member
              data to third parties. All member data is protected by database
              Row-Level Security (RLS) policies.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-editorial text-xl">
              5. Data Deletion &amp; Contact
            </h2>
            <p style={{ color: "var(--text-secondary)" }}>
              You may update your profile preferences or remove your résumé at
              any time from your profile page. To request full deletion of your
              account data, email{" "}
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
