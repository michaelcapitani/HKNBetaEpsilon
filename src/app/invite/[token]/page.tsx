import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Award, CheckCircle2, FileCheck2, ShieldAlert } from "lucide-react";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { StatusLabel } from "@/components/ui/status-label";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Electee Invitation · IEEE-HKN Beta Epsilon",
  robots: { index: false, follow: false },
};

interface InviteRow {
  id: string;
  semester_id: string | null;
  email: string;
  full_name: string | null;
  degree_track: "undergrad" | "grad";
  status: "invited" | "opened" | "account_created" | "requested" | "approved";
  opened_at: string | null;
}

export default async function ElecteeInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const trimmedToken = token.trim();

  let invite: InviteRow | null = null;
  let semesterName: string | null = null;

  const supabase = createServiceRoleClient();
  if (supabase && trimmedToken) {
    const { data, error } = await supabase
      .from("electee_invitations")
      .select("id, semester_id, email, full_name, degree_track, status, opened_at")
      .eq("invite_token", trimmedToken)
      .maybeSingle();

    if (!error && data) {
      invite = data as InviteRow;

      if (invite.status === "invited") {
        const nowIso = new Date().toISOString();
        await supabase
          .from("electee_invitations")
          .update({ status: "opened", opened_at: nowIso })
          .eq("id", invite.id)
          .eq("status", "invited");
        invite.status = "opened";
        invite.opened_at = nowIso;
      }

      if (invite.semester_id) {
        const { data: semRow } = await supabase
          .from("semesters")
          .select("name")
          .eq("id", invite.semester_id)
          .maybeSingle();
        semesterName = (semRow?.name as string | undefined) ?? null;
      }
    }
  }

  if (!invite) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-20 sm:px-6">
        <div
          className="border-t-4 border p-8 space-y-5"
          style={{
            borderColor: "var(--border-rule)",
            borderTopColor: "var(--brand-scarlet)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-widest" style={{ color: "var(--brand-scarlet)" }}>
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <span>Invitation Link Invalid or Expired</span>
          </div>
          <h1 className="font-editorial text-3xl font-normal">
            We couldn&apos;t find this invitation.
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Please double-check the link from your IEEE-HKN invitation email. If you
            believe this is an error, reach out to the officers at{" "}
            <a
              href="mailto:hkn-officers@umich.edu"
              className="underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              hkn-officers@umich.edu
            </a>
            .
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center px-5 font-ui text-xs font-bold uppercase tracking-wider text-white"
              style={{
                backgroundColor: "#002855",
                borderBottom: "3px solid #FFC72C",
              }}
            >
              Back to Home
            </Link>
            <Link
              href="/requirements"
              className="inline-flex min-h-[44px] items-center border px-5 font-ui text-xs font-bold uppercase tracking-wider"
              style={{
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            >
              View Electee Requirements
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const displayName = invite.full_name?.trim() || "Engineer";
  const trackLabel =
    invite.degree_track === "grad"
      ? "Graduate Electee Track"
      : "Undergraduate Electee Track";

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-4">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            IEEE-Eta Kappa Nu · Beta Epsilon Chapter
          </div>
          <h1 className="font-editorial text-3xl sm:text-5xl font-normal leading-tight">
            Congratulations, {displayName}.
          </h1>
          <p className="max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
            You have been invited to elect <strong>IEEE-Eta Kappa Nu (IEEE-HKN)</strong>{" "}
            Beta Epsilon Chapter, the honor society for Electrical Engineering and Computer
            Science at the University of Michigan
            {semesterName ? ` for ${semesterName}` : ""}.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <StatusLabel tone="info" label={trackLabel} />
            {semesterName && <StatusLabel tone="approved" label={semesterName} />}
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
        <div
          className="border p-6 sm:p-8 space-y-6"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-normal">
              Your Next Steps
            </h2>
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              Invitation issued for{" "}
              <span className="font-tech text-xs font-semibold">{invite.email}</span>
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <div className="border-t-2 pt-4 space-y-2" style={{ borderColor: "#FFC72C" }}>
              <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider" style={{ color: "var(--brand-ieee-blue)" }}>
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Step 1 · Sign In</span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                Sign in with your University of Michigan Google account (
                <code className="font-tech">@umich.edu</code>) to activate your portal
                profile.
              </p>
            </div>

            <div className="border-t-2 pt-4 space-y-2" style={{ borderColor: "var(--border-rule)" }}>
              <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider" style={{ color: "var(--brand-ieee-blue)" }}>
                <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Step 2 · Onboarding</span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                Complete the quick onboarding form with your major, graduation term, and
                privacy preferences.
              </p>
            </div>

            <div className="border-t-2 pt-4 space-y-2" style={{ borderColor: "var(--border-rule)" }}>
              <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider" style={{ color: "var(--brand-ieee-blue)" }}>
                <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Step 3 · Track Progress</span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                Review the {trackLabel.toLowerCase()} requirements and RSVP for upcoming
                service, social, and professional events.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/login?next=/onboarding"
              className="inline-flex min-h-[48px] items-center gap-2 px-6 font-ui text-xs font-bold uppercase tracking-wider text-white"
              style={{
                backgroundColor: "#002855",
                borderBottom: "3px solid #FFC72C",
              }}
            >
              <span>Sign In &amp; Start Onboarding</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/requirements"
              className="inline-flex min-h-[48px] items-center border px-5 font-ui text-xs font-bold uppercase tracking-wider hover:opacity-80"
              style={{
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            >
              View Electee Requirements
            </Link>
          </div>
        </div>

        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter is a Voluntary Student
          Organization (VSO) at the University of Michigan. Questions? Contact{" "}
          <a
            href="mailto:hkn-officers@umich.edu"
            className="underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            hkn-officers@umich.edu
          </a>
          .
        </p>
      </div>
    </div>
  );
}
