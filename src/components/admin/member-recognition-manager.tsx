"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Award, Briefcase, ChevronDown, Plus, Trash2 } from "lucide-react";
import type { UserProfile } from "@/lib/auth/policy";
import { StatusLabel } from "@/components/ui/status-label";
import {
  addMemberAwardAction,
  addMemberOfficerHistoryAction,
  deleteMemberAwardAction,
  deleteMemberOfficerHistoryAction,
} from "@/app/admin/members/actions";

export interface AdminAwardRow {
  id: string;
  profile_id: string;
  title: string;
  term: string;
  description: string;
}

export interface AdminOfficerHistoryRow {
  id: string;
  profile_id: string;
  role_title: string;
  term: string;
  notes: string;
}

export function MemberRecognitionManager({
  profiles,
  awards,
  officerHistory,
  canEdit,
}: {
  profiles: Pick<UserProfile, "id" | "full_name" | "email">[];
  awards: AdminAwardRow[];
  officerHistory: AdminOfficerHistoryRow[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [feedback, setFeedback] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const nameById = React.useMemo(
    () =>
      new Map(
        profiles.map((p) => [p.id, p.full_name || p.email || "IEEE-HKN Member"])
      ),
    [profiles]
  );

  function handleAddAward(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canEdit) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      const res = await addMemberAwardAction(fd);
      setFeedback(res);
      if (res.ok) {
        form.reset();
        router.refresh();
      }
    });
  }

  function handleDeleteAward(id: string) {
    if (!canEdit) return;
    startTransition(async () => {
      const res = await deleteMemberAwardAction(id);
      setFeedback(res);
      if (res.ok) router.refresh();
    });
  }

  function handleAddHistory(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canEdit) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      const res = await addMemberOfficerHistoryAction(fd);
      setFeedback(res);
      if (res.ok) {
        form.reset();
        router.refresh();
      }
    });
  }

  function handleDeleteHistory(id: string) {
    if (!canEdit) return;
    startTransition(async () => {
      const res = await deleteMemberOfficerHistoryAction(id);
      setFeedback(res);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 border-l-4 px-4 py-3 text-xs"
          style={{
            borderColor: feedback.ok
              ? "var(--brand-ieee-blue)"
              : "var(--brand-scarlet)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <span>{feedback.message}</span>
          <StatusLabel
            tone={feedback.ok ? "approved" : "alert"}
            label={feedback.ok ? "Saved" : "Error"}
          />
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Member Awards */}
        <div className="space-y-4">
          <form
            onSubmit={handleAddAward}
            className="border p-5 space-y-3"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              borderTop: "3px solid #FFC72C",
            }}
          >
            <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>Grant Member Award</span>
            </div>

            <div className="relative">
              <select
                name="profile_id"
                required
                disabled={!canEdit}
                defaultValue=""
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="" disabled>
                  Select member...
                </option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name || p.email} ({p.email})
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                name="title"
                type="text"
                required
                disabled={!canEdit}
                placeholder="e.g. Best Electee Award"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              />
              <input
                name="term"
                type="text"
                disabled={!canEdit}
                placeholder="e.g. Fall 2026"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              />
            </div>

            <input
              name="description"
              type="text"
              disabled={!canEdit}
              placeholder="Optional description"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-input)",
                backgroundColor: "var(--bg-canvas)",
              }}
            />

            <button
              type="submit"
              disabled={!canEdit || isPending}
              className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Award</span>
            </button>
          </form>

          {awards.length > 0 && (
            <div
              className="divide-y border"
              style={{ borderColor: "var(--border-rule)" }}
            >
              {awards.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-3 p-3.5 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold">
                      {nameById.get(a.profile_id) ?? "Member"} · {a.title}
                    </div>
                    <div style={{ color: "var(--text-secondary)" }}>
                      {a.term}
                      {a.term && a.description ? " — " : ""}
                      {a.description}
                    </div>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleDeleteAward(a.id)}
                      aria-label={`Remove award ${a.title}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--brand-scarlet)",
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Manual Previous Officer History */}
        <div className="space-y-4">
          <form
            onSubmit={handleAddHistory}
            className="border p-5 space-y-3"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              borderTop: "3px solid #002855",
            }}
          >
            <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
              <Briefcase className="h-4 w-4" aria-hidden="true" />
              <span>Record Past Officer Position</span>
            </div>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Current and past entries on the Leadership page are automatically
              shown on member profiles. Use this form to add older terms not in
              the Leadership table.
            </p>

            <div className="relative">
              <select
                name="profile_id"
                required
                disabled={!canEdit}
                defaultValue=""
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="" disabled>
                  Select member...
                </option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name || p.email} ({p.email})
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                name="role_title"
                type="text"
                required
                disabled={!canEdit}
                placeholder="e.g. Vice President"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              />
              <input
                name="term"
                type="text"
                disabled={!canEdit}
                placeholder="e.g. Winter 2025"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              />
            </div>

            <input
              name="notes"
              type="text"
              disabled={!canEdit}
              placeholder="Optional notes"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-input)",
                backgroundColor: "var(--bg-canvas)",
              }}
            />

            <button
              type="submit"
              disabled={!canEdit || isPending}
              className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Position</span>
            </button>
          </form>

          {officerHistory.length > 0 && (
            <div
              className="divide-y border"
              style={{ borderColor: "var(--border-rule)" }}
            >
              {officerHistory.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-3 p-3.5 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold">
                      {nameById.get(h.profile_id) ?? "Member"} · {h.role_title}
                    </div>
                    <div style={{ color: "var(--text-secondary)" }}>
                      {h.term}
                      {h.term && h.notes ? " — " : ""}
                      {h.notes}
                    </div>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleDeleteHistory(h.id)}
                      aria-label={`Remove position ${h.role_title}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--brand-scarlet)",
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
