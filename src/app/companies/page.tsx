import { Calendar, ExternalLink, FileText, Mail, Users } from "lucide-react";
import { sanitizeLinkUrl } from "@/lib/auth/policy";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { StatusLabel } from "@/components/ui/status-label";
import { getSiteContentMap, getSponsors } from "@/lib/cms/queries";

export const revalidate = 300;

export const metadata = {
  title: "For Companies",
  description:
    "Partner with IEEE-Eta Kappa Nu Beta Epsilon at the University of Michigan for tech talks, recruiting events, and our opt-in EECS Résumé Book.",
  alternates: { canonical: "/companies" },
};

export default async function CompaniesPage() {
  const [content, sponsors] = await Promise.all([
    getSiteContentMap(["companies_overview", "companies_faq"]),
    getSponsors(),
  ]);

  const overview = content.companies_overview;
  const faq = content.companies_faq;

  const sortedPartners = [...sponsors].sort(
    (a, b) =>
      a.sort_order - b.sort_order ||
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );

  return (
    <div>
      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-4">
          <div
            className="font-tech text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            {overview?.eyebrow || "Corporate Relations"}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            {overview?.title || "Partner With Michigan EECS Top Talent"}
          </h1>
          <p
            className="max-w-2xl text-sm sm:text-base leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Host engineering tech talks, recruiting mixers, and career workshops
            directly with Beta Epsilon members and the broader Michigan EECS
            community.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <a
              href="mailto:hkn-officers@umich.edu?subject=IEEE-HKN%20Beta%20Epsilon%20Corporate%20Event%20Inquiry"
              className="inline-flex min-h-[48px] items-center gap-2 bg-[#002855] px-6 font-ui text-sm font-semibold text-white transition-colors hover:bg-[#001B3A]"
            >
              <Mail className="h-4 w-4" aria-hidden={true} />
              Host an Event With Us
            </a>
            <a
              href="#sponsors"
              className="inline-flex min-h-[48px] items-center border px-6 font-ui text-sm font-semibold transition-colors hover:bg-[var(--bg-canvas)]"
              style={{
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            >
              Corporate Partners
            </a>
          </div>
        </div>
      </section>

      {/* Event-First Partnership Formats */}
      <HairlineSection
        eyebrow="Company Events"
        eyebrowTone="blue"
        title="How Companies Engage With Beta Epsilon"
      >
        <div className="space-y-8">
          <div
            className="grid divide-y border md:grid-cols-3 md:divide-x md:divide-y-0"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div className="p-6 space-y-3" style={{ borderColor: "var(--border-rule)" }}>
              <Calendar
                className="h-5 w-5"
                style={{ color: "var(--brand-ieee-blue)" }}
                aria-hidden={true}
              />
              <h3 className="font-editorial text-xl">
                Tech Talks &amp; Info Sessions
              </h3>
              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                Share your engineering challenges, hardware/software stack, and
                internship or full-time opportunities on North Campus.
              </p>
            </div>

            <div className="p-6 space-y-3" style={{ borderColor: "var(--border-rule)" }}>
              <Users
                className="h-5 w-5"
                style={{ color: "var(--status-pending)" }}
                aria-hidden={true}
              />
              <h3 className="font-editorial text-xl">
                Recruiting Mixers &amp; Coffee Chats
              </h3>
              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                Connect 1-on-1 with top EE, CE, and CS juniors, seniors, and
                graduate students through casual mixers, résumé reviews, or
                mock interviews.
              </p>
            </div>

            <div className="p-6 space-y-3" style={{ borderColor: "var(--border-rule)" }}>
              <FileText
                className="h-5 w-5"
                style={{ color: "var(--brand-scarlet)" }}
                aria-hidden={true}
              />
              <h3 className="font-editorial text-xl">Opt-In Résumé Book</h3>
              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                Partnering companies can receive expiring, filterable recruiter
                access to download résumés from electees and active members
                actively seeking roles.
              </p>
                <StatusLabel tone="approved" label="Direct link · no login required" />
            </div>
          </div>

          {overview?.body_md && (
            <div className="max-w-3xl">
              <MarkdownContent source={overview.body_md} />
            </div>
          )}
        </div>
      </HairlineSection>

      {/* Unified Corporate Partners Wall (No Tiers) */}
      <HairlineSection
        id="sponsors"
        eyebrow="Partners & Past Event Hosts"
        eyebrowTone="gold"
        title="Companies We Work With"
      >
        {sortedPartners.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sortedPartners.map((partner) => (
              <div
                key={partner.id}
                className="flex flex-col justify-between border-t-2 pt-5 space-y-4"
                style={{
                  borderColor: "var(--brand-ieee-blue)",
                }}
              >
                <div className="space-y-3">
                  {partner.logo_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={partner.logo_url}
                      alt={`${partner.name} logo`}
                      className="h-10 max-w-[180px] object-contain"
                    />
                  )}
                  <h3 className="font-editorial text-xl">{partner.name}</h3>
                  {partner.description && (
                    <p
                      className="text-sm leading-relaxed"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {partner.description}
                    </p>
                  )}
                </div>

                {(() => {
                  const safeHref = sanitizeLinkUrl(partner.website_url, {
                    allowMailto: true,
                  });
                  if (!safeHref) return null;
                  const isHttp =
                    safeHref.startsWith("https://") ||
                    safeHref.startsWith("http://");
                  return (
                    <a
                      href={safeHref}
                      target={isHttp ? "_blank" : undefined}
                      rel={isHttp ? "noopener noreferrer" : undefined}
                      aria-label={`Visit ${partner.name}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      <span>{isHttp ? "Visit Company" : "Contact Chapter"}</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
                    </a>
                  );
                })()}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            Interested in hosting a tech talk or recruiting event with Beta
            Epsilon? Reach out to our Corporate Relations team below.
          </p>
        )}
      </HairlineSection>

      <HairlineSection
        eyebrow={faq?.eyebrow || "Get In Touch"}
        eyebrowTone="scarlet"
        title={faq?.title || "Corporate Event Inquiries"}
      >
        <div className="max-w-3xl space-y-6">
          <MarkdownContent source={faq?.body_md || ""} />
          <a
            href="mailto:hkn-officers@umich.edu?subject=IEEE-HKN%20Beta%20Epsilon%20Corporate%20Event%20Inquiry"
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
