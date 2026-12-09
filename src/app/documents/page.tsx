import Link from "next/link";
import { BookOpen, ExternalLink, FileText } from "lucide-react";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { getSiteContentMap } from "@/lib/cms/queries";

export const revalidate = 300;

export const metadata = {
  title: "Documents & Bylaws",
  description:
    "Chapter Bylaws, governance policies, and official documents of the IEEE-Eta Kappa Nu Beta Epsilon Chapter at the University of Michigan.",
  alternates: { canonical: "/documents" },
};

export default async function DocumentsPage() {
  const content = await getSiteContentMap(["services_bylaws"]);
  const bylaws = content.services_bylaws;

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
            Governance &amp; Policies
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Chapter Bylaws &amp; Documents
          </h1>
          <p
            className="max-w-2xl text-sm sm:text-base leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Official governance documentation, chapter bylaws, and reference
            resources for the IEEE-Eta Kappa Nu Beta Epsilon Chapter.
          </p>
        </div>
      </section>

      <HairlineSection
        id="bylaws"
        eyebrow={bylaws?.eyebrow || "Chapter Governance"}
        eyebrowTone="blue"
        title="Chapter Bylaws & Constitution"
        action={
          <Link
            href="/leadership"
            className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Contact Chapter Officers →
          </Link>
        }
      >
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <MarkdownContent source={bylaws?.body_md || ""} />
          </div>

          <aside
            className="lg:col-span-4 border p-5 space-y-4 self-start"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              borderTop: "2px solid var(--brand-ieee-blue)",
            }}
          >
            <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-widest" style={{ color: "var(--brand-ieee-blue)" }}>
              <FileText className="h-4 w-4" aria-hidden={true} />
              <span>Reference Links</span>
            </div>
            <div className="divide-y text-xs" style={{ borderColor: "var(--border-rule)" }}>
              <Link
                href="/requirements"
                className="flex min-h-[44px] items-center justify-between py-2 font-ui font-semibold hover:underline"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <span>Membership Requirements</span>
                <span style={{ color: "var(--brand-ieee-blue)" }}>→</span>
              </Link>
              <a
                href="https://hkn.ieee.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] items-center justify-between py-2 font-ui font-semibold hover:underline"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>IEEE-HKN National</span>
                </span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
              </a>
            </div>
          </aside>
        </div>
      </HairlineSection>
    </div>
  );
}
