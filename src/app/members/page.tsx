import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canViewRoster, isHknMember } from "@/lib/auth/policy";
import { loadRecognitionForProfiles } from "@/lib/members/recognition";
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

    if (viewerTier !== "umich_user" && members.length > 0) {
      const lookupClient = createServiceRoleClient() ?? supabase;
      const [recognitionMap, { data: tutoringRows }] = await Promise.all([
        loadRecognitionForProfiles(
          members.map((m) => ({ id: m.id, full_name: m.full_name, email: m.email }))
        ),
        lookupClient
          .from("profiles")
          .select("id, tutoring_courses")
          .in(
            "id",
            members.map((m) => m.id)
          ),
      ]);

      const tutoringById = new Map<string, string[]>();
      for (const row of tutoringRows ?? []) {
        tutoringById.set(
          row.id as string,
          Array.isArray(row.tutoring_courses)
            ? (row.tutoring_courses as string[])
            : []
        );
      }

      members = members.map((m) => {
        const rec = recognitionMap.get(m.id);
        return {
          ...m,
          tutoring_courses: tutoringById.get(m.id) ?? [],
          awards: rec?.awards ?? [],
          officer_history: rec?.officerHistory ?? [],
        };
      });
    }
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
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

      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10">
        <MemberDirectoryClient members={members} viewerTier={viewerTier} />
      </div>
    </div>
  );
}
