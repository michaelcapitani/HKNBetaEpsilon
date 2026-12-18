import type { Metadata } from "next";
import { Suspense } from "react";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { LedgerSkeleton } from "@/components/ui/section-skeleton";
import {
  RequirementsHubClient,
  type RequirementsTabKey,
} from "@/components/requirements/requirements-hub-client";
import {
  getActiveSemester,
  getRequirementCategories,
  getSiteContentMap,
} from "@/lib/cms/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Requirements",
  description:
    "Invitation eligibility, electing semester requirements, and active member standing for IEEE-Eta Kappa Nu Beta Epsilon at the University of Michigan.",
  alternates: { canonical: "/requirements" },
  openGraph: {
    title: "Membership Requirements | IEEE-HKN Beta Epsilon",
    description:
      "Invitation eligibility, electing semester requirements, and active member standing for IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon at UMich.",
    url: "/requirements",
  },
  twitter: {
    card: "summary_large_image",
    title: "Membership Requirements | IEEE-HKN Beta Epsilon",
    description:
      "Invitation eligibility, electing targets, and active member standing for IEEE-HKN Beta Epsilon.",
  },
};

function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

const REQUIREMENTS_FAQ_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "How do I get invited to join IEEE-HKN Beta Epsilon at the University of Michigan?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Invitations are extended each fall and winter semester to eligible University of Michigan undergraduate and graduate students in Electrical Engineering, Computer Engineering, Computer Science, and Data Science based on top academic class standing.",
      },
    },
    {
      "@type": "Question",
      name: "What are the electing semester requirements for IEEE-HKN Beta Epsilon?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Electees complete service hours (including tutoring, dB Cafe shifts, or outreach), attend chapter and professional events, and finish initiation milestones tracked in the member portal during their electing semester.",
      },
    },
    {
      "@type": "Question",
      name: "How do active members maintain good standing?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Active members maintain standing each semester by completing the active member service, meeting, and community requirements posted for the current term.",
      },
    },
  ],
};

function parseTab(raw?: string): RequirementsTabKey {
  if (raw === "electing" || raw === "active" || raw === "invitation") {
    return raw;
  }
  return "invitation";
}

async function RequirementsHubStream({
  initialTab,
}: {
  initialTab: RequirementsTabKey;
}) {
  const [content, undergradResult, gradResult, activeResult] = await Promise.all([
    getSiteContentMap(["req_invitation", "req_electing", "req_active"]),
    getRequirementCategories("electee_undergrad"),
    getRequirementCategories("electee_grad"),
    getRequirementCategories("active_member"),
  ]);

  return (
    <RequirementsHubClient
      initialTab={initialTab}
      semesterName={undergradResult.semester.name}
      undergradCategories={undergradResult.categories}
      gradCategories={gradResult.categories}
      activeCategories={activeResult.categories}
      invitationHtml={<MarkdownContent source={content.req_invitation?.body_md || ""} />}
      electingNotesHtml={<MarkdownContent source={content.req_electing?.body_md || ""} />}
      activeNotesHtml={<MarkdownContent source={content.req_active?.body_md || ""} />}
    />
  );
}

export default async function RequirementsHubPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ tab }, semester] = await Promise.all([
    searchParams,
    getActiveSemester(),
  ]);
  const initialTab = parseTab(tab);

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(REQUIREMENTS_FAQ_JSON_LD),
        }}
      />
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
            Membership Pathways · {semester.name}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            IEEE-Eta Kappa Nu Requirements
          </h1>
          <p
            className="max-w-2xl text-sm sm:text-base leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Switch between academic invitation criteria, electing targets, and
            active member standing below.
          </p>
        </div>
      </section>

      <Suspense
        fallback={
          <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14">
            <LedgerSkeleton rows={5} label="Loading requirements" />
          </div>
        }
      >
        <RequirementsHubStream initialTab={initialTab} />
      </Suspense>
    </div>
  );
}
