import { ExternalLink, Mail } from "lucide-react";
import { DisclosureRow } from "@/components/ui/disclosure-row";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { PageHero } from "@/components/ui/page-hero";
import { StatusLabel } from "@/components/ui/status-label";
import { getSiteContentMap, getSponsors } from "@/lib/cms/queries";
import { sanitizeHref } from "@/lib/cms/markdown";
import type { SponsorEntry, SponsorTier } from "@/lib/cms/types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "For Companies · IEEE-HKN Beta Epsilon",
  description:
    "Partner with IEEE-Eta Kappa Nu Beta Epsilon at the University of Michigan for tech talks, sponsorships, and our opt-in EECS Résumé Book.",
};

const CONTACT_EMAIL = "hkn-officers@umich.edu";
const CONTACT_MAILTO =
  "mailto:hkn-officers@umich.edu?subject=IEEE-HKN%20Beta%20Epsilon%20Corporate%20Partnership";

const TIERS: { key: SponsorTier; label: string; border: string }[] = [
  { key: "platinum", label: "Platinum Partners", border: "#00629B" },
  { key: "gold", label: "Gold Partners", border: "#FFC72C" },
  { key: "silver", label: "Silver Partners", border: "#64748B" },
  { key: "bronze", label: "Bronze Partners", border: "#BA0C2F" },
];

const ENGAGEMENT_OPTIONS: {
  id: string;
  tag: string;
  tagColor: string;
  title: string;
  description: string;
  href?: string;
  linkLabel?: string;
}[] = [
  {
    id: "tech-talks",
    tag: "Technical Sessions",
    tagColor: "var(--brand-ieee-blue)",
    title: "Tech Talks",
    description:
      "Host evening engineering deep dives on hardware, systems, or AI/ML with Michigan EECS students.",
  },
  {
    id: "recruiting",
    tag: "Campus Recruiting",
    tagColor: "var(--brand-ieee-blue)",
    title: "Recruiting & Coffee Chats",
    description:
      "Meet electees and active members in focused info sessions and small-group coffee chats ahead of career fairs.",
  },
  {
    id: "resume-book",
    tag: "Opt-In Member Cohort",
    tagColor: "var(--brand-gold-ink)",
    title: "Opt-In Résumé Book",
    description:
      "Receive time-bound recruiter access to filterable résumés from IEEE-HKN electees and active members who opt in.",
  },
  {
    id: "sponsorship",
    tag: "Chapter Sustaining",
    tagColor: "var(--brand-scarlet)",
    title: "Annual Sponsorship",
    description:
      "Underwrite free EECS peer tutoring, K-12 STEM outreach, and the student-run dB Cafe throughout the academic year.",
    href: "#sponsors",
    linkLabel: "Explore Sponsorship Tiers",
  },
];

function isPlaceholderSlot(sponsor: SponsorEntry): boolean {
  const normalizedUrl = sponsor.website_url?.trim().toLowerCase() ?? "";
  return (
    /^become\s+a\s+/i.test(sponsor.name.trim()) ||
    (!sponsor.logo_url && normalizedUrl.startsWith("mailto:"))
  );
}

