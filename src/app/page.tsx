import Link from "next/link";
import { TripleDiamondBackdrop } from "@/components/ui/triple-diamond";
import { CapacityBar } from "@/components/ui/capacity-bar";

const LEGACY_STATS = [
  { value: "1941", label: "Chapter Founded", tone: "default" as const },
  { value: "180+", label: "Active Members", tone: "default" as const },
  { value: "1,200+", label: "Annual Service Hours", tone: "blue" as const },
  { value: "20+", label: "Corporate Partners", tone: "gold" as const },
];

const CAMPUS_SERVICES = [
  {
    title: "200/300-Level EECS Tutoring",
    action: "Services →",
    description:
      "Weekly drop-in help sessions and exam reviews across core digital logic, circuits, and software courses.",
  },
  {
    title: "dB Cafe (2306 EECS)",
    action: "Hours →",
    description:
      "Student-operated study lounge and cafe fostering community and late-night collaboration across EE, CE, and CS.",
  },
  {
    title: "Corporate & IEEE Recruiting",
    action: "Partner →",
    description:
      "Tech talks, sponsorship tiers, and expiring recruiter links to our opt-in Member Résumé Book.",
  },
];

const SAMPLE_EVENTS = [
  {
    month: "DEC",
    day: "05",
    title: "EECS 270 / 280 Exam Review Night",
    meta: "1670 Beyster · Service · 2.0 hrs · 2 Shifts",
    filled: 7,
    capacity: 10,
    readout: "7 / 10 FILLED",
  },
  {
    month: "DEC",
    day: "08",
    title: "Silicon Architecture Tech Talk",
    meta: "1303 EECS · Professional · Open to @umich.edu",
    filled: 34,
    capacity: 60,
    readout: "34 / 60 RSVP",
  },
  {
    month: "DEC",
    day: "10",
    title: "End-of-Semester Board Game Social",
    meta: "dB Cafe (2306 EECS) · Social · 1.0 credit",
    filled: 18,
    capacity: 20,
    readout: "18 / 20 RSVP",
  },
];

