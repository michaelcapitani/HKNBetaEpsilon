import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canManageResumes, type MembershipStatus } from "@/lib/auth/policy";
import type {
  RecruiterResumeEntry,
  RecruiterShareLinkRow,
  SeekingType,
} from "@/lib/resumes/types";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { ResumesConsole } from "@/components/admin/resumes-console";

export const dynamic = "force-dynamic";

export default async function AdminResumesPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/admin/resumes");
  }

  if (!canManageResumes(profile)) {
    return (
      <HairlineSection
        eyebrow="Access Restricted"
        eyebrowTone="scarlet"
        title="Resume Book Permissions Required"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          Admin or <code className="font-tech">can_manage_resumes</code>{" "}
          permissions are required to manage the Corporate Résumé Book and
          recruiter share links.
        </p>
      </HairlineSection>
    );
  }

  const supabase = await createServerSupabaseClient();
  let resumes: RecruiterResumeEntry[] = [];
  let shareLinks: RecruiterShareLinkRow[] = [];

  if (supabase) {
    const [{ data: resumeRows }, { data: linkRows }] = await Promise.all([
      supabase
        .from("member_resumes")
        .select(
          "profile_id, storage_path, file_name, opted_in, seeking_type, focus_areas, gpa_display, updated_at, profile:profiles!member_resumes_profile_id_fkey(full_name, email, major, grad_term, membership_status, linkedin_url, github_url)"
        )
        .eq("opted_in", true)
        .order("updated_at", { ascending: false }),
      supabase
        .from("recruiter_share_links")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    resumes = (
      (resumeRows ?? []) as unknown as Array<{
        profile_id: string;
        storage_path: string;
        file_name: string;
        seeking_type: SeekingType;
        focus_areas: string[];
        gpa_display: string | null;
        updated_at: string;
        profile:
          | {
              full_name: string;
              email: string;
              major: string | null;
              grad_term: string | null;
              membership_status: MembershipStatus;
              linkedin_url: string | null;
              github_url: string | null;
            }
          | Array<{
              full_name: string;
              email: string;
              major: string | null;
              grad_term: string | null;
              membership_status: MembershipStatus;
              linkedin_url: string | null;
              github_url: string | null;
            }>;
      }>
    ).map((row) => {
      const prof = Array.isArray(row.profile) ? row.profile[0] : row.profile;
      return {
        profile_id: row.profile_id,
        full_name: prof?.full_name || prof?.email || "Member",
        email: prof?.email ?? "",
        major: prof?.major ?? null,
        grad_term: prof?.grad_term ?? null,
        membership_status: prof?.membership_status ?? "active_member",
        linkedin_url: prof?.linkedin_url ?? null,
        github_url: prof?.github_url ?? null,
        seeking_type: row.seeking_type,
        focus_areas: row.focus_areas ?? [],
        gpa_display: row.gpa_display,
        storage_path: row.storage_path,
        file_name: row.file_name,
        updated_at: row.updated_at,
      };
    });

    shareLinks = (linkRows ?? []) as RecruiterShareLinkRow[];
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin Console · Corporate Relations
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Corporate Résumé Book & Recruiter Links
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            Browse opted-in member résumés, download filtered ZIP packets, and
            issue expiring, revocable zero-login links for sponsoring companies.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/resumes" />

      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10">
        <ResumesConsole resumes={resumes} shareLinks={shareLinks} />
      </div>
    </div>
  );
}
