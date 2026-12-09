import Image from "next/image";
import Link from "next/link";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { getSiteContentMap } from "@/lib/cms/queries";

export const revalidate = 300;

export const metadata = {
  title: "Student Services",
  description:
    "Free EECS peer tutoring, exam review sessions, and the North Campus dB Cafe from IEEE-Eta Kappa Nu Beta Epsilon.",
  alternates: { canonical: "/services" },
};

export default async function ServicesPage() {
  const content = await getSiteContentMap([
    "services_overview",
    "services_tutoring",
    "services_db_cafe",
  ]);

  const overview = content.services_overview;
  const tutoring = content.services_tutoring;
  const dbCafe = content.services_db_cafe;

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
            {overview?.eyebrow || "Student Services"}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            {overview?.title || "Serving the Michigan EECS Community"}
          </h1>
          <div className="max-w-3xl">
            <MarkdownContent source={overview?.body_md || ""} />
          </div>
        </div>
      </section>

      <HairlineSection title="Core North Campus Services">
        <div
          className="grid gap-12 lg:grid-cols-2 lg:divide-x"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {/* Peer Tutoring Column */}
          <div id="tutoring" className="space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <div
                  className="font-tech text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  {tutoring?.eyebrow || "01 · Academic Support"}
                </div>
                <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-normal">
                  {tutoring?.title || "EECS Peer Tutoring & Exam Reviews"}
                </h2>
              </div>
            </div>

            <MarkdownContent source={tutoring?.body_md || ""} />

            <div className="pt-2">
              <Link
                href="/tutoring"
                className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-sm font-semibold text-white transition-colors hover:bg-[#001B3A]"
              >
                View Tutoring Schedule &amp; Tutors →
              </Link>
            </div>
          </div>

          {/* The dB Cafe Column */}
          <div id="db-cafe" className="space-y-5 lg:pl-12">
            <div>
              <div
                className="font-tech text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--brand-gold-ink)" }}
              >
                {dbCafe?.eyebrow || "02 · EECS Building Counter"}
              </div>
              <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-normal">
                {dbCafe?.title || "The dB Cafe"}
              </h2>
            </div>

            <div
              className="overflow-hidden border"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <Image
                src="/images/db-cafe.jpg"
                alt="The dB Cafe counter in the EECS Building on North Campus"
                width={960}
                height={540}
                sizes="(max-width: 1024px) 100vw, 46vw"
                className="aspect-[16/9] w-full object-cover"
              />
            </div>

            <MarkdownContent source={dbCafe?.body_md || ""} />

            <div className="pt-2">
              <Link
                href="/db-cafe"
                className="inline-flex min-h-[44px] items-center border px-5 font-ui text-sm font-semibold transition-colors hover:bg-[var(--bg-surface)]"
                style={{
                  borderColor: "var(--brand-ieee-blue)",
                  color: "var(--brand-ieee-blue)",
                }}
              >
                View Hours &amp; Menu →
              </Link>
            </div>
          </div>
        </div>
      </HairlineSection>
    </div>
  );
}