export default async function CompaniesPage() {
  const [content, sponsors] = await Promise.all([
    getSiteContentMap(["companies_overview", "companies_faq"]),
    getSponsors(),
  ]);

  const overview = content.companies_overview;
  const faq = content.companies_faq;

  return (
    <div>
      <PageHero
        eyebrow={overview?.eyebrow || "Corporate Relations"}
        title={overview?.title || "Partner With Michigan EECS Top Scholars"}
        subtitle="Connect your engineering team with top EE, CE, and CS students in IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon, a Voluntary Student Organization (VSO) at the University of Michigan."
        actions={
          <>
            <a
              href="#inquiry"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] bg-[#FFC72C] px-5 font-ui text-xs font-bold uppercase tracking-wider text-[#002855] transition-opacity hover:opacity-90"
            >
              Partner Inquiry
            </a>
            <a
              href="#sponsors"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] border border-white/40 px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-white/10"
            >
              View Sponsor Wall
            </a>
          </>
        }
      />

      <HairlineSection
        eyebrow="Engagement Options"
        eyebrowTone="blue"
        title="How Companies Partner With Beta Epsilon"
      >
        <div
          className="overflow-hidden rounded-[2px] border"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-canvas)",
          }}
        >
          <div className="-m-px grid grid-cols-1 md:grid-cols-2">
            {ENGAGEMENT_OPTIONS.map((option) => (
              <div
                key={option.id}
                className="flex min-w-0 flex-col justify-between gap-3 border-l border-t p-6"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                <div className="space-y-2">
                  <div
                    className="font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: option.tagColor }}
                  >
                    {option.tag}
                  </div>
                  <h3
                    className="font-editorial text-xl leading-snug"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {option.title}
                  </h3>
                  <p
                    className="text-sm leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {option.description}
                  </p>
                </div>

                {option.href && option.linkLabel && (
                  <div>
                    <a
                      href={option.href}
                      className="inline-flex min-h-[44px] items-center font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      {option.linkLabel}
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {overview?.body_md?.trim() && (
          <DisclosureRow
            title="Partnership Overview Notes"
            meta="Program Details"
          >
            <MarkdownContent source={overview.body_md} />
          </DisclosureRow>
        )}
      </HairlineSection>

      <HairlineSection
        id="sponsors"
        className="scroll-mt-20"
        eyebrow="Sponsor Wall"
        eyebrowTone="gold"
        title="Current Corporate Partners"
        surface="alt"
      >
        {sponsors.length === 0 ? (
          <div
            className="rounded-[2px] border px-5 py-8 text-center text-sm"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
              color: "var(--text-muted)",
            }}
          >
            Corporate sponsorship slots are currently open for the academic year.
          </div>
        ) : (
          <div className="space-y-8">
            {TIERS.map((tier) => {
              const tierSponsors = sponsors.filter((s) => s.tier === tier.key);
              if (tierSponsors.length === 0) return null;

              const activeSponsors = tierSponsors.filter(
                (s) => !isPlaceholderSlot(s)
              );
              const openSlots = tierSponsors.filter((s) =>
                isPlaceholderSlot(s)
              );
              const orderedSponsors = [...activeSponsors, ...openSlots];

              return (
                <div key={tier.key} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span
                        className="h-3 w-3 shrink-0"
                        style={{ backgroundColor: tier.border }}
                        aria-hidden={true}
                      />
                      <h3 className="font-ui text-xs font-bold uppercase tracking-widest">
                        {tier.label}
                      </h3>
                    </div>
                    <span
                      className="font-tech text-xs uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {activeSponsors.length > 0
                        ? `${activeSponsors.length} Active${
                            openSlots.length > 0
                              ? ` · ${openSlots.length} Open ${
                                  openSlots.length === 1 ? "Slot" : "Slots"
                                }`
                              : ""
                          }`
                        : `${openSlots.length} Open ${
                            openSlots.length === 1 ? "Slot" : "Slots"
                          }`}
                    </span>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {orderedSponsors.map((sponsor) => {
                      const isOpenSlot = isPlaceholderSlot(sponsor);
                      const safeWebsiteUrl = sponsor.website_url
                        ? sanitizeHref(sponsor.website_url)
                        : null;

                      if (isOpenSlot) {
                        const openSlotHref =
                          safeWebsiteUrl || "mailto:hkn-officers@umich.edu";
                        const isExternalOpenSlot = /^https?:/i.test(openSlotHref);
                        return (
                          <div
                            key={sponsor.id}
                            className="flex min-w-0 flex-col justify-between gap-4 rounded-[2px] border border-dashed p-5"
                            style={{
                              borderColor: "var(--border-rule)",
                              backgroundColor: "var(--bg-canvas)",
                            }}
                          >
                            <div className="space-y-3">
                              <StatusLabel
                                tone="neutral"
                                label="Open Tier Slot"
                              />
                              <h4
                                className="font-editorial text-xl break-words"
                                style={{ color: "var(--text-primary)" }}
                              >
                                {sponsor.name}
                              </h4>
                              {sponsor.description && (
                                <p
                                  className="text-sm leading-relaxed"
                                  style={{ color: "var(--text-secondary)" }}
                                >
                                  {sponsor.description}
                                </p>
                              )}
                            </div>

                            <a
                              href={openSlotHref}
                              target={isExternalOpenSlot ? "_blank" : undefined}
                              rel={
                                isExternalOpenSlot
                                  ? "noopener noreferrer"
                                  : undefined
                              }
                              className="inline-flex min-h-[44px] items-center gap-2 font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
                              style={{ color: "var(--brand-ieee-blue)" }}
                            >
                              <Mail
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden={true}
                              />
                              <span>Inquire About This Tier</span>
                            </a>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={sponsor.id}
                          className="flex min-w-0 flex-col justify-between gap-4 rounded-[2px] border p-5"
                          style={{
                            borderColor: "var(--border-rule)",
                            borderTop: `3px solid ${tier.border}`,
                            backgroundColor: "var(--bg-canvas)",
                          }}
                        >
                          <div className="space-y-3">
                            <StatusLabel
                              tone="approved"
                              label="Active Partner"
                            />
                            {sponsor.logo_url && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={sponsor.logo_url}
                                alt={`${sponsor.name} logo`}
                                width={180}
                                height={40}
                                loading="lazy"
                                className="h-10 w-auto max-w-[180px] object-contain"
                              />
                            )}
                            <h4
                              className="font-editorial text-xl break-words"
                              style={{ color: "var(--text-primary)" }}
                            >
                              {sponsor.name}
                            </h4>
                            {sponsor.description && (
                              <p
                                className="text-sm leading-relaxed"
                                style={{ color: "var(--text-secondary)" }}
                              >
                                {sponsor.description}
                              </p>
                            )}
                          </div>

                          {safeWebsiteUrl && (
                            <a
                              href={safeWebsiteUrl}
                              target={
                                /^https?:/i.test(safeWebsiteUrl)
                                  ? "_blank"
                                  : undefined
                              }
                              rel={
                                /^https?:/i.test(safeWebsiteUrl)
                                  ? "noopener noreferrer"
                                  : undefined
                              }
                              className="inline-flex min-h-[44px] items-center gap-1.5 font-tech text-xs font-semibold uppercase tracking-wider hover:underline"
                              style={{ color: "var(--brand-ieee-blue)" }}
                            >
                              <span>Visit Partner</span>
                              <ExternalLink
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden={true}
                              />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </HairlineSection>

      <HairlineSection
        id="inquiry"
        className="scroll-mt-20"
        eyebrow={faq?.eyebrow || "Get In Touch"}
        eyebrowTone="scarlet"
        title={faq?.title || "Corporate Inquiries & Contact"}
      >
        <div
          className="rounded-[2px] border p-5 sm:p-6"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
            borderTop: "3px solid var(--brand-navy)",
          }}
        >
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <dl className="grid min-w-0 gap-4 sm:grid-cols-2 sm:gap-8">
              <div className="min-w-0 space-y-1">
                <dt
                  className="font-tech text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  Corporate Relations
                </dt>
                <dd
                  className="font-tech text-sm font-semibold break-all"
                  style={{ color: "var(--text-primary)" }}
                >
                  <span translate="no">{CONTACT_EMAIL}</span>
                </dd>
              </div>
              <div className="min-w-0 space-y-1">
                <dt
                  className="font-tech text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  Response Time
                </dt>
                <dd
                  className="font-tech text-sm font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  ~2 business days
                </dd>
              </div>
            </dl>

            <a
              href={CONTACT_MAILTO}
              className="inline-flex min-h-[48px] min-w-[44px] shrink-0 items-center justify-center gap-2 rounded-[2px] bg-[#002855] px-6 font-ui text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90"
              style={{ borderBottom: "3px solid #FFC72C" }}
            >
              <Mail className="h-4 w-4 shrink-0" aria-hidden={true} />
              <span>Email Corporate Relations</span>
            </a>
          </div>
        </div>

        {faq?.body_md?.trim() && (
          <DisclosureRow
            title="Corporate Partnership & Résumé Book FAQ"
            meta="Details"
          >
            <MarkdownContent source={faq.body_md} />
          </DisclosureRow>
        )}
      </HairlineSection>
    </div>
  );
}
