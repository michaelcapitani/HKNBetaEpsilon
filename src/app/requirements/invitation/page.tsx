import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { PageHero } from "@/components/ui/page-hero";
import { QuickFactsBar } from "@/components/ui/quick-facts-bar";
import { RequirementsSubnav } from "@/components/requirements/requirements-subnav";
import { getSiteContentMap } from "@/lib/cms/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Invitation Requirements · IEEE-HKN Beta Epsilon",
  description:
    "Academic invitation thresholds for IEEE-Eta Kappa Nu Beta Epsilon Chapter juniors, seniors, and graduate students.",
};

export default async function InvitationRequirementsPage() {
  const content = await getSiteContentMap(["req_invitation"]);
  const doc = content.req_invitation;

  return (
    <div>
      <PageHero
        eyebrow={doc?.eyebrow || "Step 01 · Invitation"}
        title={doc?.title || "Invitation Eligibility"}
        subtitle="Academic standing thresholds for IEEE-Eta Kappa Nu Beta Epsilon invitations issued each Fall and Winter."
      />

      <RequirementsSubnav activePath="/requirements/invitation" />

      <HairlineSection
        eyebrow="Academic Eligibility"
        eyebrowTone="blue"
        title="How Invitations Work"
        action={
          <Link
            href="/requirements/electing"
            className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Next: Electing Requirements →
          </Link>
        }
      >
        <QuickFactsBar
          columns={3}
          items={[
            {
              label: "Juniors",
              value: "Top 25%",
              hint: "EE, CE & CS standing",
            },
            {
              label: "Seniors",
              value: "Top 33%",
              hint: "EE, CE & CS standing",
            },
            {
              label: "Graduates",
              value: "ECE / CSE Standing",
              hint: "Graduate academic review",
            },
          ]}
        />

        <div className="max-w-3xl">
          <MarkdownContent source={doc?.body_md || ""} />
        </div>
      </HairlineSection>
    </div>
  );
}
