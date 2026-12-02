"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Upload } from "lucide-react";
import {
  deleteSponsorAction,
  uploadPublicAssetAction,
  upsertSponsorAction,
} from "@/app/admin/actions";
import { StatusLabel } from "@/components/ui/status-label";
import type { SponsorEntry, SponsorTier } from "@/lib/cms/types";

const EMPTY_FORM = {
  id: "",
  name: "",
  tier: "gold" as SponsorTier,
  logo_url: "",
  website_url: "",
  description: "",
  sort_order: 1,
  is_active: true,
};

export function SponsorsManager({
  sponsors,
  canEdit,
}: {
  sponsors: SponsorEntry[];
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

  function loadSponsor(s: SponsorEntry) {
    setForm({
      id: s.id,
      name: s.name,
      tier: s.tier,
      logo_url: s.logo_url ?? "",
      website_url: s.website_url ?? "",
      description: s.description,
      sort_order: s.sort_order,
      is_active: s.is_active,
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
    data.append("folder", "sponsors");
    const res = await uploadPublicAssetAction(data);
    setUploading(false);
    if (res.ok && res.data?.publicUrl) {
      setForm((prev) => ({ ...prev, logo_url: res.data!.publicUrl }));
    }
    setFeedback({ ok: res.ok, message: res.message });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setFeedback(null);
    const res = await upsertSponsorAction({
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
    const res = await deleteSponsorAction(id);
    setFeedback(res);
    if (res.ok) {
      if (form.id === id) setForm(EMPTY_FORM);
      router.refresh();
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 border p-5 space-y-4 self-start"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
          borderTop: "3px solid #FFC72C",
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-xl">
            {form.id ? "Edit Sponsor" : "Add Corporate Sponsor"}
          </h2>
          {form.id && (
            <button
              type="button"
              onClick={() => setForm(EMPTY_FORM)}
              className="font-tech text-xs uppercase underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              New Sponsor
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
          <span className="font-tech text-xs font-bold uppercase">
            Company Name
          </span>
          <input
            type="text"
            required
            disabled={!canEdit}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="min-h-[44px] w-full border px-3 text-sm"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">Tier</span>
            <select
              disabled={!canEdit}
              value={form.tier}
              onChange={(e) =>
                setForm({ ...form, tier: e.target.value as SponsorTier })
              }
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              <option value="platinum">Platinum</option>
              <option value="gold">Gold</option>
              <option value="silver">Silver</option>
              <option value="bronze">Bronze</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">
              Sort Order
            </span>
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

        <label className="block space-y-1">
          <span className="font-tech text-xs font-bold uppercase">
            Website URL
          </span>
          <input
            type="url"
            disabled={!canEdit}
            value={form.website_url}
            onChange={(e) => setForm({ ...form, website_url: e.target.value })}
            placeholder="https://company.com"
            className="min-h-[44px] w-full border px-3 text-sm"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          />
        </label>

        <label className="block space-y-1">
          <span className="font-tech text-xs font-bold uppercase">
            Short Description
          </span>
          <textarea
            rows={2}
            disabled={!canEdit}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full border p-3 text-sm"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          />
        </label>

        <div className="space-y-2">
          <span className="block font-tech text-xs font-bold uppercase">
            Logo URL or Upload
          </span>
          <input
            type="url"
            disabled={!canEdit}
            value={form.logo_url}
            onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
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
            <span>{uploading ? "Uploading..." : "Upload Logo"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/svg+xml"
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
          {saving ? "Saving..." : form.id ? "Update Sponsor" : "Add Sponsor"}
        </button>
      </form>

      <div className="lg:col-span-7 space-y-3">
        <div className="font-tech text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
          Current Sponsors ({sponsors.length})
        </div>
        <div
          className="divide-y border"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {sponsors.map((sponsor) => (
            <div
              key={sponsor.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div className="space-y-0.5 min-w-0">
                <div className="font-tech text-xs uppercase" style={{ color: "var(--status-pending)" }}>
                  {sponsor.tier} · #{sponsor.sort_order}
                </div>
                <div className="font-ui text-sm font-bold">{sponsor.name}</div>
                {sponsor.description && (
                  <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                    {sponsor.description}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => loadSponsor(sponsor)}
                  className="min-h-[44px] border px-3 font-tech text-xs font-semibold uppercase"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  Edit
                </button>
                {canEdit && (
                  <button
                    type="button"
                    aria-label={`Delete ${sponsor.name}`}
                    onClick={() => handleDelete(sponsor.id)}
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
