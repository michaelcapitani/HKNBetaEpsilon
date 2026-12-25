import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { sanitizeRedirectPath } from "@/lib/auth/policy";
import { ProfileEditorForm } from "@/components/profile/profile-editor-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Electee Onboarding",
  robots: { index: false, follow: false },
};

export default async function ElecteeOnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const profile = await getCurrentProfile();
  const { next } = await searchParams;
  const nextPath = sanitizeRedirectPath(next);

  if (!profile) {
    const target =
      nextPath && nextPath !== "/"
        ? `/onboarding?next=${encodeURIComponent(nextPath)}`
        : "/onboarding";
    redirect(`/login?next=${encodeURIComponent(target)}`);
  }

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
            Electee Onboarding
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal text-balance">
            Welcome to Your Electee Class
          </h1>
          <p
            className="max-w-[75ch] text-sm leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Confirm a few essentials so we can set up your credit tracker. Your
            contact details stay <strong>private</strong> unless you explicitly
            opt in below.
          </p>
        </div>
      </section>

      <div className="mx-auto w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-14">
        <ProfileEditorForm
          profile={profile}
          mode="onboarding"
          nextPath={nextPath !== "/" ? nextPath : undefined}
        />
      </div>
    </div>
  );
}
