import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { AuthProfileProvider } from "@/components/providers/auth-profile-provider";
import { KeyboardShortcutsProvider } from "@/components/layout/keyboard-shortcuts";
import { BrandAccentRule } from "@/components/ui/brand-accent-rule";
import { ViewAsBanner } from "@/components/layout/view-as-banner";
import { SiteHeader } from "@/components/layout/site-header";
import { WedgeFooter } from "@/components/layout/wedge-footer";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import {
  buildOrganizationJsonLd,
  getSiteUrl,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_SHORT_NAME,
} from "@/lib/seo/site-url";

const openSans = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/open-sans/files/open-sans-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/open-sans/files/open-sans-latin-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/open-sans/files/open-sans-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  display: "swap",
  variable: "--font-open-sans",
});

const ibmPlexSans = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  display: "swap",
  preload: false,
  variable: "--font-ibm-plex-sans",
});

const ibmPlexMono = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  display: "swap",
  preload: false,
  variable: "--font-ibm-plex-mono",
});

const sourceSerif4 = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
  ],
  display: "swap",
  preload: false,
  variable: "--font-source-serif-4",
});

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
  verification: {
    google: "cIk0wDJujIKFWP8-cTFP2MH2_RlD_UrnK8rltwHTHP4",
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

function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${openSans.variable} ${ibmPlexSans.variable} ${ibmPlexMono.variable} ${sourceSerif4.variable}`}
    >
      <body className="flex min-h-dvh flex-col antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: safeJsonLd(organizationJsonLd),
          }}
        />
        <ThemeProvider>
          <AuthProfileProvider>
            <KeyboardShortcutsProvider>
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-[#FFC72C] focus:px-4 focus:py-2 focus:font-ui focus:text-xs focus:font-bold focus:uppercase focus:text-[#002855]"
              >
                Skip to main content
              </a>
              <BrandAccentRule />
              <ViewAsBanner />
              <SiteHeader />
              <main id="main-content" className="flex-1">
                {children}
              </main>
              <WedgeFooter />
            </KeyboardShortcutsProvider>
          </AuthProfileProvider>
        </ThemeProvider>
        {process.env.VERCEL === "1" && (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        )}
      </body>
    </html>
  );
}
