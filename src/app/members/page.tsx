import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  createServerSupabaseClient,
  getCurrentProfile,
} from "@/lib/supabase/server";
import { canViewRoster, isHknMember, type UserProfile } from "@/lib/auth/policy";
import { loadRecognitionForProfiles } from "@/lib/members/recognition";
import type { DirectoryMember } from "@/lib/members/types";
import { MemberDirectoryClient } from "@/components/directory/member-directory-client";
import { CardGridSkeleton } from "@/components/ui/section-skeleton";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Member Directory",
  robots: { index: false, follow: false },
};

async function MemberDirectoryStream({
  viewerTier,
}: {
  viewerTier: "roster_viewer" | "hkn_member" | "umich_user";
}) {
  const supabase = await createServerSupabaseClient();
  let members: DirectoryMember[] = [];

  if (supabase) {
    const { data } = await supabase.rpc("get_directory_members");
    members = (data ?? []) as DirectoryMember[];

    if (viewerTier !== "umich_user" && members.length > 0) {
      const recognitionMap = await loadRecognitionForProfiles(
        members.map((m) => ({
          id: m.id,
          full_name: m.full_name,
          email: m.email,
        }))
      );

      members = members.map((m) => {
        const rec = recognitionMap.get(m.id);
        return {
          ...m,
          awards: rec?.awards ?? [],
          officer_history: rec?.officerHistory ?? [],
        };
      });
    }
  }

  return (
    <div className="stream-reveal">
      <MemberDirectoryClient members={members} viewerTier={viewerTier} />
    </div>
  );
}

export default async function MembersDirectoryPage() {
  const profile: UserProfile | null = await getCurrentProfile();

  if (!profile) {
    redirect("/login?next=/members");
  }

  const viewerTier = canViewRoster(profile)
    ? "roster_viewer"
    : isHknMember(profile)
      ? "hkn_member"
      : "umich_user";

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
            Chapter Directory
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Member Directory
          </h1>
          <p
            className="max-w-2xl text-sm leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            {viewerTier === "umich_user"
              ? "Search Beta Epsilon chapter members and verify membership statuses."
              : "Connect with Beta Epsilon active members, electees, officers, and alumni by major, EECS classes, or contact topics."}
          </p>
        </div>
      </section>

      <div className="mx-auto w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-14">
        <Suspense
          fallback={
            <CardGridSkeleton
              cols={3}
              cards={6}
              label="Loading chapter directory"
            />
          }
        >
          <MemberDirectoryStream viewerTier={viewerTier} />
        </Suspense>
      </div>
    </div>
  );
}
