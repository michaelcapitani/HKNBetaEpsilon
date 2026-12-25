import type { Metadata } from "next";
import { Calendar, ExternalLink, FileText, Mail, Users } from "lucide-react";
import { sanitizeLinkUrl } from "@/lib/auth/policy";
import { HairlineSection } from "@/components/ui/hairline-section";
import { DisclosureRow } from "@/components/ui/disclosure-row";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { StatusLabel } from "@/components/ui/status-label";
import { TripleDiamondWatermark } from "@/components/ui/triple-diamond-watermark";
import { getSiteContentMap, getSponsors } from "@/lib/cms/queries";
import type { SponsorTier } from "@/lib/cms/types";
import { buildCompaniesJsonLd } from "@/lib/seo/site-url";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Host Campus Recruiting Events & Tech Talks at UMich EECS",
  description:
    "Partner with IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon at the University of Michigan to host on-campus tech talks, recruiting info sessions, coffee chats, and access our opt-in EE, CE, and CS Résumé Book.",
  keywords: [
    "University of Michigan engineering corporate sponsorship",
    "UMich EECS recruiting events",
    "host tech talk University of Michigan",
    "UMich computer science student org recruiting",
    "UMich electrical engineering student organization sponsorship",
    "UMich EECS resume book",
    "campus recruiting University of Michigan North Campus",
    "IEEE-HKN Beta Epsilon corporate relations",
  ],
  alternates: { canonical: "/companies" },
  openGraph: {
    title: "Host Campus Recruiting Events & Tech Talks at UMich EECS | IEEE-HKN",
    description:
      "Connect with top University of Michigan EE, CE, and CS students through on-campus tech talks, recruiting mixers, and our opt-in Résumé Book.",
    url: "/companies",
  },
  twitter: {
    card: "summary_large_image",
    title: "Host Campus Recruiting Events at UMich EECS | IEEE-HKN Beta Epsilon",
    description:
      "Host tech talks, recruiting sessions, and access the UMich IEEE-HKN EECS Résumé Book.",
  },
};

const TIER_RANK: Record<SponsorTier, number> = {
  platinum: 1,
  gold: 2,
  silver: 3,
  bronze: 4,
};

const TIER_LABELS: Record<SponsorTier, string> = {
  platinum: "Platinum Partner",
  gold: "Gold Partner",
  silver: "Silver Partner",
  bronze: "Bronze Partner",
};

function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

