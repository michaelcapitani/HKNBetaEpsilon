import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { canManagePhotocomp, isHknMember } from "@/lib/auth/policy";
import {
  getPhotocompRounds,
  getPhotocompSubmissions,
} from "@/lib/photocomp/queries";
import { HairlineSection } from "@/components/ui/hairline-section";
import { PhotocompClient } from "@/components/photocomp/photocomp-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chapter Photocomp",
  description:
    "Member-only photo submission portal and gallery for IEEE-HKN Beta Epsilon.",
  robots: { index: false, follow: false },
};

export default async function PhotocompPage({
  searchParams,
}: {
  searchParams: Promise<{ round?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/photocomp");

  if (!isHknMember(profile)) {
    return (
      <div>
        <section className="bg-[#002855] text-white">
          <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
            <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
              Member Portal · Photocomp
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
              IEEE-HKN Membership Required
            </h1>
          </div>
        </section>
        <HairlineSection
          eyebrow="Members Only"
          eyebrowTone="gold"
          title="Chapter Photocomp Gallery"
        >
          <p className="text-sm max-w-xl" style={{ color: "var(--text-secondary)" }}>
            The Photocomp upload portal and gallery are open to IEEE-HKN Beta
            Epsilon electees, active members, alumni, and officers.
          </p>
        </HairlineSection>
      </div>
    );
  }

  const params = await searchParams;
  const canManage = canManagePhotocomp(profile);
  const rounds = await getPhotocompRounds(false);
  const activeRound =
    rounds.find((r) => r.id === params.round) ??
    rounds.find((r) => r.status === "open") ??
    rounds[0] ??
    null;

  const submissions = activeRound
    ? await getPhotocompSubmissions(activeRound.id, false)
    : [];

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
              Member Portal · Chapter Photocomp
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
              Photocomp Submissions &amp; Gallery
            </h1>
            <p className="text-sm text-slate-200">
              Upload and browse chapter photos from IEEE-HKN Beta Epsilon
              events, tutoring, dB Cafe shifts, and socials.
            </p>
          </div>

          {canManage && (
            <Link
              href="/admin/photocomp"
              className="inline-flex min-h-[44px] items-center border border-[#FFC72C] px-4 font-ui text-xs font-bold uppercase tracking-wider text-[#FFC72C] hover:bg-white/10"
            >
              Manage Rounds &amp; Export ZIP →
            </Link>
          )}
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1680px] px-4 py-8 sm:px-6 lg:px-10">
        <PhotocompClient
          rounds={rounds}
          activeRoundId={activeRound?.id ?? ""}
          submissions={submissions}
          currentProfileId={profile.id}
          canManage={canManage}
        />
      </div>
    </div>
  );
}
