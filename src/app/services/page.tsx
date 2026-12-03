import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { getSiteContentMap } from "@/lib/cms/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Student Services",
  description:
    "Free EECS peer tutoring, the North Campus dB Cafe, exam review sessions, and chapter bylaws from IEEE-Eta Kappa Nu Beta Epsilon.",
  alternates: { canonical: "/services" },
};

export default async function ServicesPage() {
  const content = await getSiteContentMap([
    "services_overview",
    "services_tutoring",
    "services_db_cafe",
    "services_bylaws",
  ]);

  const overview = content.services_overview;
  const tutoring = content.services_tutoring;
  const dbCafe = content.services_db_cafe;
  const bylaws = content.services_bylaws;

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-3">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            {overview?.eyebrow || "Student Services"}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            {overview?.title || "Serving the Michigan EECS Community"}
          </h1>
          <div className="max-w-2xl">
            <MarkdownContent
              source={overview?.body_md || ""}
              className="[&_p]:text-slate-200 [&_strong]:text-white"
            />
          </div>
        </div>
      </section>

      <HairlineSection
        id="tutoring"
        eyebrow={tutoring?.eyebrow || "Academic Support"}
        eyebrowTone="blue"
        title={tutoring?.title || "Free EECS Peer Tutoring"}
      >
        <div className="max-w-3xl">
          <MarkdownContent source={tutoring?.body_md || ""} />
        </div>
      </HairlineSection>

      <HairlineSection
        id="db-cafe"
        eyebrow={dbCafe?.eyebrow || "North Campus Lounge"}
        eyebrowTone="gold"
        title={dbCafe?.title || "The dB Cafe"}
      >
        <div className="max-w-3xl">
          <MarkdownContent source={dbCafe?.body_md || ""} />
        </div>
      </HairlineSection>

      <HairlineSection
        id="bylaws"
        eyebrow={bylaws?.eyebrow || "Governance & Resources"}
        eyebrowTone="scarlet"
        title={bylaws?.title || "Review Sessions & Chapter Bylaws"}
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
        <div className="max-w-3xl">
          <MarkdownContent source={bylaws?.body_md || ""} />
        </div>
      </HairlineSection>
    </div>
  );
}
