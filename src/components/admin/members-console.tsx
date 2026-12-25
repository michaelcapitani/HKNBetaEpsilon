"use client";

import * as React from "react";
import {
  CheckCircle2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Mail,
  Search,
  Shield,
  UserPlus,
  XCircle,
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
import { ElecteeInvitationsPanel } from "@/components/admin/electee-invitations-panel";
import { parseMemberRosterCsv } from "@/lib/members/csv";
import { StatusLabel } from "@/components/ui/status-label";
import {
  importMembersCsvAction,
  preApproveEmailsAction,
  reviewElecteeRequestAction,
  updateMemberRolesAction,
} from "@/app/admin/members/actions";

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
    const q = searchQuery.trim().toLowerCase();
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
  }, [profiles, searchQuery, statusFilter]);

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
        <div
          role="status"
          className="flex items-start justify-between gap-4 border-l-4 px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: banner.ok ? "var(--status-approved)" : "var(--brand-scarlet)",
            color: "var(--text-primary)",
          }}
        >
          <div className="flex items-center gap-2">
            {banner.ok ? (
              <CheckCircle2
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--status-approved)" }}
                aria-hidden="true"
              />
            ) : (
              <XCircle
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--brand-scarlet)" }}
                aria-hidden="true"
              />
            )}
            <span>{banner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="font-tech text-xs font-bold uppercase tracking-wider underline"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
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
          onClick={() => setActiveTab("roster")}
          className="inline-flex min-h-[48px] items-center gap-2 border-b-2 font-ui text-xs font-bold uppercase tracking-wider transition-colors"
          style={{
            borderColor: activeTab === "roster" ? "var(--brand-gold)" : "transparent",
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
          onClick={() => setActiveTab("electees")}
          className="inline-flex min-h-[48px] items-center gap-2 border-b-2 font-ui text-xs font-bold uppercase tracking-wider transition-colors"
          style={{
            borderColor: activeTab === "electees" ? "var(--brand-gold)" : "transparent",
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
          onClick={() => setActiveTab("invitations")}
          className="inline-flex min-h-[48px] items-center gap-2 border-b-2 font-ui text-xs font-bold uppercase tracking-wider transition-colors"
          style={{
            borderColor:
              activeTab === "invitations" ? "var(--brand-gold)" : "transparent",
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
          onClick={() => setActiveTab("csv")}
          className="inline-flex min-h-[48px] items-center gap-2 border-b-2 font-ui text-xs font-bold uppercase tracking-wider transition-colors"
          style={{
            borderColor: activeTab === "csv" ? "var(--brand-gold)" : "transparent",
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
              <div className="relative">
                <select
                  id="roster-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="min-h-[44px] appearance-none border pl-3 pr-10 text-sm"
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
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>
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
                        onClick={() =>
                          setExpandedId(isExpanded ? null : member.id)
                        }
                        aria-expanded={isExpanded}
                        className="inline-flex min-h-[44px] items-center justify-center border px-4 font-ui text-xs font-bold uppercase tracking-wider hover:opacity-80"
                        style={{
                          borderColor: isExpanded
                            ? "var(--brand-gold)"
                            : "var(--border-rule)",
                          color: "var(--text-primary)",
                        }}
                      >
                        {isExpanded ? "Close Editor" : "Edit Roles & Flags"}
                      </button>
                    )}
                  </div>

                  {isExpanded && canEditMembers && (
                    <form
                      onSubmit={handleRoleSubmit}
                      className="mt-4 space-y-5 border-t pt-4"
                      style={{
                        borderColor: "var(--border-rule)",
                        backgroundColor: "var(--bg-surface)",
                      }}
                    >
                      <input type="hidden" name="profile_id" value={member.id} />

                      <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
                        {/* Layer 1: Membership Status */}
                        <div className="space-y-1.5">
                          <label
                            htmlFor={`status-${member.id}`}
                            className="block font-tech text-xs font-bold uppercase tracking-wider"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Layer 1 · Membership Status
                          </label>
                          <div className="relative">
                            <select
                              id={`status-${member.id}`}
                              name="membership_status"
                              defaultValue={member.membership_status}
                              className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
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
                            <ChevronDown
                              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                              style={{ color: "var(--text-muted)" }}
                              aria-hidden="true"
                            />
                          </div>

                          <label
                            htmlFor={`level-${member.id}`}
                            className="block pt-1 font-tech text-xs font-bold uppercase tracking-wider"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Electee Track Level
                          </label>
                          <div className="relative">
                            <select
                              id={`level-${member.id}`}
                              name="electee_level"
                              defaultValue={
                                member.electee_level === "grad"
                                  ? "grad"
                                  : "undergrad"
                              }
                              className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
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
                            <ChevronDown
                              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                              style={{ color: "var(--text-muted)" }}
                              aria-hidden="true"
                            />
                          </div>
                        </div>

                        {/* Layer 2: Officer Position */}
                        <div className="space-y-1.5">
                          <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium">
                            <input
                              type="checkbox"
                              name="is_officer"
                              defaultChecked={member.is_officer}
                              className="h-4 w-4"
                            />
                            <span>Chapter Officer</span>
                          </label>
                          <input
                            type="text"
                            name="officer_title"
                            defaultValue={member.officer_title ?? ""}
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
                            htmlFor={`desc-${member.id}`}
                            className="block font-tech text-xs font-bold uppercase tracking-wider"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Officer Role Description
                          </label>
                          <input
                            id={`desc-${member.id}`}
                            type="text"
                            name="officer_description"
                            defaultValue={member.officer_description ?? ""}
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

                      {/* Layer 2: Admin / Advisor & Granular Permission Flags */}
                      <div
                        className="border-t px-4 pt-4 pb-4 space-y-3"
                        style={{ borderColor: "var(--border-rule)" }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className="font-tech text-xs font-bold uppercase tracking-wider"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Layer 2 · Stackable Positions & Granular Flags
                          </span>
                          {!canEditAdminFlags && (
                            <span
                              className="font-tech text-xs"
                              style={{ color: "var(--text-muted)" }}
                            >
                              Admin-only (read-only for non-Admin member managers)
                            </span>
                          )}
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                          <label className="flex min-h-[44px] items-center gap-2 text-xs font-semibold">
                            <input
                              type="checkbox"
                              name="is_admin"
                              defaultChecked={member.is_admin}
                              disabled={!canEditAdminFlags}
                              className="h-4 w-4"
                            />
                            <span>Admin (Full Control)</span>
                          </label>

                          <label className="flex min-h-[44px] items-center gap-2 text-xs font-semibold">
                            <input
                              type="checkbox"
                              name="is_advisor"
                              defaultChecked={member.is_advisor}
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
                                defaultChecked={Boolean(member[flag.key])}
                                disabled={!canEditAdminFlags}
                                className="h-4 w-4"
                              />
                              <span>{flag.label}</span>
                            </label>
                          ))}
                        </div>

                        <div className="flex items-center justify-end gap-3 pt-2">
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
                            disabled={isPending}
                            className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                          >
                            {isPending ? "Saving..." : "Save Permissions"}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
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
                  <div className="relative">
                    <select
                      id="preapprove-status"
                      name="membership_status"
                      defaultValue="electee"
                      disabled={!canEditMembers}
                      className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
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
                    <ChevronDown
                      className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                      style={{ color: "var(--text-muted)" }}
                      aria-hidden="true"
                    />
                  </div>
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
              <>
                <div
                  role="region"
                  aria-label="CSV import preview"
                  tabIndex={0}
                  className="hidden md:block overflow-x-auto border"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <table className="w-full text-left text-xs">
                    <thead
                      className="border-b font-tech uppercase tracking-wider"
                      style={{
                        borderColor: "var(--border-rule)",
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-muted)",
                      }}
                    >
                      <tr>
                        <th className="px-3 py-2">Email</th>
                        <th className="px-3 py-2">Name</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Major</th>
                        <th className="px-3 py-2">Initiation</th>
                        <th className="px-3 py-2">Contact Default</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: "var(--border-rule)" }}>
                      {csvPreview.rows.slice(0, 12).map((row) => (
                        <tr key={row.email}>
                          <td className="px-3 py-2 font-tech">{row.email}</td>
                          <td className="px-3 py-2">{row.full_name || "—"}</td>
                          <td className="px-3 py-2">
                            {formatMembershipStatus(row.membership_status as MembershipStatus)}
                          </td>
                          <td className="px-3 py-2">{row.major ?? "—"}</td>
                          <td className="px-3 py-2 font-tech tabular-nums">{row.initiation_term ?? "—"}</td>
                          <td className="px-3 py-2">
                            <StatusLabel tone="neutral" label="Private" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div
                  className="md:hidden divide-y border"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  {csvPreview.rows.slice(0, 12).map((row) => (
                    <div key={row.email} className="p-3.5 space-y-1.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold truncate">
                            {row.full_name || "—"}
                          </div>
                          <div
                            className="font-tech truncate"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {row.email}
                          </div>
                        </div>
                        <StatusLabel tone="neutral" label="Private" />
                      </div>
                      <div
                        className="flex flex-wrap gap-x-3 gap-y-1 font-tech tabular-nums"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <span>
                          {formatMembershipStatus(row.membership_status as MembershipStatus)}
                        </span>
                        {row.major && <span>· {row.major}</span>}
                        {row.initiation_term && <span>· {row.initiation_term}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </>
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
