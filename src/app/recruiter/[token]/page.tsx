import type { Metadata } from "next";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import type {
  PublicRecruiterResumeEntry,
  RecruiterResumeEntry,
} from "@/lib/resumes/types";
import { HairlineSection } from "@/components/ui/hairline-section";
import { RecruiterPortalClient } from "@/components/resumes/recruiter-portal-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Recruiter Résumé Book",
  robots: { index: false, follow: false },
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function RecruiterResumeBookPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  if (!UUID_REGEX.test(token)) {
    return (
      <HairlineSection
        eyebrow="Link Invalid"
        eyebrowTone="scarlet"
        title="Corporate Résumé Book Link Unavailable"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          This recruiter share link is malformed, expired, or has been revoked.
          Please contact IEEE-HKN Beta Epsilon Corporate Relations at{" "}
          <a
            href="mailto:hkn-officers@umich.edu"
            className="underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            hkn-officers@umich.edu
          </a>{" "}
          for a refreshed access link.
        </p>
      </HairlineSection>
    );
  }

  interface RecruiterLinkMeta {
    id: string;
    company_name: string;
    label: string | null;
    expires_at: string;
  }

  const supabase = await createServerSupabaseClient();
  let meta: RecruiterLinkMeta | null = null;
  let resumes: PublicRecruiterResumeEntry[] = [];

  if (supabase) {
    const [{ data: metaRows }, { data: resumeRows }] = await Promise.all([
      supabase.rpc("get_recruiter_link_meta", { p_token: token }),
      supabase.rpc("get_recruiter_resume_book", { p_token: token }),
    ]);
    const list = (metaRows ?? []) as RecruiterLinkMeta[];
    meta = list[0] ?? null;
    resumes = ((resumeRows ?? []) as RecruiterResumeEntry[]).map(
      ({ storage_path: _storagePath, ...safeEntry }) => {
        void _storagePath;
        return safeEntry;
      }
    );
  }

  if (!meta) {
    return (
      <HairlineSection
        eyebrow="Link Expired or Revoked"
        eyebrowTone="scarlet"
        title="Corporate Résumé Book Link Unavailable"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          This sponsor link has expired or been revoked by IEEE-HKN Beta
          Epsilon. Contact{" "}
          <a
            href="mailto:hkn-officers@umich.edu"
            className="underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            hkn-officers@umich.edu
          </a>{" "}
          to request a new link.
        </p>
      </HairlineSection>
    );
  }

  // Best-effort recruiter share-link view analytics
  try {
    const admin = createServiceRoleClient();
    if (admin && meta.id) {
      await admin.from("recruiter_link_events").insert({
        link_id: meta.id,
        event_type: "view",
      });
    }
  } catch {
    // Gracefully ignore if recruiter_link_events table is not yet migrated
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            IEEE-Eta Kappa Nu · Beta Epsilon Chapter · Corporate Résumé Book
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal text-balance">
            Prepared for {meta.company_name}
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            Opt-in résumés from top Electrical Engineering, Computer Engineering,
            and Computer Science students at the University of Michigan. Link
            expires{" "}
            <span className="font-tech font-semibold text-white tabular-nums">
              {new Date(meta.expires_at).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </span>
            .
          </p>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10">
        <RecruiterPortalClient token={token} resumes={resumes} />
      </div>
    </div>
  );
}