export default function HomePage() {
  return (
    <div>
      {/* Full-Bleed IEEE-HKN Navy Hero Band */}
      <section className="relative overflow-hidden bg-[#002855] text-white">
        <TripleDiamondBackdrop
          onNavy
          className="absolute -bottom-8 -right-6 h-72 w-96"
        />

        <div className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 items-end gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:px-8">
          <div className="space-y-5 lg:col-span-8">
            <div className="font-tech text-xs font-semibold uppercase tracking-widest text-[#FFC72C]">
              Beta Epsilon Chapter · University of Michigan EECS · Est. 1941
            </div>

            <h1 className="font-editorial text-3xl font-normal leading-tight text-white sm:text-5xl">
              Excellence in Scholarship, Character &amp; Attitude.
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
              The Beta Epsilon Chapter of{" "}
              <strong className="font-semibold text-white">
                IEEE-Eta Kappa Nu (IEEE-HKN)
              </strong>{" "}
              recognizes Michigan EECS students for superior scholarship,
              character, and attitude—serving campus through peer tutoring, dB
              Cafe, technical outreach, and corporate partnerships.
            </p>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href="#requirements"
                className="inline-flex min-h-[44px] items-center justify-center bg-[#FFC72C] px-5 font-ui text-xs font-bold uppercase tracking-wider text-[#002855] transition-opacity hover:opacity-90"
              >
                Membership Requirements
              </a>
              <a
                href="#events"
                className="inline-flex min-h-[44px] items-center justify-center border border-white/55 px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-white/10"
              >
                Chapter Calendar →
              </a>
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center justify-center px-2 font-ui text-xs font-semibold uppercase tracking-wider text-[#FFC72C] underline underline-offset-4 hover:text-white"
              >
                Member Sign In
              </Link>
            </div>
          </div>

          <div className="hidden space-y-4 border-l border-white/25 pl-6 lg:col-span-4 lg:block">
            <div className="ieee-wedge-corner-br flex aspect-[4/3] w-full flex-col justify-between border border-white/20 bg-[#001B3A] p-4">
              <span className="font-tech text-xs font-semibold uppercase tracking-wider text-[#FFC72C]">
                Chapter Media · Phase 1
              </span>
              <p className="text-xs leading-snug text-[#CBD5E1]">
                Original Beta Epsilon chapter photography + official full-color
                IEEE-HKN Crest uploaded via the Admin CMS.
              </p>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-ui font-semibold text-white">
                IEEE-HKN Outstanding Chapter
              </span>
              <span className="bg-[#BA0C2F] px-2 py-0.5 font-tech font-bold text-white">
                2026
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Quantified Legacy Strip (4-col desktop, 2x2 mobile) */}
      <section
        className="border-b"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-canvas)",
        }}
      >
        <div className="mx-auto grid max-w-6xl grid-cols-2 px-4 sm:grid-cols-4 sm:px-6 lg:px-8">
          {LEGACY_STATS.map((stat, idx) => (
            <div
              key={stat.label}
              className={`py-5 ${
                idx < 2 ? "border-b sm:border-b-0" : ""
              } ${idx % 2 === 0 ? "border-r pr-4" : "pl-4 sm:px-6"} ${
                idx === 1 ? "sm:border-r" : ""
              } ${idx === 3 ? "sm:pl-6" : ""}`}
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div
                className="font-tech text-2xl font-bold sm:text-3xl"
                style={{
                  color:
                    stat.tone === "blue"
                      ? "var(--brand-ieee-blue)"
                      : stat.tone === "gold"
                        ? "var(--brand-gold-ink)"
                        : "var(--text-primary)",
                }}
              >
                {stat.value}
              </div>
              <div
                className="mt-1 font-ui text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Two-Column Editorial Section: Campus Services & Upcoming Events */}
      <section
        id="requirements"
        className="border-b"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-canvas)",
        }}
      >
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Left Column: Campus Impact */}
          <div className="space-y-5 lg:col-span-5">
            <div>
              <div
                className="font-tech text-xs font-bold uppercase tracking-widest"
                style={{ color: "var(--brand-scarlet)" }}
              >
                Campus Impact
              </div>
              <h2 className="mt-1 font-editorial text-2xl font-normal sm:text-3xl">
                Serving Michigan EECS
              </h2>
            </div>

            <div
              className="divide-y border-b border-t"
              style={{ borderColor: "var(--border-rule)" }}
            >
              {CAMPUS_SERVICES.map((svc) => (
                <div
                  key={svc.title}
                  className="space-y-1.5 py-4"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-ui text-sm font-bold sm:text-base">
                      {svc.title}
                    </h3>
                    <span
                      className="font-tech text-xs font-semibold uppercase"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      {svc.action}
                    </span>
                  </div>
                  <p
                    className="text-sm leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {svc.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Upcoming Multi-Shift Schedule Preview */}
          <div id="events" className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div
                  className="font-tech text-xs font-bold uppercase tracking-widest"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Upcoming Schedule
                </div>
                <h2 className="mt-1 font-editorial text-2xl font-normal sm:text-3xl">
                  Next Chapter Events
                </h2>
              </div>
              <span
                className="font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Live Events · Phase 3
              </span>
            </div>

            <div
              className="divide-y border-b border-t"
              style={{ borderColor: "var(--border-rule)" }}
            >
              {SAMPLE_EVENTS.map((ev) => (
                <div
                  key={ev.title}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <div className="flex items-start gap-4">
                    <div className="w-11 shrink-0">
                      <div
                        className="font-tech text-xs font-bold uppercase"
                        style={{ color: "var(--brand-ieee-blue)" }}
                      >
                        {ev.month}
                      </div>
                      <div className="font-tech text-xl font-bold leading-none">
                        {ev.day}
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <h3 className="font-ui text-sm font-bold sm:text-base">
                        {ev.title}
                      </h3>
                      <p
                        className="text-xs sm:text-sm"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {ev.meta}
                      </p>
                    </div>
                  </div>

                  <CapacityBar
                    filled={ev.filled}
                    capacity={ev.capacity}
                    label={ev.readout}
                    className="w-full sm:w-32 shrink-0"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Corporate Partnerships Band */}
      <section
        id="companies"
        style={{ backgroundColor: "var(--bg-surface)" }}
      >
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="max-w-xl space-y-1.5">
            <div
              className="font-tech text-xs font-bold uppercase tracking-widest"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Corporate &amp; Recruiting Partners
            </div>
            <h2 className="font-editorial text-2xl font-normal">
              Connect With Top Michigan EECS Talent
            </h2>
            <p
              className="text-sm leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Sponsor a technical workshop, host an info session, or request an
              expiring recruiter link to our opt-in Member Résumé Book.
            </p>
          </div>

          <a
            href="mailto:hkn-officers@umich.edu?subject=IEEE-HKN%20Beta%20Epsilon%20Corporate%20Partnership"
            className="inline-flex min-h-[44px] w-full items-center justify-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-[#FFC72C] transition-opacity hover:opacity-90 sm:w-auto"
            style={{ borderLeft: "4px solid #FFC72C" }}
          >
            Partner With Beta Epsilon →
          </a>
        </div>
      </section>
    </div>
  );
}
