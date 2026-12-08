import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { RequirementsSubnav } from "@/components/requirements/requirements-subnav";
import { getSiteContentMap } from "@/lib/cms/queries";

export const dynamic = "force-dynamic";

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
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-12 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            {doc?.eyebrow || "Step 01 · Invitation"}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            {doc?.title || "Invitation Eligibility"}
          </h1>
        </div>
      </section>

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
        <div className="max-w-3xl">
          <MarkdownContent source={doc?.body_md || ""} />
        </div>
      </HairlineSection>
    </div>
  );
}
