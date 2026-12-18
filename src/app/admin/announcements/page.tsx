import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canViewRoster } from "@/lib/auth/policy";
import {
  fetchAppsScriptQuota,
  getMailerConfig,
} from "@/lib/email/mailer";
import { loadSemesters, loadTrackProgressMatrix } from "@/lib/progress/queries";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { AnnouncementsConsole } from "@/components/admin/announcements-console";

export const dynamic = "force-dynamic";

export default async function AdminAnnouncementsPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/admin/announcements");
  }

  if (!canViewRoster(profile)) {
    return (
      <HairlineSection
        eyebrow="Access Restricted"
        eyebrowTone="scarlet"
        title="Officer or Admin Permissions Required"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          Officer, Advisor, or Admin permissions are required to send chapter
          announcements.
        </p>
      </HairlineSection>
    );
  }

  const supabase = await createServerSupabaseClient();
  const counts = {
    all_hkn: 0,
    electees: 0,
    actives: 0,
    officers: 0,
    alumni_optin: 0,
    electees_incomplete: 0,
  };
  let eventOptions: Array<{ id: string; title: string; registeredCount: number }> = [];

  if (supabase) {
    const [{ data: profiles }, { data: events }, { data: regs }, semesters] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("membership_status, is_officer, is_advisor, open_to_contact"),
        supabase
          .from("events")
          .select("id, title")
          .order("created_at", { ascending: false })
          .limit(25),
        supabase
          .from("event_registrations")
          .select("event_id, profile_id")
          .eq("rsvp_status", "registered"),
        loadSemesters(),
      ]);

    for (const p of profiles ?? []) {
      if (
        p.membership_status === "electee" ||
        p.membership_status === "active_member" ||
        p.membership_status === "inactive_member"
      ) {
        counts.all_hkn += 1;
      }
      if (p.membership_status === "electee") counts.electees += 1;
      if (p.membership_status === "active_member") counts.actives += 1;
      if (p.is_officer || p.is_advisor) counts.officers += 1;
      if (p.membership_status === "alumni" && p.open_to_contact) {
        counts.alumni_optin += 1;
      }
    }

    const activeSem = semesters.find((s) => s.is_active) ?? semesters[0];
    if (activeSem) {
      const [ug, grad] = await Promise.all([
        loadTrackProgressMatrix({
          semesterId: activeSem.id,
          track: "electee_undergrad",
        }),
        loadTrackProgressMatrix({
          semesterId: activeSem.id,
          track: "electee_grad",
        }),
      ]);
      counts.electees_incomplete = [...ug.rows, ...grad.rows].filter(
        (r) => !r.allComplete
      ).length;
    }

    const regSets = new Map<string, Set<string>>();
    for (const r of regs ?? []) {
      const eid = String(r.event_id);
      if (!regSets.has(eid)) regSets.set(eid, new Set());
      regSets.get(eid)!.add(String(r.profile_id));
    }

    eventOptions = (events ?? []).map((e) => ({
      id: String(e.id),
      title: String(e.title),
      registeredCount: regSets.get(String(e.id))?.size ?? 0,
    }));
  }

  const mailerConfig = getMailerConfig();
  const remainingDailyQuota =
    mailerConfig.activeProvider === "apps_script"
      ? await fetchAppsScriptQuota()
      : null;

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin Console · Communications
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Chapter Emailer &amp; Announcements
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            Send branded IEEE-HKN HTML emails to targeted member cohorts, event
            registrants, or electees missing requirements via{" "}
            {mailerConfig.configured
              ? mailerConfig.activeProviderLabel
              : "the chapter mailer"}
            .
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/announcements" />

      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10">
        <AnnouncementsConsole
          mailerConfigured={mailerConfig.configured}
          mailerConfig={mailerConfig}
          remainingDailyQuota={remainingDailyQuota}
          callerEmail={profile.email}
          counts={counts}
          events={eventOptions}
        />
      </div>
    </div>
  );
}
