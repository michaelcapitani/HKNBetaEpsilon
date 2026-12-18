import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/supabase/server";
import { FeedbackFormClient } from "@/components/feedback/feedback-form-client";
import type { FeedbackCategory } from "@/app/feedback/actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Submit Feedback & Report an Issue",
  description:
    "Report a website bug, share feedback, or suggest a feature for the IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter website at the University of Michigan.",
  alternates: { canonical: "/feedback" },
};

function parseCategory(raw: string | undefined): FeedbackCategory {
  if (raw === "feedback" || raw === "feature" || raw === "bug") return raw;
  return "bug";
}

export default async function FeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; category?: string }>;
}) {
  const [profile, params] = await Promise.all([
    getCurrentProfile(),
    searchParams,
  ]);

  const initialCategory = parseCategory(params.category?.toLowerCase());
  const initialPageUrl =
    typeof params.from === "string" && params.from.startsWith("/")
      ? params.from.slice(0, 500)
      : "";

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-3">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            IEEE-Eta Kappa Nu · Beta Epsilon Chapter
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Submit Feedback &amp; Report an Issue
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-200">
            Found a broken link, accessibility issue, or have an idea to improve
            the IEEE-HKN Beta Epsilon website? Let our website administrators
            know below — no GitHub account required.
          </p>
        </div>
      </section>

      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:px-10 space-y-6">
        <FeedbackFormClient
          initialCategory={initialCategory}
          initialPageUrl={initialPageUrl}
          initialName={profile?.full_name ?? ""}
          initialEmail={profile?.email ?? ""}
          isSignedIn={Boolean(profile)}
        />

        <div
          className="border-t pt-5 text-xs leading-relaxed"
          style={{
            borderColor: "var(--border-rule)",
            color: "var(--text-muted)",
          }}
        >
          Need an urgent chapter response regarding events, tutoring, or
          membership? Email{" "}
          <a
            href="mailto:hkn-officers@umich.edu"
            className="font-semibold underline underline-offset-2"
          >
            hkn-officers@umich.edu
          </a>{" "}
          or visit our{" "}
          <Link href="/leadership" className="font-semibold underline underline-offset-2">
            Officer Leadership page
          </Link>
          .
        </div>
      </div>
    </div>
  );
}
