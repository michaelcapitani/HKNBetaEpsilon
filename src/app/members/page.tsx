import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canViewRoster, isHknMember } from "@/lib/auth/policy";
import type { DirectoryMember } from "@/lib/members/types";
import { MemberDirectoryClient } from "@/components/directory/member-directory-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Member Directory",
  robots: { index: false, follow: false },
};

export default async function MembersDirectoryPage() {
  const profile = await getCurrentProfile();

  // Directory is completely hidden from unauthenticated guests
  if (!profile) {
    redirect("/login?next=/members");
  }

  const viewerTier = canViewRoster(profile)
    ? "roster_viewer"
    : isHknMember(profile)
      ? "hkn_member"
      : "umich_user";

  const supabase = await createServerSupabaseClient();
  let members: DirectoryMember[] = [];

  if (supabase) {
    const { data } = await supabase.rpc("get_directory_members");
    members = (data ?? []) as DirectoryMember[];
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            IEEE-HKN Beta Epsilon · Chapter Directory
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Member Directory
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            {viewerTier === "umich_user"
              ? "Search Beta Epsilon chapter members and verify membership statuses."
              : "Connect with Beta Epsilon active members, electees, officers, and alumni who have opted in to contact."}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <MemberDirectoryClient members={members} viewerTier={viewerTier} />
      </div>
    </div>
  );
}
