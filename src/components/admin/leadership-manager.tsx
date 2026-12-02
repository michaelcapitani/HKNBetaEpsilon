"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Upload } from "lucide-react";
import {
  deleteLeadershipAction,
  uploadPublicAssetAction,
  upsertLeadershipAction,
} from "@/app/admin/actions";
import { StatusLabel } from "@/components/ui/status-label";
import type { LeadershipEntry, LeadershipGroup } from "@/lib/cms/types";

const EMPTY_FORM = {
  id: "",
  full_name: "",
  role_title: "",
  role_group: "executive_board" as LeadershipGroup,
  role_description: "",
  email: "",
  photo_url: "",
  sort_order: 1,
  is_active: true,
};

export function LeadershipManager({
  entries,
  canEdit,
}: {
  entries: LeadershipEntry[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  function loadEntry(entry: LeadershipEntry) {
    setForm({
      id: entry.id,
      full_name: entry.full_name,
      role_title: entry.role_title,
      role_group: entry.role_group,
      role_description: entry.role_description,
      email: entry.email ?? "",
      photo_url: entry.photo_url ?? "",
      sort_order: entry.sort_order,
      is_active: entry.is_active,
    });
    setFeedback(null);
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !canEdit) return;
    setUploading(true);
    setFeedback(null);
    const data = new FormData();
    data.append("file", file);
    data.append("folder", "leadership");
    const res = await uploadPublicAssetAction(data);
    setUploading(false);
    if (res.ok && res.data?.publicUrl) {
      setForm((prev) => ({ ...prev, photo_url: res.data!.publicUrl }));
    }
    setFeedback({ ok: res.ok, message: res.message });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setFeedback(null);
    const res = await upsertLeadershipAction({
      ...form,
      id: form.id || undefined,
    });
    setSaving(false);
    setFeedback(res);
    if (res.ok) {
      setForm(EMPTY_FORM);
      router.refresh();
    }
  }

  async function handleDelete(id: string) {
    if (!canEdit) return;
    const res = await deleteLeadershipAction(id);
    setFeedback(res);
    if (res.ok) {
      if (form.id === id) setForm(EMPTY_FORM);
      router.refresh();
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Add / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 border p-5 space-y-4 self-start"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
          borderTop: "3px solid #002855",
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-xl">
            {form.id ? "Edit Officer / Advisor" : "Add Officer / Advisor"}
          </h2>
          {form.id && (
            <button
              type="button"
              onClick={() => setForm(EMPTY_FORM)}
              className="font-tech text-xs uppercase underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              New Entry
            </button>
          )}
        </div>

        {feedback && (
          <div
            className="flex items-center justify-between gap-2 border-l-4 px-3 py-2 text-xs"
            style={{
              borderColor: feedback.ok
                ? "var(--brand-ieee-blue)"
                : "var(--brand-scarlet)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <span>{feedback.message}</span>
            <StatusLabel
              tone={feedback.ok ? "approved" : "alert"}
              label={feedback.ok ? "OK" : "Error"}
            />
          </div>
        )}

        <label className="block space-y-1">
          <span className="font-tech text-xs font-bold uppercase">Full Name</span>
          <input
            type="text"
            required
            disabled={!canEdit}
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className="min-h-[44px] w-full border px-3 text-sm"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">Role Title</span>
            <input
              type="text"
              required
              disabled={!canEdit}
              value={form.role_title}
              onChange={(e) => setForm({ ...form, role_title: e.target.value })}
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
              }}
            />
          </label>

          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">Group</span>
            <select
              disabled={!canEdit}
              value={form.role_group}
              onChange={(e) =>
                setForm({
                  ...form,
                  role_group: e.target.value as LeadershipGroup,
                })
              }
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              <option value="executive_board">Executive Board</option>
              <option value="committee_chairs">Committee Chairs</option>
              <option value="faculty_advisors">Faculty Advisors</option>
            </select>
          </label>
        </div>

        <label className="block space-y-1">
          <span className="font-tech text-xs font-bold uppercase">
            1-Line Role Responsibility
          </span>
          <textarea
            rows={3}
            disabled={!canEdit}
            value={form.role_description}
            onChange={(e) =>
              setForm({ ...form, role_description: e.target.value })
            }
            className="w-full border p-3 text-sm"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">Email</span>
            <input
              type="email"
              disabled={!canEdit}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="uniqname@umich.edu"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
              }}
            />
          </label>

          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">Sort Order</span>
            <input
              type="number"
              disabled={!canEdit}
              value={form.sort_order}
              onChange={(e) =>
                setForm({ ...form, sort_order: Number(e.target.value) || 0 })
              }
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
              }}
            />
          </label>
        </div>

        <div className="space-y-2">
          <span className="block font-tech text-xs font-bold uppercase">
            Headshot URL or Upload
          </span>
          <input
            type="url"
            disabled={!canEdit}
            value={form.photo_url}
            onChange={(e) => setForm({ ...form, photo_url: e.target.value })}
            placeholder="https://..."
            className="min-h-[44px] w-full border px-3 text-xs"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          />
          <label
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 border px-4 font-tech text-xs font-semibold uppercase"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <Upload className="h-4 w-4" aria-hidden={true} />
            <span>{uploading ? "Uploading..." : "Upload Headshot"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={!canEdit || uploading}
              onChange={handleUpload}
              className="sr-only"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={!canEdit || saving}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
          style={{ borderBottom: "3px solid #FFC72C" }}
        >
          <Plus className="h-4 w-4" aria-hidden={true} />
          {saving ? "Saving..." : form.id ? "Update Entry" : "Add Leadership Entry"}
        </button>
      </form>

      {/* Roster List */}
      <div className="lg:col-span-7 space-y-3">
        <div className="font-tech text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
          Current Leadership Entries ({entries.length})
        </div>
        <div
          className="divide-y border"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div className="space-y-0.5 min-w-0">
                <div className="font-tech text-xs uppercase" style={{ color: "var(--brand-ieee-blue)" }}>
                  {entry.role_group.replace("_", " ")} · #{entry.sort_order}
                </div>
                <div className="font-ui text-sm font-bold">
                  {entry.full_name} — {entry.role_title}
                </div>
                <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                  {entry.role_description}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => loadEntry(entry)}
                  className="min-h-[44px] border px-3 font-tech text-xs font-semibold uppercase"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  Edit
                </button>
                {canEdit && (
                  <button
                    type="button"
                    aria-label={`Delete ${entry.full_name}`}
                    onClick={() => handleDelete(entry.id)}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border"
                    style={{
                      borderColor: "var(--border-rule)",
                      color: "var(--brand-scarlet)",
                    }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden={true} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
