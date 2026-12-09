import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { RequirementsSubnav } from "@/components/requirements/requirements-subnav";
import { getSiteContentMap } from "@/lib/cms/queries";

export const revalidate = 300;

export const metadata = {
  title: "Invitation Requirements",
  description:
    "Academic eligibility criteria for invitation to IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter at the University of Michigan.",
  alternates: { canonical: "/requirements/invitation" },
};

export default async function InvitationRequirementsPage() {
  const content = await getSiteContentMap(["req_invitation"]);
  const doc = content.req_invitation;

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
            {doc?.eyebrow || "Stage 01 · Invitation"}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            {doc?.title || "Invitation Eligibility"}
          </h1>
        </div>
      </section>

      <RequirementsSubnav activePath="/requirements/invitation" />

      <HairlineSection title="How Invitations Work">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <MarkdownContent source={doc?.body_md || ""} />
          </div>

          <aside
            className="self-start border-t-2 pt-5 space-y-4 lg:col-span-4"
            style={{ borderColor: "var(--brand-ieee-blue)" }}
          >
            <div
              className="font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              At a Glance
            </div>
            <ul
              className="space-y-2 text-sm"
              style={{ color: "var(--text-secondary)" }}
            >
              <li>· Invitations are sent each Fall and Winter semester via @umich.edu email.</li>
              <li>· Eligible programs include EE, CE, and CS undergraduates and graduate students.</li>
              <li>· Received an invitation? Sign in with your Michigan Google account to begin electing.</li>
            </ul>
            <div className="flex flex-col gap-2.5 pt-2">
              <Link
                href="/requirements/electing"
                className="inline-flex min-h-[44px] items-center justify-center bg-[#002855] px-4 font-ui text-sm font-semibold text-white transition-colors hover:bg-[#001B3A]"
              >
                Next: Electing Requirements →
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center justify-center border px-4 font-ui text-sm font-semibold transition-colors hover:bg-[var(--bg-surface)]"
                style={{ borderColor: "var(--border-rule)" }}
              >
                Sign In With @umich.edu
              </Link>
            </div>
          </aside>
        </div>
      </HairlineSection>
    </div>
  );
}
