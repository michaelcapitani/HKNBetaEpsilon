"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  Download,
  FileSpreadsheet,
  Mail,
  Search,
  Shield,
  UserPlus,
} from "lucide-react";
import {
  formatMembershipStatus,
  MEMBERSHIP_STATUS_OPTIONS,
  type MembershipStatus,
  type UserProfile,
} from "@/lib/auth/policy";
import type { ElecteeRequestRow } from "@/lib/members/types";
import type { SemesterRow } from "@/lib/progress/types";
import type { ElecteeInvitationRow } from "@/app/admin/members/invite-actions";
import { parseMemberRosterCsv } from "@/lib/members/csv";
import { StatusLabel } from "@/components/ui/status-label";
import { ResponsiveDataTable } from "@/components/ui/responsive-data-table";
import { ConsoleBanner } from "@/components/ui/console-banner";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { runViewTransition } from "@/lib/ui/view-transition";
import {
  importMembersCsvAction,
  preApproveEmailsAction,
  reviewElecteeRequestAction,
  updateMemberRolesAction,
} from "@/app/admin/members/actions";

// Code-split Invitations tab so opening the Roster never parses it (T3.2)
const ElecteeInvitationsPanel = dynamic(
  () =>
    import("@/components/admin/electee-invitations-panel").then(
      (mod) => mod.ElecteeInvitationsPanel
    ),
  { ssr: false }
);

interface MembersConsoleProps {
  profiles: UserProfile[];
  electeeRequests: ElecteeRequestRow[];
  semesters?: SemesterRow[];
  invitations?: ElecteeInvitationRow[];
  invitationsTableReady?: boolean;
  canEditMembers: boolean;
  canEditAdminFlags: boolean;
}

type ConsoleTab = "roster" | "electees" | "invitations" | "csv";

const GRANULAR_FLAGS: ReadonlyArray<{
  key: keyof Pick<
    UserProfile,
    | "can_create_events"
    | "can_approve_any_attendance"
    | "can_edit_content"
    | "can_manage_members"
    | "can_manage_elections"
    | "can_manage_resumes"
    | "can_manage_db_cafe"
  >;
  label: string;
}> = [
  { key: "can_create_events", label: "Create Events" },
  { key: "can_approve_any_attendance", label: "Approve Any Attendance" },
  { key: "can_edit_content", label: "Edit Site Content CMS" },
  { key: "can_manage_members", label: "Manage Members & Electees" },
  { key: "can_manage_elections", label: "Manage Elections" },
  { key: "can_manage_resumes", label: "Manage Resume Book" },
  { key: "can_manage_db_cafe", label: "Manage dB Cafe POS & Stock" },
];

