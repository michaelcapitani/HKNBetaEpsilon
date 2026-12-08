import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canAccessAdminConsole, canManagePhotocomp } from "@/lib/auth/policy";
import {
  getPhotocompRounds,
  getPhotocompSubmissions,
} from "@/lib/photocomp/queries";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { PhotocompAdminClient } from "@/components/admin/photocomp-admin-client";

export const dynamic = "force-dynamic";

export default async function AdminPhotocompPage({
  searchParams,
}: {
  searchParams: Promise<{ round?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/admin/photocomp");
  if (!canAccessAdminConsole(profile)) redirect("/admin");
  if (!canManagePhotocomp(profile)) redirect("/admin");

  const params = await searchParams;
  const supabase = await createServerSupabaseClient();
  const [rounds, semestersRes] = await Promise.all([
    getPhotocompRounds(true),
    supabase
      ? supabase
          .from("semesters")
          .select("id, name, is_active")
          .order("start_date", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const activeRound =
    rounds.find((r) => r.id === params.round) ?? rounds[0] ?? null;
  const submissions = activeRound
    ? await getPhotocompSubmissions(activeRound.id, true)
    : [];

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
              Admin Console · Photocomp
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
              Photocomp Moderation &amp; Export
            </h1>
            <p className="text-sm text-slate-200">
              Manage semester photo rounds, feature winners, moderate
              submissions, and download full round ZIP archives.
            </p>
          </div>

          <Link
            href="/photocomp"
            className="inline-flex min-h-[44px] items-center border border-[#FFC72C] px-4 font-ui text-xs font-bold uppercase tracking-wider text-[#FFC72C] hover:bg-white/10"
          >
            Open Member Gallery →
          </Link>
        </div>
      </section>

      <AdminSubnav activePath="/admin/photocomp" />

      <HairlineSection
        eyebrow="Chapter Media"
        eyebrowTone="gold"
        title="Rounds & Submissions"
      >
        <PhotocompAdminClient
          rounds={rounds}
          activeRoundId={activeRound?.id ?? ""}
          submissions={submissions}
          semesters={
            (semestersRes.data as Array<{
              id: string;
              name: string;
              is_active: boolean;
            }>) ?? []
          }
        />
      </HairlineSection>
    </div>
  );
}
