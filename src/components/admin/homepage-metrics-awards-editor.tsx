"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Award, BarChart3, CheckCircle2, Plus, Save, Trash2, XCircle } from "lucide-react";
import {
  deleteChapterAwardAction,
  deleteImpactMetricAction,
  upsertChapterAwardAction,
  upsertImpactMetricAction,
} from "@/app/admin/actions";
import type { ChapterAward, ImpactMetric } from "@/lib/cms/types";

interface HomepageMetricsAwardsEditorProps {
  metrics: ImpactMetric[];
  awards: ChapterAward[];
  canEdit: boolean;
}

export function HomepageMetricsAwardsEditor({
  metrics,
  awards,
  canEdit,
}: HomepageMetricsAwardsEditorProps) {
  const router = useRouter();
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  // New metric form
  const [newMetricLabel, setNewMetricLabel] = React.useState("");
  const [newMetricValue, setNewMetricValue] = React.useState("");
  const [newMetricDetail, setNewMetricDetail] = React.useState("");

  // New award form
  const [newAwardTitle, setNewAwardTitle] = React.useState("");
  const [newAwardYear, setNewAwardYear] = React.useState("");
  const [newAwardDesc, setNewAwardDesc] = React.useState("");

  function handleSaveMetric(e: React.FormEvent<HTMLFormElement>, metric: ImpactMetric) {
    e.preventDefault();
    if (!canEdit) return;
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await upsertImpactMetricAction({
        id: metric.id,
        label: String(fd.get("label") ?? ""),
        value: String(fd.get("value") ?? ""),
        detail: String(fd.get("detail") ?? ""),
        sort_order: Number(fd.get("sort_order") ?? metric.sort_order),
        is_active: fd.get("is_active") === "on",
      });
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleAddMetric(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canEdit) return;
    startTransition(async () => {
      const res = await upsertImpactMetricAction({
        label: newMetricLabel,
        value: newMetricValue,
        detail: newMetricDetail,
        sort_order: metrics.length + 1,
        is_active: true,
      });
      setBanner(res);
      if (res.ok) {
        setNewMetricLabel("");
        setNewMetricValue("");
        setNewMetricDetail("");
        router.refresh();
      }
    });
  }

  function handleDeleteMetric(metric: ImpactMetric) {
    if (!window.confirm(`Delete metric "${metric.label}"?`)) return;
    startTransition(async () => {
      const res = await deleteImpactMetricAction(metric.id);
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleSaveAward(e: React.FormEvent<HTMLFormElement>, award: ChapterAward) {
    e.preventDefault();
    if (!canEdit) return;
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await upsertChapterAwardAction({
        id: award.id,
        title: String(fd.get("title") ?? ""),
        award_year: String(fd.get("award_year") ?? ""),
        description: String(fd.get("description") ?? ""),
        sort_order: Number(fd.get("sort_order") ?? award.sort_order),
        is_active: fd.get("is_active") === "on",
      });
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleAddAward(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canEdit) return;
    startTransition(async () => {
      const res = await upsertChapterAwardAction({
        title: newAwardTitle,
        award_year: newAwardYear,
        description: newAwardDesc,
        sort_order: awards.length + 1,
        is_active: true,
      });
      setBanner(res);
      if (res.ok) {
        setNewAwardTitle("");
        setNewAwardYear("");
        setNewAwardDesc("");
        router.refresh();
      }
    });
  }

  function handleDeleteAward(award: ChapterAward) {
    if (!window.confirm(`Delete award "${award.title}"?`)) return;
    startTransition(async () => {
      const res = await deleteChapterAwardAction(award.id);
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-10">
      {banner && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 border-l-4 px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: banner.ok
              ? "var(--status-approved)"
              : "var(--brand-scarlet)",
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
            className="font-tech text-xs font-bold uppercase underline"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Homepage Impact Metrics Strip */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <BarChart3
            className="h-4 w-4"
            style={{ color: "var(--brand-ieee-blue)" }}
            aria-hidden="true"
          />
          <h3 className="font-editorial text-xl">
            Homepage Impact Metrics Strip
          </h3>
        </div>
        <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
          Edit the 4 headline numbers shown directly below the homepage hero
          (e.g., Chapter Founded, Active Members, EECS Courses Tutored, Annual
          Service Hours).
        </p>

        <div className="grid gap-4 md:grid-cols-2">
          {metrics.map((metric) => (
            <form
              key={metric.id}
              onSubmit={(e) => handleSaveMetric(e, metric)}
              className="border p-4 space-y-3"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block font-tech text-[11px] font-bold uppercase">
                    Stat Value *
                  </label>
                  <input
                    name="value"
                    type="text"
                    required
                    defaultValue={metric.value}
                    disabled={!canEdit}
                    className="min-h-[40px] w-full border px-2.5 font-tech text-sm font-bold"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-tech text-[11px] font-bold uppercase">
                    Sort Order
                  </label>
                  <input
                    name="sort_order"
                    type="number"
                    defaultValue={metric.sort_order}
                    disabled={!canEdit}
                    className="min-h-[40px] w-full border px-2.5 font-tech text-sm"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block font-tech text-[11px] font-bold uppercase">
                  Label *
                </label>
                <input
                  name="label"
                  type="text"
                  required
                  defaultValue={metric.label}
                  disabled={!canEdit}
                  className="min-h-[40px] w-full border px-2.5 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                />
              </div>

              <div className="space-y-1">
                <label className="block font-tech text-[11px] font-bold uppercase">
                  Subtitle / Detail
                </label>
                <input
                  name="detail"
                  type="text"
                  defaultValue={metric.detail}
                  disabled={!canEdit}
                  className="min-h-[40px] w-full border px-2.5 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-ui">
                  <input
                    name="is_active"
                    type="checkbox"
                    defaultChecked={metric.is_active}
                    disabled={!canEdit}
                    className="h-4 w-4"
                  />
                  <span>Active on Homepage</span>
                </label>

                {canEdit && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDeleteMetric(metric)}
                      className="inline-flex min-h-[36px] items-center gap-1 border px-2.5 font-tech text-[11px] uppercase"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--brand-scarlet)",
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="inline-flex min-h-[36px] items-center gap-1.5 bg-[#002855] px-3.5 font-ui text-xs font-bold uppercase tracking-wider text-white"
                      style={{ borderBottom: "2px solid #FFC72C" }}
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save</span>
                    </button>
                  </div>
                )}
              </div>
            </form>
          ))}
        </div>

        {canEdit && (
          <form
            onSubmit={handleAddMetric}
            className="grid gap-3 border p-4 sm:grid-cols-4 items-end"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <div className="space-y-1">
              <label className="block font-tech text-[11px] font-bold uppercase">
                New Value
              </label>
              <input
                type="text"
                required
                value={newMetricValue}
                onChange={(e) => setNewMetricValue(e.target.value)}
                placeholder="e.g., 21"
                className="min-h-[40px] w-full border px-2.5 text-sm font-tech"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <div className="space-y-1">
              <label className="block font-tech text-[11px] font-bold uppercase">
                New Label
              </label>
              <input
                type="text"
                required
                value={newMetricLabel}
                onChange={(e) => setNewMetricLabel(e.target.value)}
                placeholder="e.g., EECS Courses Tutored"
                className="min-h-[40px] w-full border px-2.5 text-sm"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <div className="space-y-1">
              <label className="block font-tech text-[11px] font-bold uppercase">
                Detail (Optional)
              </label>
              <input
                type="text"
                value={newMetricDetail}
                onChange={(e) => setNewMetricDetail(e.target.value)}
                placeholder="e.g., Free drop-in in EECS Atrium"
                className="min-h-[40px] w-full border px-2.5 text-sm"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white"
              style={{ borderBottom: "2px solid #FFC72C" }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Metric</span>
            </button>
          </form>
        )}
      </div>

      {/* Homepage Chapter Awards */}
      <div
        className="border-t pt-8 space-y-4"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <div className="flex items-center gap-2">
          <Award
            className="h-4 w-4"
            style={{ color: "var(--status-pending)" }}
            aria-hidden="true"
          />
          <h3 className="font-editorial text-xl">
            Homepage IEEE-HKN Honors &amp; Awards
          </h3>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {awards.map((award) => (
            <form
              key={award.id}
              onSubmit={(e) => handleSaveAward(e, award)}
              className="border p-4 space-y-3"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="block font-tech text-[11px] font-bold uppercase">
                    Award Title *
                  </label>
                  <input
                    name="title"
                    type="text"
                    required
                    defaultValue={award.title}
                    disabled={!canEdit}
                    className="min-h-[40px] w-full border px-2.5 text-sm"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-tech text-[11px] font-bold uppercase">
                    Year
                  </label>
                  <input
                    name="award_year"
                    type="text"
                    defaultValue={award.award_year}
                    disabled={!canEdit}
                    className="min-h-[40px] w-full border px-2.5 font-tech text-sm"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block font-tech text-[11px] font-bold uppercase">
                  Description
                </label>
                <textarea
                  name="description"
                  rows={2}
                  defaultValue={award.description}
                  disabled={!canEdit}
                  className="w-full border p-2.5 text-xs"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                />
              </div>

              <input
                name="sort_order"
                type="hidden"
                defaultValue={award.sort_order}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-ui">
                  <input
                    name="is_active"
                    type="checkbox"
                    defaultChecked={award.is_active}
                    disabled={!canEdit}
                    className="h-4 w-4"
                  />
                  <span>Active on Homepage</span>
                </label>

                {canEdit && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDeleteAward(award)}
                      className="inline-flex min-h-[36px] items-center gap-1 border px-2.5 font-tech text-[11px] uppercase"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--brand-scarlet)",
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="inline-flex min-h-[36px] items-center gap-1.5 bg-[#002855] px-3.5 font-ui text-xs font-bold uppercase tracking-wider text-white"
                      style={{ borderBottom: "2px solid #FFC72C" }}
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save</span>
                    </button>
                  </div>
                )}
              </div>
            </form>
          ))}
        </div>

        {canEdit && (
          <form
            onSubmit={handleAddAward}
            className="grid gap-3 border p-4 sm:grid-cols-4 items-end"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <div className="space-y-1">
              <label className="block font-tech text-[11px] font-bold uppercase">
                New Award Title
              </label>
              <input
                type="text"
                required
                value={newAwardTitle}
                onChange={(e) => setNewAwardTitle(e.target.value)}
                placeholder="e.g., Outstanding Chapter Award"
                className="min-h-[40px] w-full border px-2.5 text-sm"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <div className="space-y-1">
              <label className="block font-tech text-[11px] font-bold uppercase">
                Year
              </label>
              <input
                type="text"
                value={newAwardYear}
                onChange={(e) => setNewAwardYear(e.target.value)}
                placeholder="e.g., 2025–2026"
                className="min-h-[40px] w-full border px-2.5 text-sm font-tech"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <div className="space-y-1">
              <label className="block font-tech text-[11px] font-bold uppercase">
                Description
              </label>
              <input
                type="text"
                value={newAwardDesc}
                onChange={(e) => setNewAwardDesc(e.target.value)}
                placeholder="Short award summary"
                className="min-h-[40px] w-full border px-2.5 text-sm"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white"
              style={{ borderBottom: "2px solid #FFC72C" }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Award</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
