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
import { BrandAccentRule } from "@/components/ui/brand-accent-rule";
import { SiteHeader } from "@/components/layout/site-header";
import { WedgeFooter } from "@/components/layout/wedge-footer";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { getCurrentProfile } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: {
    default: "IEEE-Eta Kappa Nu (IEEE-HKN) · Beta Epsilon Chapter",
    template: "%s | IEEE-HKN Beta Epsilon",
  },
  description:
    "Official website and member portal for IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter, the EECS honor society at the University of Michigan.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const profile = await getCurrentProfile();

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col antialiased">
        <ThemeProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-[#FFC72C] focus:px-4 focus:py-2 focus:font-ui focus:text-xs focus:font-bold focus:uppercase focus:text-[#002855]"
          >
            Skip to main content
          </a>
          <BrandAccentRule />
          <SiteHeader profile={profile} />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <WedgeFooter />
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
