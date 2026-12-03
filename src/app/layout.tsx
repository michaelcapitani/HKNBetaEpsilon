import type { Metadata } from "next";
import "@fontsource/open-sans/400.css";
import "@fontsource/open-sans/600.css";
import "@fontsource/open-sans/700.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/ibm-plex-mono/700.css";
import "@fontsource/source-serif-4/400.css";
import "@fontsource/source-serif-4/600.css";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { KeyboardShortcutsProvider } from "@/components/layout/keyboard-shortcuts";
import { BrandAccentRule } from "@/components/ui/brand-accent-rule";
import { SiteHeader } from "@/components/layout/site-header";
import { WedgeFooter } from "@/components/layout/wedge-footer";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { getCurrentProfile } from "@/lib/supabase/server";
import {
  buildOrganizationJsonLd,
  getSiteUrl,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_SHORT_NAME,
} from "@/lib/seo/site-url";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "IEEE-Eta Kappa Nu (IEEE-HKN) · Beta Epsilon Chapter",
    template: `%s | ${SITE_SHORT_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_SHORT_NAME,
  keywords: [
    "IEEE-HKN",
    "IEEE-Eta Kappa Nu",
    "Beta Epsilon Chapter",
    "University of Michigan",
    "EECS Honor Society",
    "Michigan EECS Tutoring",
    "UMich Engineering Honor Society",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: SITE_NAME,
    title: "IEEE-Eta Kappa Nu (IEEE-HKN) · Beta Epsilon Chapter",
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "IEEE-Eta Kappa Nu (IEEE-HKN) · Beta Epsilon Chapter",
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const organizationJsonLd = buildOrganizationJsonLd(siteUrl);

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const profile = await getCurrentProfile();

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd),
          }}
        />
        <ThemeProvider>
          <KeyboardShortcutsProvider profile={profile}>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-[#FFC72C] focus:px-4 focus:py-2 focus:font-ui focus:text-xs focus:font-bold focus:uppercase focus:text-[#002855]"
            >
              Skip to main content
            </a>
            <BrandAccentRule />
            <SiteHeader profile={profile} />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <WedgeFooter />
          </KeyboardShortcutsProvider>
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
