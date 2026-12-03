import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { ProfileEditorForm } from "@/components/profile/profile-editor-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Electee Onboarding",
  robots: { index: false, follow: false },
};

export default async function ElecteeOnboardingPage() {
  const profile = await getCurrentProfile();

  if (!profile) {
    redirect("/login?next=/onboarding");
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            IEEE-HKN Beta Epsilon · Electee Onboarding
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Welcome to Your Electee Class
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            Complete your chapter profile so fellow electees, active members,
            and officers can get to know you. Your contact information stays{" "}
            <strong>private</strong> unless you explicitly opt in below.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <ProfileEditorForm profile={profile} mode="onboarding" />
      </div>
    </div>
  );
}