export function MembersConsole({
  profiles,
  electeeRequests,
  semesters = [],
  invitations = [],
  invitationsTableReady = true,
  canEditMembers,
  canEditAdminFlags,
}: MembersConsoleProps) {
  const [activeTab, setActiveTab] = React.useState<ConsoleTab>("roster");
  const [searchQuery, setSearchQuery] = React.useState("");
  const deferredSearchQuery = React.useDeferredValue(searchQuery);
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  // CSV importer state
  const [csvText, setCsvText] = React.useState(
    "email,full_name,membership_status,major,grad_term,initiation_term\n"
  );
  const csvPreview = React.useMemo(
    () => (csvText.trim() ? parseMemberRosterCsv(csvText) : { rows: [], errors: [] }),
    [csvText]
  );

  const pendingRequests = electeeRequests.filter((r) => r.status === "pending");

  const filteredProfiles = React.useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return profiles.filter((p) => {
      if (statusFilter === "officers" && !p.is_officer) return false;
      if (
        statusFilter !== "all" &&
        statusFilter !== "officers" &&
        p.membership_status !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.full_name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        (p.uniqname ?? "").toLowerCase().includes(q) ||
        (p.officer_title ?? "").toLowerCase().includes(q) ||
        (p.major ?? "").toLowerCase().includes(q)
      );
    });
  }, [profiles, deferredSearchQuery, statusFilter]);

  function handleRoleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const res = await updateMemberRolesAction(formData);
      setBanner(res);
    });
  }

  function handlePreApprove(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await preApproveEmailsAction(formData);
      setBanner(res);
      if (res.ok) form.reset();
    });
  }

  function handleReviewRequest(id: string, decision: "approved" | "rejected") {
    startTransition(async () => {
      const res = await reviewElecteeRequestAction(id, decision);
      setBanner(res);
    });
  }

  function handleCsvFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  }

  function escapeCsvCell(value: string | number | null | undefined): string {
    let str = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function handleExportMembersCsv() {
    const headers = [
      "Full Name",
      "Email",
      "Uniqname",
      "Membership Status",
      "Role / Title",
      "Major",
      "Graduation Term",
      "Initiation Term",
      "Account Claimed",
      "Contact Opt-In",
    ];
    const lines = [headers.map(escapeCsvCell).join(",")];
    for (const member of filteredProfiles) {
      const roleParts: string[] = [];
      if (member.is_admin) roleParts.push("Admin");
      if (member.is_advisor) roleParts.push("Advisor");
      if (member.is_officer) roleParts.push(member.officer_title || "Officer");
      const roleLabel = roleParts.length > 0 ? roleParts.join("; ") : "Member";

      lines.push(
        [
          member.full_name || member.uniqname || member.email,
          member.email,
          member.uniqname ?? "",
          formatMembershipStatus(member.membership_status),
          roleLabel,
          member.major ?? "",
          member.grad_term ?? "",
          member.initiation_term ?? "",
          member.auth_user_id ? "Claimed" : "Pre-Seeded",
          member.open_to_contact ? "Yes" : "No",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
    const csv = `${lines.join("\r\n")}\r\n`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hkn-members-${statusFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleCsvImport() {
    startTransition(async () => {
      const res = await importMembersCsvAction(csvText);
      setBanner(res);
    });
  }

  return (
    <div className="space-y-8">
      {/* Status Feedback Banner */}
      {banner && (
        <ConsoleBanner
          tone={banner.ok ? "success" : "error"}
          message={banner.message}
          onDismiss={() => setBanner(null)}
        />
      )}

      {/* Segmented Underline Tabs */}
      <div
        role="tablist"
        aria-label="Member administration sections"
        className="flex flex-wrap gap-6 border-b"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "roster"}
          onClick={() => runViewTransition(() => setActiveTab("roster"))}
          className="tab-underline -mb-px inline-flex min-h-[48px] items-center gap-2 font-ui text-xs font-bold uppercase tracking-wider"
          style={{
            color: activeTab === "roster" ? "var(--text-primary)" : "var(--text-muted)",
          }}
        >
          <Shield className="h-4 w-4" aria-hidden="true" />
          Roster & Permissions ({profiles.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "electees"}
          onClick={() => runViewTransition(() => setActiveTab("electees"))}
          className="tab-underline -mb-px inline-flex min-h-[48px] items-center gap-2 font-ui text-xs font-bold uppercase tracking-wider"
          style={{
            color: activeTab === "electees" ? "var(--text-primary)" : "var(--text-muted)",
          }}
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Electee Queue & Pre-Approval
          {pendingRequests.length > 0 && (
            <span
              className="px-1.5 py-0.5 font-tech text-xs font-bold tabular-nums text-[#002855]"
              style={{ backgroundColor: "#FFC72C" }}
            >
              {pendingRequests.length}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "invitations"}
          onClick={() => runViewTransition(() => setActiveTab("invitations"))}
          className="tab-underline -mb-px inline-flex min-h-[48px] items-center gap-2 font-ui text-xs font-bold uppercase tracking-wider"
          style={{
            color:
              activeTab === "invitations"
                ? "var(--text-primary)"
                : "var(--text-muted)",
          }}
        >
          <Mail className="h-4 w-4" aria-hidden="true" />
          Electee Invitations ({invitations.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "csv"}
          onClick={() => runViewTransition(() => setActiveTab("csv"))}
          className="tab-underline -mb-px inline-flex min-h-[48px] items-center gap-2 font-ui text-xs font-bold uppercase tracking-wider"
          style={{
            color: activeTab === "csv" ? "var(--text-primary)" : "var(--text-muted)",
          }}
        >
          <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
          Bulk CSV Import
        </button>
      </div>

      {/* TAB 1: ROSTER & TWO-LAYER PERMISSIONS */}
      {activeTab === "roster" && (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, email, uniqname, or officer title..."
                aria-label="Search chapter roster"
                className="min-h-[44px] w-full border pl-10 pr-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="roster-status-filter"
                className="font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Filter
              </label>
              <select
                  id="roster-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="min-h-[44px] select-clean border pl-3 pr-10 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="all">All Profiles ({profiles.length})</option>
                  <option value="officers">Officers Only</option>
                  {MEMBERSHIP_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              <button
                type="button"
                onClick={handleExportMembersCsv}
                disabled={filteredProfiles.length === 0}
                className="inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 font-ui text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-surface)] disabled:opacity-50"
                style={{
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                <Download className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Export Members CSV</span>
              </button>
            </div>
          </div>

          {!canEditMembers && (
            <p
              className="border-l-2 pl-3 text-xs"
              style={{
                borderColor: "var(--brand-gold)",
                color: "var(--text-secondary)",
              }}
            >
              Read-only roster view. Admins or members granted{" "}
              <code className="font-tech">can_manage_members</code> can edit roles
              and approve electees.
            </p>
          )}

          <div
            className="divide-y border-t border-b"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {filteredProfiles.map((member) => {
              const isExpanded = expandedId === member.id;
              const isClaimed = Boolean(member.auth_user_id);

              return (
                <div key={member.id} className="py-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm">
                          {member.full_name || member.uniqname || member.email}
                        </span>
                        <span
                          className="font-tech text-xs"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {member.email}
                        </span>
                        {!isClaimed && (
                          <StatusLabel tone="pending" label="Pre-Seeded" />
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className="border px-2 py-0.5 font-tech uppercase tracking-wider"
                          style={{
                            borderColor: "var(--border-rule)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {formatMembershipStatus(member.membership_status)}
                        </span>
                        {member.is_officer && (
                          <StatusLabel
                            tone="info"
                            label={member.officer_title || "Officer"}
                          />
                        )}
                        {member.is_admin && (
                          <StatusLabel tone="approved" label="Admin" />
                        )}
                        {member.is_advisor &&
                          !(
                            member.is_officer &&
                            /\badvisor\b/i.test(member.officer_title ?? "")
                          ) && (
                          <StatusLabel tone="info" label="Advisor" />
                        )}
                        <StatusLabel
                          tone={member.open_to_contact ? "approved" : "neutral"}
                          label={member.open_to_contact ? "Contact Opt-In" : "Private"}
                        />
                      </div>
                    </div>

                    {canEditMembers && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(member.id)}
                        className="inline-flex min-h-[44px] items-center justify-center border px-4 font-ui text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-surface)]"
                        style={{
                          borderColor: isExpanded
                            ? "var(--brand-gold)"
                            : "var(--border-rule)",
                          color: "var(--text-primary)",
                        }}
                      >
                        Edit Roles &amp; Flags →
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredProfiles.length === 0 && (
              <p
                className="py-8 text-center text-sm"
                style={{ color: "var(--text-muted)" }}
              >
                No profiles match your search filter.
              </p>
            )}
          </div>

          {/* Slide-Over Member Permissions Drawer (preserves table scroll position, T3.2) */}
          {(() => {
            const editingMember =
              expandedId && canEditMembers
                ? profiles.find((p) => p.id === expandedId) ?? null
                : null;
            return (
              <SlideOverDrawer
                open={Boolean(editingMember)}
                onClose={() => setExpandedId(null)}
                eyebrow="Member Permissions"
                title={
                  editingMember?.full_name ||
                  editingMember?.uniqname ||
                  editingMember?.email ||
                  "Edit Member"
                }
                subtitle={editingMember?.email}
                footer={
                  editingMember ? (
                    <div className="flex items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setExpandedId(null)}
                        className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider"
                        style={{ borderColor: "var(--border-rule)" }}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        form={`member-role-form-${editingMember.id}`}
                        disabled={isPending}
                        className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                      >
                        {isPending ? "Saving..." : "Save Permissions"}
                      </button>
                    </div>
                  ) : undefined
                }
              >
                {editingMember && (
                  <form
                    id={`member-role-form-${editingMember.id}`}
                    key={editingMember.id}
                    onSubmit={handleRoleSubmit}
                    className="space-y-6"
                  >
                    <input
                      type="hidden"
                      name="profile_id"
                      value={editingMember.id}
                    />

                    {/* Layer 1: Membership Status */}
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor={`status-${editingMember.id}`}
                          className="block font-tech text-xs font-bold uppercase tracking-wider"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Layer 1 · Membership Status
                        </label>
                        <select
                          id={`status-${editingMember.id}`}
                          name="membership_status"
                          defaultValue={editingMember.membership_status}
                          className="min-h-[44px] w-full select-clean border pl-3 pr-10 text-sm"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-rule)",
                            color: "var(--text-primary)",
                          }}
                        >
                          {MEMBERSHIP_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor={`level-${editingMember.id}`}
                          className="block font-tech text-xs font-bold uppercase tracking-wider"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Electee Track Level
                        </label>
                        <select
                          id={`level-${editingMember.id}`}
                          name="electee_level"
                          defaultValue={
                            editingMember.electee_level === "grad"
                              ? "grad"
                              : "undergrad"
                          }
                          className="min-h-[44px] w-full select-clean border pl-3 pr-10 text-sm"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-input)",
                            color: "var(--text-primary)",
                          }}
                        >
                          <option value="undergrad">
                            Undergraduate Electee
                          </option>
                          <option value="grad">Graduate Electee</option>
                        </select>
                      </div>
                    </div>

                    {/* Layer 2: Officer Position */}
                    <div
                      className="space-y-3 border-t pt-4"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium">
                        <input
                          type="checkbox"
                          name="is_officer"
                          defaultChecked={editingMember.is_officer}
                          className="h-4 w-4"
                        />
                        <span>Chapter Officer</span>
                      </label>

                      <div className="space-y-1.5">
                        <label
                          htmlFor={`title-${editingMember.id}`}
                          className="block font-tech text-xs font-bold uppercase tracking-wider"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Officer Title
                        </label>
                        <input
                          id={`title-${editingMember.id}`}
                          type="text"
                          name="officer_title"
                          defaultValue={editingMember.officer_title ?? ""}
                          placeholder="Officer Title (e.g., President, VP)"
                          className="min-h-[44px] w-full border px-3 text-sm"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-rule)",
                            color: "var(--text-primary)",
                          }}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor={`desc-${editingMember.id}`}
                          className="block font-tech text-xs font-bold uppercase tracking-wider"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Officer Role Description
                        </label>
                        <input
                          id={`desc-${editingMember.id}`}
                          type="text"
                          name="officer_description"
                          defaultValue={editingMember.officer_description ?? ""}
                          placeholder="Short public role summary"
                          className="min-h-[44px] w-full border px-3 text-sm"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-rule)",
                            color: "var(--text-primary)",
                          }}
                        />
                      </div>
                    </div>

                    {/* Layer 2: Admin / Advisor & Granular Flags */}
                    <div
                      className="space-y-3 border-t pt-4"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <div className="space-y-0.5">
                        <div
                          className="font-tech text-xs font-bold uppercase tracking-wider"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Layer 2 · Stackable Positions &amp; Granular Flags
                        </div>
                        {!canEditAdminFlags && (
                          <div
                            className="font-tech text-xs"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Admin-only (read-only for non-Admin member managers)
                          </div>
                        )}
                      </div>

                      <div className="grid gap-1">
                        <label className="flex min-h-[44px] items-center gap-2 text-xs font-semibold">
                          <input
                            type="checkbox"
                            name="is_admin"
                            defaultChecked={editingMember.is_admin}
                            disabled={!canEditAdminFlags}
                            className="h-4 w-4"
                          />
                          <span>Admin (Full Control)</span>
                        </label>

                        <label className="flex min-h-[44px] items-center gap-2 text-xs font-semibold">
                          <input
                            type="checkbox"
                            name="is_advisor"
                            defaultChecked={editingMember.is_advisor}
                            disabled={!canEditAdminFlags}
                            className="h-4 w-4"
                          />
                          <span>Advisor (Failsafe Admin)</span>
                        </label>

                        {GRANULAR_FLAGS.map((flag) => (
                          <label
                            key={flag.key}
                            className="flex min-h-[44px] items-center gap-2 text-xs"
                          >
                            <input
                              type="checkbox"
                              name={flag.key}
                              defaultChecked={Boolean(editingMember[flag.key])}
                              disabled={!canEditAdminFlags}
                              className="h-4 w-4"
                            />
                            <span>{flag.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </form>
                )}
              </SlideOverDrawer>
            );
          })()}
        </div>
      )}

      {/* TAB 2: ELECTEE QUEUE & PRE-APPROVAL */}
      {activeTab === "electees" && (
        <div className="grid gap-10 lg:grid-cols-2">
          {/* Pending Self-Requests */}
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-editorial text-2xl">
                Pending Electee Self-Requests
              </h2>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                Invited students who signed in with <code className="font-tech">@umich.edu</code>{" "}
                before being pre-added can request Electee status from their profile.
              </p>
            </div>

            {pendingRequests.length === 0 ? (
              <div
                className="border p-6 text-sm"
                style={{
                  borderColor: "var(--border-rule)",
                  color: "var(--text-muted)",
                }}
              >
                No pending electee requests right now.
              </div>
            ) : (
              <div
                className="divide-y border-t border-b"
                style={{ borderColor: "var(--border-rule)" }}
              >
                {pendingRequests.map((req) => (
                  <div key={req.id} className="space-y-3 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm">{req.full_name}</div>
                        <div
                          className="font-tech text-xs"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {req.email}
                          {req.major ? ` · ${req.major}` : ""}
                          {req.grad_term ? ` · Class of ${req.grad_term}` : ""}
                        </div>
                      </div>
                      <StatusLabel tone="pending" label="Pending" />
                    </div>

                    {req.note && (
                      <p
                        className="border-l-2 pl-3 text-xs"
                        style={{
                          borderColor: "var(--border-rule)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {req.note}
                      </p>
                    )}

                    {canEditMembers && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleReviewRequest(req.id, "approved")}
                          className="inline-flex min-h-[44px] items-center bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                        >
                          Approve as Electee
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleReviewRequest(req.id, "rejected")}
                          className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                          style={{
                            borderColor: "var(--brand-scarlet)",
                            color: "var(--brand-scarlet)",
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Direct Pre-Approval Form */}
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-editorial text-2xl">
                Pre-Approve Electees or Alumni
              </h2>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                Paste one or more email addresses. Pre-seeded accounts default to{" "}
                <strong>Private (Do Not Contact)</strong> and are automatically claimed
                when the student signs in with Google. Non-<code className="font-tech">@umich.edu</code>{" "}
                emails are also added to the login allowlist.
              </p>
            </div>

            <form
              onSubmit={handlePreApprove}
              className="space-y-4 border p-5"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="preapprove-emails"
                  className="block font-tech text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  Email Addresses (comma or newline separated)
                </label>
                <textarea
                  id="preapprove-emails"
                  name="emails"
                  rows={5}
                  required
                  disabled={!canEditMembers}
                  placeholder={"electee1@umich.edu\nelectee2@umich.edu\nalumni@ieee.org"}
                  className="w-full border p-3 font-tech text-xs"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="preapprove-status"
                    className="block font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Assign Status
                  </label>
                  <select
                      id="preapprove-status"
                      name="membership_status"
                      defaultValue="electee"
                      disabled={!canEditMembers}
                      className="min-h-[44px] w-full select-clean border pl-3 pr-10 text-sm"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-rule)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {MEMBERSHIP_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="preapprove-term"
                    className="block font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Initiation Term (Optional)
                  </label>
                  <input
                    id="preapprove-term"
                    name="initiation_term"
                    type="text"
                    disabled={!canEditMembers}
                    placeholder="e.g., Fall 2026"
                    className="min-h-[44px] w-full border px-3 text-sm"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                      color: "var(--text-primary)",
                    }}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={!canEditMembers || isPending}
                className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
              >
                {isPending ? "Processing..." : "Pre-Approve Emails"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: ELECTEE INVITATIONS & ONBOARDING FUNNEL */}
      {activeTab === "invitations" && (
        <ElecteeInvitationsPanel
          semesters={semesters}
          invitations={invitations}
          tableReady={invitationsTableReady}
          canInvite={canEditMembers}
          onBanner={setBanner}
        />
      )}

      {/* TAB 4: BULK CSV IMPORTER */}
      {activeTab === "csv" && (
        <div className="space-y-6">
          <div className="space-y-2">
            <h2 className="font-editorial text-2xl">
              Bulk CSV Roster Importer
            </h2>
            <p className="max-w-3xl text-sm" style={{ color: "var(--text-secondary)" }}>
              Upload or paste a chapter roster CSV with columns{" "}
              <code className="font-tech">
                email, full_name, membership_status, major, grad_term, initiation_term
              </code>
              . Every newly imported profile strictly defaults to{" "}
              <strong>Private (open_to_contact = false)</strong> and is automatically
              claimed when the member signs in.
            </p>
          </div>

          <div
            className="space-y-4 border p-5"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider">
                <span>Upload .csv File</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  disabled={!canEditMembers}
                  className="sr-only"
                />
              </label>

              <span
                className="font-tech text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                Parsed: {csvPreview.rows.length} valid · {csvPreview.errors.length} issue(s)
              </span>
            </div>

            <textarea
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              rows={8}
              disabled={!canEditMembers}
              aria-label="CSV roster content"
              className="w-full border p-3 font-tech text-xs"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            />

            {csvPreview.errors.length > 0 && (
              <div
                className="border-l-4 p-3 text-xs space-y-1"
                style={{
                  borderColor: "var(--brand-scarlet)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                <div className="font-tech font-bold uppercase tracking-wider">
                  Validation Notices ({csvPreview.errors.length})
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {csvPreview.errors.slice(0, 6).map((err, idx) => (
                    <li key={`${err.line}-${idx}`}>
                      Line {err.line}: {err.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {csvPreview.rows.length > 0 && (
              <ResponsiveDataTable
                caption="CSV import preview"
                tableClassName="text-xs"
              >
                <thead className="font-tech uppercase tracking-wider">
                  <tr>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Major</th>
                    <th className="px-3 py-2">Initiation</th>
                    <th className="px-3 py-2">Contact Default</th>
                  </tr>
                </thead>
                <tbody>
                  {csvPreview.rows.slice(0, 12).map((row) => (
                    <tr key={row.email}>
                      <td data-primary="true" data-label="Email" className="px-3 py-2 font-tech">
                        {row.email}
                      </td>
                      <td data-label="Name" className="px-3 py-2">
                        {row.full_name || "—"}
                      </td>
                      <td data-label="Status" className="px-3 py-2">
                        {formatMembershipStatus(row.membership_status as MembershipStatus)}
                      </td>
                      <td data-label="Major" className="px-3 py-2">
                        {row.major ?? "—"}
                      </td>
                      <td data-label="Initiation" className="px-3 py-2 font-tech tabular-nums">
                        {row.initiation_term ?? "—"}
                      </td>
                      <td data-label="Contact Default" className="px-3 py-2">
                        <StatusLabel tone="neutral" label="Private" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </ResponsiveDataTable>
            )}

            <button
              type="button"
              disabled={!canEditMembers || isPending || csvPreview.rows.length === 0}
              onClick={handleCsvImport}
              className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white tabular-nums transition-colors hover:bg-[#001B3A] disabled:opacity-50"
            >
              {isPending
                ? "Importing Roster..."
                : `Import ${csvPreview.rows.length} Pre-Seeded Profile(s)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
