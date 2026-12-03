import { ExternalLink, FileText, Mail } from "lucide-react";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { StatusLabel } from "@/components/ui/status-label";
import { getSiteContentMap, getSponsors } from "@/lib/cms/queries";
import type { SponsorTier } from "@/lib/cms/types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "For Companies",
  description:
    "Partner with IEEE-Eta Kappa Nu Beta Epsilon at the University of Michigan for tech talks, sponsorships, and our opt-in EECS Résumé Book.",
  alternates: { canonical: "/companies" },
};

const TIERS: { key: SponsorTier; label: string; border: string }[] = [
  { key: "platinum", label: "Platinum Partners", border: "#00629B" },
  { key: "gold", label: "Gold Partners", border: "#FFC72C" },
  { key: "silver", label: "Silver Partners", border: "#64748B" },
  { key: "bronze", label: "Bronze Partners", border: "#BA0C2F" },
];

export default async function CompaniesPage() {
  const [content, sponsors] = await Promise.all([
    getSiteContentMap(["companies_overview", "companies_faq"]),
    getSponsors(),
  ]);

  const overview = content.companies_overview;
  const faq = content.companies_faq;

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-4">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            {overview?.eyebrow || "Corporate Relations"}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            {overview?.title || "Partner With Michigan EECS Top Talent"}
          </h1>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href="mailto:hkn-officers@umich.edu?subject=IEEE-HKN%20Beta%20Epsilon%20Corporate%20Partnership"
              className="inline-flex min-h-[48px] items-center gap-2 bg-[#FFC72C] px-6 font-ui text-xs font-bold uppercase tracking-wider text-[#002855] hover:opacity-90"
            >
              <Mail className="h-4 w-4" aria-hidden={true} />
              Contact Corporate Relations
            </a>
            <a
              href="#sponsors"
              className="inline-flex min-h-[48px] items-center border border-white/40 px-6 font-ui text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10"
            >
              View Sponsor Wall
            </a>
          </div>
        </div>
      </section>

      <HairlineSection
        eyebrow="Engagement Options"
        eyebrowTone="blue"
        title="How Companies Partner With Beta Epsilon"
      >
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <MarkdownContent source={overview?.body_md || ""} />
          </div>

          <aside
            className="lg:col-span-4 border p-6 space-y-4 self-start"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              borderTop: "3px solid #FFC72C",
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-tech text-xs font-bold uppercase tracking-widest" style={{ color: "var(--status-pending)" }}>
                Opt-In Résumé Book
              </span>
              <FileText className="h-4 w-4" style={{ color: "var(--status-pending)" }} aria-hidden={true} />
            </div>
            <h3 className="font-editorial text-xl">Curated EECS Talent</h3>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Sponsoring companies receive expiring, filterable recruiter access to download résumés from electees and active members actively seeking internships and full-time roles.
            </p>
            <StatusLabel tone="approved" label="Zero Recruiter Login Friction" />
          </aside>
        </div>
      </HairlineSection>

      <HairlineSection
        id="sponsors"
        eyebrow="Sponsor Wall"
        eyebrowTone="gold"
        title="Current Corporate Partners"
      >
        <div className="space-y-8">
          {TIERS.map((tier) => {
            const tierSponsors = sponsors.filter((s) => s.tier === tier.key);
            if (tierSponsors.length === 0) return null;

            return (
              <div key={tier.key} className="space-y-3">
                <div className="flex items-center gap-3">
                  <span
                    className="h-3 w-3 shrink-0"
                    style={{ backgroundColor: tier.border }}
                    aria-hidden="true"
                  />
                  <h3 className="font-ui text-xs font-bold uppercase tracking-widest">
                    {tier.label}
                  </h3>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {tierSponsors.map((sponsor) => (
                    <div
                      key={sponsor.id}
                      className="flex flex-col justify-between border p-5 space-y-4"
                      style={{
                        borderColor: "var(--border-rule)",
                        borderTop: `3px solid ${tier.border}`,
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    >
                      <div className="space-y-3">
                        {sponsor.logo_url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={sponsor.logo_url}
                            alt={`${sponsor.name} logo`}
                            className="h-10 max-w-[180px] object-contain"
                          />
                        )}
                        <h4 className="font-editorial text-xl">{sponsor.name}</h4>
                        {sponsor.description && (
                          <p
                            className="text-sm leading-relaxed"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            {sponsor.description}
                          </p>
                        )}
                      </div>

                      {sponsor.website_url && (
                        <a
                          href={sponsor.website_url}
                          target={sponsor.website_url.startsWith("http") ? "_blank" : undefined}
                          rel={sponsor.website_url.startsWith("http") ? "noopener noreferrer" : undefined}
                          className="inline-flex min-h-[44px] items-center gap-1.5 font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
                          style={{ color: "var(--brand-ieee-blue)" }}
                        >
                          <span>Visit Partner</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </HairlineSection>

      <HairlineSection
        eyebrow={faq?.eyebrow || "Get In Touch"}
        eyebrowTone="scarlet"
        title={faq?.title || "Corporate Inquiries & Contact"}
      >
        <div className="max-w-3xl space-y-6">
          <MarkdownContent source={faq?.body_md || ""} />
          <a
            href="mailto:hkn-officers@umich.edu?subject=IEEE-HKN%20Beta%20Epsilon%20Sponsorship%20Inquiry"
            className="inline-flex min-h-[48px] items-center bg-[#002855] px-6 font-ui text-xs font-bold uppercase tracking-wider text-white"
            style={{ borderBottom: "3px solid #FFC72C" }}
          >
            Email hkn-officers@umich.edu →
          </a>
        </div>
      </HairlineSection>
    </div>
  );
}