export default async function CompaniesPage() {
  const [content, sponsors] = await Promise.all([
    getSiteContentMap([
      "companies_overview",
      "companies_faq",
      "companies_sponsorship_packet",
    ]),
    getSponsors(),
  ]);

  const overview = content.companies_overview;
  const faq = content.companies_faq;
  const packetUrl = sanitizeLinkUrl(
    content.companies_sponsorship_packet?.body_md?.trim()
  );

  const sortedPartners = [...sponsors]
    .filter((s) => !/^become a\b/i.test(s.name.trim()))
    .sort(
      (a, b) =>
        (TIER_RANK[a.tier] ?? 99) - (TIER_RANK[b.tier] ?? 99) ||
        a.sort_order - b.sort_order ||
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
    );

  const jsonLd = buildCompaniesJsonLd();

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      {/* Persuade Flagship Full-Bleed Navy Masthead (T1.1 / T2.2) */}
      <section className="relative overflow-hidden bg-[#002855] text-white">
        <TripleDiamondWatermark
          variant="onNavy"
          opacity={0.34}
          className="absolute -right-8 -top-6 hidden h-40 w-auto lg:block"
        />
        <div className="relative mx-auto grid w-full gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-end lg:px-10 xl:px-14">
          <div className="space-y-4 lg:col-span-8">
            <div className="border-l-4 border-[#FFC72C] pl-3 font-tech text-xs font-semibold uppercase tracking-wider text-[#FFC72C]">
              {overview?.eyebrow || "Corporate Relations"}
            </div>
            <h1 className="font-editorial text-3xl sm:text-5xl font-normal text-balance">
              {overview?.title || "Partner With Michigan EECS Top Talent"}
            </h1>
            <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-slate-200">
              Connect directly with EE, CE, and CS scholars through tech talks,
              recruiting mixers, and our opt-in chapter Résumé Book.
            </p>
            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap">
              <a
                href="mailto:hkn-officers@umich.edu?subject=IEEE-HKN%20Beta%20Epsilon%20Corporate%20Event%20Inquiry"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#FFC72C] px-6 font-ui text-sm font-bold text-[#002855] transition-opacity hover:opacity-90 sm:w-auto sm:justify-start"
              >
                <Mail className="h-4 w-4 shrink-0" aria-hidden={true} />
                <span>Host an Event With Us</span>
              </a>
              <a
                href="#sponsors"
                className="inline-flex min-h-[48px] w-full items-center justify-center border border-white/35 px-6 font-ui text-sm font-semibold text-white transition-colors hover:bg-white/10 sm:w-auto sm:justify-start"
              >
                {sortedPartners.length > 0
                  ? "Corporate Partners"
                  : "Sponsorship Tiers"}
              </a>
              {packetUrl ? (
                <a
                  href={packetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 border border-white/35 px-6 font-ui text-sm font-semibold text-white transition-colors hover:bg-white/10 sm:w-auto sm:justify-start"
                >
                  <FileText className="h-4 w-4 shrink-0" aria-hidden={true} />
                  <span>Sponsorship Packet (PDF)</span>
                </a>
              ) : (
                <a
                  href="mailto:hkn-officers@umich.edu?subject=IEEE-HKN%20Beta%20Epsilon%20Sponsorship%20Packet%20Request"
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 border border-white/30 px-6 font-ui text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10 sm:w-auto sm:justify-start"
                >
                  <FileText className="h-4 w-4 shrink-0" aria-hidden={true} />
                  <span>Sponsorship Packet (PDF · In Progress)</span>
                </a>
              )}
            </div>
          </div>

          <aside className="border-l-2 border-[#FFC72C]/70 pl-4 lg:col-span-4 lg:text-right lg:border-l-0 lg:border-r-2 lg:pl-0 lg:pr-4 space-y-1">
            <div className="font-tech text-2xl sm:text-3xl font-bold tabular-nums text-[#FFC72C]">
              Top 25%–33% EECS
            </div>
            <div className="font-ui text-xs font-semibold uppercase tracking-wider text-slate-200">
              Opt-In Résumé Book · Typical 2-Day Response
            </div>
          </aside>
        </div>

        <div className="flex w-full" aria-hidden="true">
          <div className="ieee-wedge-right h-2 w-[40%] bg-[#FFC72C]" />
          <div className="h-2 flex-1 bg-[#001B3A]" />
        </div>
      </section>

      {/* Event-First Partnership Formats */}
      <HairlineSection
        eyebrow="Company Events"
        eyebrowTone="blue"
        title="How Companies Engage With Beta Epsilon"
      >
        <div className="space-y-6">
          <div
            className="grid divide-y border md:grid-cols-3 md:divide-x md:divide-y-0"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div className="p-6 space-y-2.5" style={{ borderColor: "var(--border-rule)" }}>
              <Calendar
                className="h-5 w-5"
                style={{ color: "var(--brand-ieee-blue)" }}
                aria-hidden={true}
              />
              <h2 className="font-editorial text-xl">
                Tech Talks &amp; Info Sessions
              </h2>
              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                Share your engineering stack, technical deep dives, and
                internship or full-time roles on North Campus.
              </p>
            </div>

            <div className="p-6 space-y-2.5" style={{ borderColor: "var(--border-rule)" }}>
              <Users
                className="h-5 w-5"
                style={{ color: "var(--status-pending)" }}
                aria-hidden={true}
              />
              <h2 className="font-editorial text-xl">
                Recruiting Mixers &amp; Coffee Chats
              </h2>
              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                Meet top EE, CE, and CS juniors, seniors, and grad students via
                coffee chats, résumé reviews, or mock interviews.
              </p>
            </div>

            <div className="p-6 space-y-2.5" style={{ borderColor: "var(--border-rule)" }}>
              <FileText
                className="h-5 w-5"
                style={{ color: "var(--brand-scarlet)" }}
                aria-hidden={true}
              />
              <h2 className="font-editorial text-xl">Opt-In Résumé Book</h2>
              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                Filterable recruiter access to résumés from electees and active
                members seeking internships and full-time roles.
              </p>
              <StatusLabel tone="approved" label="Direct link · no login required" />
            </div>
          </div>

          {overview?.body_md && (
            <DisclosureRow label="Detailed Partnership Overview & Formats">
              <div className="max-w-3xl">
                <MarkdownContent source={overview.body_md} />
              </div>
            </DisclosureRow>
          )}
        </div>
      </HairlineSection>

      {/* Corporate Partners Wall or Honest Sponsorship Inquiry */}
      <HairlineSection
        id="sponsors"
        surface="alt"
        eyebrow={
          sortedPartners.length > 0
            ? "Partners & Event Hosts"
            : "Sponsorship Tiers"
        }
        eyebrowTone="gold"
        title={
          sortedPartners.length > 0
            ? "Companies We Work With"
            : "Support Beta Epsilon Student Services"
        }
      >
        {sortedPartners.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {sortedPartners.map((partner) => {
              const safeHref = sanitizeLinkUrl(partner.website_url, {
                allowMailto: true,
              });
              const isHttp =
                Boolean(safeHref) &&
                (safeHref!.startsWith("https://") ||
                  safeHref!.startsWith("http://"));

              return (
                <div
                  key={partner.id}
                  className="flex flex-col justify-between border-t-2 pt-5 space-y-4"
                  style={{ borderColor: "var(--brand-ieee-blue)" }}
                >
                  <div className="space-y-3">
                    {partner.logo_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={partner.logo_url}
                        alt={`${partner.name} logo`}
                        width={180}
                        height={40}
                        loading="lazy"
                        decoding="async"
                        className="h-10 max-w-[180px] object-contain"
                      />
                    )}
                    <div className="space-y-1">
                      <div
                        className="font-tech text-xs font-bold uppercase tracking-wider"
                        style={{ color: "var(--brand-gold-ink)" }}
                      >
                        {TIER_LABELS[partner.tier]}
                      </div>
                      <h3 className="font-editorial text-xl">{partner.name}</h3>
                    </div>
                    {partner.description && (
                      <p
                        className="text-sm leading-relaxed"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {partner.description}
                      </p>
                    )}
                  </div>

                  {safeHref && (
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
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div
            className="grid divide-y border md:grid-cols-3 md:divide-x md:divide-y-0"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <div className="p-5 space-y-1.5" style={{ borderColor: "var(--border-rule)" }}>
              <div
                className="font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                01 · Platinum
              </div>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                Premier event visibility, dedicated tech talk, and full opt-in
                Résumé Book access.
              </p>
            </div>
            <div className="p-5 space-y-1.5" style={{ borderColor: "var(--border-rule)" }}>
              <div
                className="font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--brand-gold-ink)" }}
              >
                02 · Gold
              </div>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                Featured sponsor wall placement and campus recruiting session
                coordination.
              </p>
            </div>
            <div className="p-5 space-y-1.5" style={{ borderColor: "var(--border-rule)" }}>
              <div
                className="font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--brand-scarlet)" }}
              >
                03 · Silver
              </div>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                Direct support for free EECS peer tutoring, exam reviews, and
                K-12 STEM outreach.
              </p>
            </div>
          </div>
        )}
      </HairlineSection>

      {/* Compact Partner Inquiry Strip */}
      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto flex w-full flex-col gap-5 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10 xl:px-14">
          <div className="max-w-2xl space-y-2">
            <div
              className="font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--brand-scarlet)" }}
            >
              {faq?.eyebrow || "Get In Touch"} · Typical Response: 2 Business Days
            </div>
            <h2 className="font-editorial text-2xl">
              {faq?.title || "Corporate Inquiries & Contact"}
            </h2>
            <div className="text-sm">
              <MarkdownContent source={faq?.body_md || ""} />
            </div>
          </div>
          <a
            href="mailto:hkn-officers@umich.edu?subject=IEEE-HKN%20Beta%20Epsilon%20Corporate%20Event%20Inquiry"
            className="inline-flex min-h-[48px] shrink-0 items-center bg-[#002855] px-6 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
          >
            Email hkn-officers@umich.edu →
          </a>
        </div>
      </section>
    </div>
  );
}
