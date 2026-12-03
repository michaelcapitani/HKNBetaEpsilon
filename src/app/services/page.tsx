import Link from "next/link";
import { ArrowRight, Calendar } from "lucide-react";
import { DisclosureRow } from "@/components/ui/disclosure-row";
import { HairlineSection } from "@/components/ui/hairline-section";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { PageHero } from "@/components/ui/page-hero";
import { QuickFactsBar, type QuickFactItem } from "@/components/ui/quick-facts-bar";
import { getSiteContentMap } from "@/lib/cms/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Student Services · IEEE-HKN Beta Epsilon",
  description:
    "Free EECS peer tutoring, the North Campus dB Cafe, exam review sessions, and chapter bylaws from IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter.",
};

const SERVICE_SECTIONS = [
  { href: "#tutoring", label: "Peer Tutoring" },
  { href: "#db-cafe", label: "The dB Cafe" },
  { href: "#bylaws", label: "Exam Reviews & Bylaws" },
];

const TUTORING_FACTS: QuickFactItem[] = [
  { label: "Location", value: "EECS Building", hint: "North Campus drop-in" },
  { label: "Cost", value: "Free", hint: "All U-M EECS students" },
  { label: "Format", value: "Drop-In", hint: "No appointment needed" },
  { label: "Staff", value: "Beta Epsilon Scholars", hint: "Members & electees" },
];

const SUPPORTED_COURSES = [
  "EECS 203",
  "EECS 215",
  "EECS 216",
  "EECS 270",
  "EECS 280",
  "EECS 281",
  "EECS 311",
  "EECS 312",
  "EECS 370",
];

const DB_CAFE_FACTS: QuickFactItem[] = [
  { label: "Location", value: "EECS Building", hint: "North Campus lounge" },
  { label: "Menu", value: "Coffee, Tea & Snacks", hint: "Quick campus fuel" },
  { label: "Mission", value: "Funds Student Services", hint: "Tutoring & outreach" },
  { label: "Hours", value: "Term Weekdays", hint: "Fall & Winter classes" },
];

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
      <PageHero
        eyebrow={overview?.eyebrow || "Student Services"}
        title={overview?.title || "Serving the Michigan EECS Community"}
        subtitle={
          <MarkdownContent
            source={overview?.body_md || ""}
            className="[&_p]:text-slate-200 [&_strong]:text-white"
          />
        }
      />

      <div
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <nav
          aria-label="Student services sections"
          className="mx-auto flex max-w-6xl flex-wrap gap-2 px-4 sm:gap-6 sm:px-6 lg:px-8"
        >
          {SERVICE_SECTIONS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex min-h-[48px] min-w-[44px] items-center border-b-2 border-transparent px-2 font-ui text-xs font-bold uppercase tracking-wider transition-colors hover:border-[var(--brand-gold)] hover:text-[var(--text-primary)] sm:px-0"
              style={{ color: "var(--text-secondary)" }}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>

      <HairlineSection
        id="tutoring"
        eyebrow={tutoring?.eyebrow || "Academic Support"}
        eyebrowTone="blue"
        title={tutoring?.title || "Free EECS Peer Tutoring"}
        className="scroll-mt-24"
        action={
          <Link
            href="/events"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[2px] bg-[#002855] px-5 py-2.5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90"
            style={{ borderBottom: "3px solid #FFC72C" }}
          >
            <Calendar className="h-4 w-4 shrink-0" aria-hidden={true} />
            <span>View Tutoring Schedule</span>
          </Link>
        }
      >
        <QuickFactsBar items={TUTORING_FACTS} />

        <div className="space-y-3">
          <h3
            className="font-tech text-xs font-bold uppercase tracking-widest"
            style={{ color: "var(--text-muted)" }}
          >
            Supported Core EECS Courses
          </h3>
          <ul
            aria-label="Supported EECS courses"
            className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-2.5"
          >
            {SUPPORTED_COURSES.map((course) => (
              <li
                key={course}
                translate="no"
                className="rounded-[2px] border px-2 py-2 text-center font-tech text-xs font-semibold tracking-wider sm:px-3.5 sm:text-sm"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-primary)",
                }}
              >
                {course}
              </li>
            ))}
          </ul>
        </div>

        <div className="max-w-3xl">
          <MarkdownContent source={tutoring?.body_md || ""} />
        </div>
      </HairlineSection>

      <HairlineSection
        id="db-cafe"
        eyebrow={dbCafe?.eyebrow || "North Campus Lounge"}
        eyebrowTone="gold"
        title={dbCafe?.title || "The dB Cafe"}
        className="scroll-mt-24"
      >
        <QuickFactsBar items={DB_CAFE_FACTS} />

        <div className="max-w-3xl space-y-4">
          <p
            className="text-pretty font-ui text-sm font-medium leading-relaxed sm:text-base"
            style={{ color: "var(--text-primary)" }}
          >
            Stop by between classes for affordable coffee, tea, and snacks staffed by IEEE-Eta Kappa Nu (IEEE-HKN) members and electees.
          </p>
          <MarkdownContent source={dbCafe?.body_md || ""} />
        </div>
      </HairlineSection>

      <HairlineSection
        id="bylaws"
        eyebrow={bylaws?.eyebrow || "Governance & Resources"}
        eyebrowTone="scarlet"
        title={bylaws?.title || "Review Sessions & Chapter Bylaws"}
        className="scroll-mt-24"
      >
        <div
          className="space-y-4 rounded-[2px] border p-5 sm:p-6"
          style={{
            borderColor: "var(--border-rule)",
            borderTop: "3px solid var(--brand-scarlet)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="space-y-1.5">
            <div
              className="font-tech text-xs font-bold uppercase tracking-widest"
              style={{ color: "var(--brand-scarlet)" }}
            >
              Pre-Exam Support
            </div>
            <h3
              className="font-editorial text-xl font-normal sm:text-2xl"
              style={{ color: "var(--text-primary)" }}
            >
              Midterm &amp; Final Exam Review Sessions
            </h3>
            <p
              className="max-w-2xl text-pretty text-sm leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Beta Epsilon hosts live review sessions and walkthroughs for core EECS courses before major exams. Check the chapter calendar for upcoming rooms and times.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/events"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[2px] bg-[#002855] px-5 py-2.5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90"
              style={{ borderBottom: "3px solid #FFC72C" }}
            >
              <span>Browse Upcoming Reviews</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden={true} />
            </Link>
            <Link
              href="/leadership"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] border px-5 py-2.5 font-ui text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-canvas)]"
              style={{
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            >
              Contact Chapter Officers
            </Link>
          </div>
        </div>

        <DisclosureRow
          title="Chapter Bylaws & VSO Governance"
          meta="Public Transparency"
        >
          <div className="max-w-3xl space-y-4">
            <MarkdownContent source={bylaws?.body_md || ""} />
            <p
              className="border-t pt-3 font-tech text-xs leading-relaxed"
              style={{
                borderColor: "var(--border-rule)",
                color: "var(--text-muted)",
              }}
            >
              IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter operates as a Voluntary Student Organization (VSO) at the University of Michigan.
            </p>
          </div>
        </DisclosureRow>
      </HairlineSection>
    </div>
  );
}
