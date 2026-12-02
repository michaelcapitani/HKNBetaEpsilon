import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { canAccessAdminConsole } from "@/lib/auth/policy";
import { HairlineSection, ResponsiveLedger } from "@/components/ui/hairline-section";
import { StatusLabel } from "@/components/ui/status-label";

export default async function AdminBootstrapPage() {
  const profile = await getCurrentProfile();

  if (!profile) {
    redirect("/login?next=/admin");
  }

  if (!canAccessAdminConsole(profile)) {
    return (
      <HairlineSection
        eyebrow="Access Restricted"
        eyebrowTone="scarlet"
        title="Officer or Admin Permissions Required"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          You are signed in as{" "}
          <span className="font-tech font-semibold">{profile.email}</span>,
          which does not currently hold Admin, Advisor, or Officer permissions.
        </p>
      </HairlineSection>
    );
  }

  return (
    <HairlineSection
      eyebrow="Phase 0 Bootstrap Admin Gate"
      eyebrowTone="gold"
      title="Officer & Admin Console"
    >
      <p className="max-w-2xl text-sm" style={{ color: "var(--text-secondary)" }}>
        Authenticated as{" "}
        <span className="font-tech font-semibold">{profile.email}</span> (
        {profile.is_admin ? "Admin" : profile.is_advisor ? "Advisor" : "Officer"}
        ). Phase 1–5 modules will mount directly under this protected shell.
      </p>

      <ResponsiveLedger
        rows={[
          {
            id: "phase-1",
            primary: "Content, Leadership & Sponsor CMS",
            secondary: "/admin/content · /admin/leadership · /admin/sponsors",
            meta: "Phase 1",
            status: <StatusLabel tone="pending" label="Upcoming" />,
            accentTone: "blue",
          },
          {
            id: "phase-2",
            primary: "Members, CSV Import, Electee Queue & Permissions",
            secondary: "/admin/members",
            meta: "Phase 2",
            status: <StatusLabel tone="pending" label="Upcoming" />,
            accentTone: "gold",
          },
          {
            id: "phase-4",
            primary: "Semesters, Requirement Rules & Chapter Progress Matrix",
            secondary: "/admin/semesters · /admin/progress",
            meta: "Phase 4",
            status: <StatusLabel tone="pending" label="Upcoming" />,
            accentTone: "blue",
          },
        ]}
      />
    </HairlineSection>
  );
}
