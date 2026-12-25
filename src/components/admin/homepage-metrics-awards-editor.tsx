"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  BarChart3,
  CheckCircle2,
  GraduationCap,
  Plus,
  Save,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  deleteChapterAwardAction,
  deleteImpactMetricAction,
  upsertImpactMetricAction,
} from "@/app/admin/actions";
import {
  deleteProfessorAwardAction,
  upsertChapterAwardWithStoryAction,
  upsertProfessorAwardAction,
  type ProfessorAwardRow,
} from "@/app/admin/content/awards-actions";
import type { ChapterAward, ImpactMetric } from "@/lib/cms/types";
import { useConfirmDialog } from "@/components/ui/confirm-dialog";

interface HomepageMetricsAwardsEditorProps {
  metrics: ImpactMetric[];
  awards: ChapterAward[];
  awardStoryUrls?: Record<string, string>;
  professorAwards?: ProfessorAwardRow[];
  canEdit: boolean;
  canEditProfessorAwards?: boolean;
}

export function HomepageMetricsAwardsEditor({
  metrics,
  awards,
  awardStoryUrls = {},
  professorAwards = [],
  canEdit,
  canEditProfessorAwards,
}: HomepageMetricsAwardsEditorProps) {
  const allowProfEdit = canEditProfessorAwards ?? canEdit;
  const router = useRouter();
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();
  const { confirm, dialog: confirmDialog } = useConfirmDialog();

  // New metric form
  const [newMetricLabel, setNewMetricLabel] = React.useState("");
  const [newMetricValue, setNewMetricValue] = React.useState("");
  const [newMetricDetail, setNewMetricDetail] = React.useState("");

  // New award form
  const [newAwardTitle, setNewAwardTitle] = React.useState("");
  const [newAwardYear, setNewAwardYear] = React.useState("");
  const [newAwardDesc, setNewAwardDesc] = React.useState("");
  const [newAwardStoryUrl, setNewAwardStoryUrl] = React.useState("");

  // New professor award form
  const [newProfYear, setNewProfYear] = React.useState("");
  const [newProfName, setNewProfName] = React.useState("");
  const [newProfDept, setNewProfDept] = React.useState("ECE");
  const [newProfStoryUrl, setNewProfStoryUrl] = React.useState("");
  const [newProfCitation, setNewProfCitation] = React.useState("");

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

  async function handleDeleteMetric(metric: ImpactMetric) {
    const ok = await confirm({
      title: "Delete Impact Metric?",
      description: `Delete metric "${metric.label}" from the homepage impact strip?`,
      confirmLabel: "Delete Metric",
      tone: "danger",
    });
    if (!ok) return;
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
      const res = await upsertChapterAwardWithStoryAction({
        id: award.id,
        title: String(fd.get("title") ?? ""),
        award_year: String(fd.get("award_year") ?? ""),
        description: String(fd.get("description") ?? ""),
        story_url: String(fd.get("story_url") ?? ""),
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
      const res = await upsertChapterAwardWithStoryAction({
        title: newAwardTitle,
        award_year: newAwardYear,
        description: newAwardDesc,
        story_url: newAwardStoryUrl,
        sort_order: awards.length + 1,
        is_active: true,
      });
      setBanner(res);
      if (res.ok) {
        setNewAwardTitle("");
        setNewAwardYear("");
        setNewAwardDesc("");
        setNewAwardStoryUrl("");
        router.refresh();
      }
    });
  }

  async function handleDeleteAward(award: ChapterAward) {
    const ok = await confirm({
      title: "Delete Chapter Award?",
      description: `Delete award "${award.title}"?`,
      confirmLabel: "Delete Award",
      tone: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await deleteChapterAwardAction(award.id);
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleSaveProfAward(
    e: React.FormEvent<HTMLFormElement>,
    entry: ProfessorAwardRow
  ) {
    e.preventDefault();
    if (!allowProfEdit) return;
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await upsertProfessorAwardAction({
        id: entry.id,
        academic_year: String(fd.get("academic_year") ?? ""),
        professor_name: String(fd.get("professor_name") ?? ""),
        department: String(fd.get("department") ?? ""),
        story_url: String(fd.get("story_url") ?? ""),
        citation: String(fd.get("citation") ?? ""),
        sort_order: Number(fd.get("sort_order") ?? entry.sort_order),
      });
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleAddProfAward(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!allowProfEdit) return;
    startTransition(async () => {
      const res = await upsertProfessorAwardAction({
        academic_year: newProfYear,
        professor_name: newProfName,
        department: newProfDept,
        story_url: newProfStoryUrl,
        citation: newProfCitation,
        sort_order: professorAwards.length + 1,
      });
      setBanner(res);
      if (res.ok) {
        setNewProfYear("");
        setNewProfName("");
        setNewProfDept("ECE");
        setNewProfStoryUrl("");
        setNewProfCitation("");
        router.refresh();
      }
    });
  }

  async function handleDeleteProfAward(entry: ProfessorAwardRow) {
    const ok = await confirm({
      title: "Delete Professor of the Year Entry?",
      description: `Delete ${entry.academic_year} Professor of the Year entry for "${entry.professor_name}"?`,
      confirmLabel: "Delete Entry",
      tone: "danger",
    });
    if (!ok) {
      return;
    }
    startTransition(async () => {
      const res = await deleteProfessorAwardAction(entry.id);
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
                  <label
                    htmlFor={`metric-value-${metric.id}`}
                    className="block font-tech text-xs font-bold uppercase"
                  >
                    Stat Value *
                  </label>
                  <input
                    id={`metric-value-${metric.id}`}
                    name="value"
                    type="text"
                    required
                    defaultValue={metric.value}
                    disabled={!canEdit}
                    className="min-h-[44px] w-full border px-2.5 font-tech text-sm font-bold tabular-nums"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor={`metric-sort-${metric.id}`}
                    className="block font-tech text-xs font-bold uppercase"
                  >
                    Sort Order
                  </label>
                  <input
                    id={`metric-sort-${metric.id}`}
                    name="sort_order"
                    type="number"
                    defaultValue={metric.sort_order}
                    disabled={!canEdit}
                    className="min-h-[44px] w-full border px-2.5 font-tech text-sm tabular-nums"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={`metric-label-${metric.id}`}
                  className="block font-tech text-xs font-bold uppercase"
                >
                  Label *
                </label>
                <input
                  id={`metric-label-${metric.id}`}
                  name="label"
                  type="text"
                  required
                  defaultValue={metric.label}
                  disabled={!canEdit}
                  className="min-h-[44px] w-full border px-2.5 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={`metric-detail-${metric.id}`}
                  className="block font-tech text-xs font-bold uppercase"
                >
                  Subtitle / Detail
                </label>
                <input
                  id={`metric-detail-${metric.id}`}
                  name="detail"
                  type="text"
                  defaultValue={metric.detail}
                  disabled={!canEdit}
                  className="min-h-[44px] w-full border px-2.5 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex min-h-[44px] items-center gap-2 text-xs font-ui">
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
                      className="inline-flex min-h-[44px] items-center gap-1 border px-2.5 font-tech text-xs uppercase"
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
                      className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#002855] px-3.5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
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
              <label
                htmlFor="new-metric-value"
                className="block font-tech text-xs font-bold uppercase"
              >
                New Value
              </label>
              <input
                id="new-metric-value"
                type="text"
                required
                value={newMetricValue}
                onChange={(e) => setNewMetricValue(e.target.value)}
                placeholder="e.g., 21"
                className="min-h-[44px] w-full border px-2.5 text-sm font-tech tabular-nums"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-metric-label"
                className="block font-tech text-xs font-bold uppercase"
              >
                New Label
              </label>
              <input
                id="new-metric-label"
                type="text"
                required
                value={newMetricLabel}
                onChange={(e) => setNewMetricLabel(e.target.value)}
                placeholder="e.g., EECS Courses Tutored"
                className="min-h-[44px] w-full border px-2.5 text-sm"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-metric-detail"
                className="block font-tech text-xs font-bold uppercase"
              >
                Detail (Optional)
              </label>
              <input
                id="new-metric-detail"
                type="text"
                value={newMetricDetail}
                onChange={(e) => setNewMetricDetail(e.target.value)}
                placeholder="e.g., Free drop-in in EECS Atrium"
                className="min-h-[44px] w-full border px-2.5 text-sm"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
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
                  <label
                    htmlFor={`award-title-${award.id}`}
                    className="block font-tech text-xs font-bold uppercase"
                  >
                    Award Title *
                  </label>
                  <input
                    id={`award-title-${award.id}`}
                    name="title"
                    type="text"
                    required
                    defaultValue={award.title}
                    disabled={!canEdit}
                    className="min-h-[44px] w-full border px-2.5 text-sm"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor={`award-year-${award.id}`}
                    className="block font-tech text-xs font-bold uppercase"
                  >
                    Year
                  </label>
                  <input
                    id={`award-year-${award.id}`}
                    name="award_year"
                    type="text"
                    defaultValue={award.award_year}
                    disabled={!canEdit}
                    className="min-h-[44px] w-full border px-2.5 font-tech text-sm tabular-nums"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={`award-desc-${award.id}`}
                  className="block font-tech text-xs font-bold uppercase"
                >
                  Description
                </label>
                <textarea
                  id={`award-desc-${award.id}`}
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

              <div className="space-y-1">
                <label
                  htmlFor={`award-story-${award.id}`}
                  className="block font-tech text-xs font-bold uppercase"
                >
                  Story URL (Optional)
                </label>
                <input
                  id={`award-story-${award.id}`}
                  name="story_url"
                  type="url"
                  defaultValue={awardStoryUrls[award.id] ?? ""}
                  disabled={!canEdit}
                  placeholder="https://ece.engin.umich.edu/stories/..."
                  className="min-h-[44px] w-full border px-2.5 text-xs"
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
                <label
                  htmlFor={`award-active-${award.id}`}
                  className="inline-flex min-h-[44px] items-center gap-2 text-xs font-ui"
                >
                  <input
                    id={`award-active-${award.id}`}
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
                      className="inline-flex min-h-[44px] items-center gap-1 border px-2.5 font-tech text-xs uppercase"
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
                      className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#002855] px-3.5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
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
            className="grid gap-3 border p-4 sm:grid-cols-2 lg:grid-cols-5 items-end"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <div className="space-y-1">
              <label
                htmlFor="new-award-title"
                className="block font-tech text-xs font-bold uppercase"
              >
                New Award Title
              </label>
              <input
                id="new-award-title"
                type="text"
                required
                value={newAwardTitle}
                onChange={(e) => setNewAwardTitle(e.target.value)}
                placeholder="e.g., Outstanding Chapter Award"
                className="min-h-[44px] w-full border px-2.5 text-sm"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-award-year"
                className="block font-tech text-xs font-bold uppercase"
              >
                Year
              </label>
              <input
                id="new-award-year"
                type="text"
                value={newAwardYear}
                onChange={(e) => setNewAwardYear(e.target.value)}
                placeholder="e.g., 2025–2026"
                className="min-h-[44px] w-full border px-2.5 text-sm font-tech"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-award-desc"
                className="block font-tech text-xs font-bold uppercase"
              >
                Description
              </label>
              <input
                id="new-award-desc"
                type="text"
                value={newAwardDesc}
                onChange={(e) => setNewAwardDesc(e.target.value)}
                placeholder="Short award summary"
                className="min-h-[44px] w-full border px-2.5 text-sm"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-award-story-url"
                className="block font-tech text-xs font-bold uppercase"
              >
                Story URL (Optional)
              </label>
              <input
                id="new-award-story-url"
                type="url"
                value={newAwardStoryUrl}
                onChange={(e) => setNewAwardStoryUrl(e.target.value)}
                placeholder="https://..."
                className="min-h-[44px] w-full border px-2.5 text-sm"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Award</span>
            </button>
          </form>
        )}
      </div>

      {/* Professor of the Year Archive */}
      <div
        className="border-t pt-8 space-y-4"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <div className="flex items-center gap-2">
          <GraduationCap
            className="h-4 w-4"
            style={{ color: "var(--brand-ieee-blue)" }}
            aria-hidden="true"
          />
          <h3 className="font-editorial text-xl tabular-nums">
            Professor of the Year Archive ({professorAwards.length})
          </h3>
        </div>
        <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
          Manage student-voted IEEE-HKN Professor of the Year recipients shown
          on <code className="font-tech">/awards</code>. Officers and content
          editors can add, edit, or remove entries with department story links.
        </p>

        {allowProfEdit && (
          <form
            onSubmit={handleAddProfAward}
            className="grid gap-3 border p-4 sm:grid-cols-2 lg:grid-cols-6 items-end"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <div className="space-y-1">
              <label
                htmlFor="new-prof-year"
                className="block font-tech text-xs font-bold uppercase"
              >
                Academic Year *
              </label>
              <input
                id="new-prof-year"
                type="text"
                required
                value={newProfYear}
                onChange={(e) => setNewProfYear(e.target.value)}
                placeholder="e.g., 2027"
                className="min-h-[44px] w-full border px-2.5 text-sm font-tech"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-prof-name"
                className="block font-tech text-xs font-bold uppercase"
              >
                Professor Name *
              </label>
              <input
                id="new-prof-name"
                type="text"
                required
                value={newProfName}
                onChange={(e) => setNewProfName(e.target.value)}
                placeholder="e.g., Jane Doe"
                className="min-h-[44px] w-full border px-2.5 text-sm"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-prof-dept"
                className="block font-tech text-xs font-bold uppercase"
              >
                Department
              </label>
              <select
                  id="new-prof-dept"
                  value={newProfDept}
                  onChange={(e) => setNewProfDept(e.target.value)}
                  className="min-h-[44px] w-full select-clean border pl-3 pr-10 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="ECE">ECE</option>
                  <option value="CSE">CSE</option>
                  <option value="EECS">EECS</option>
                </select>
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-prof-story"
                className="block font-tech text-xs font-bold uppercase"
              >
                Story URL
              </label>
              <input
                id="new-prof-story"
                type="url"
                value={newProfStoryUrl}
                onChange={(e) => setNewProfStoryUrl(e.target.value)}
                placeholder="https://ece.engin.umich.edu/..."
                className="min-h-[44px] w-full border px-2.5 text-sm"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-prof-citation"
                className="block font-tech text-xs font-bold uppercase"
              >
                Citation (Optional)
              </label>
              <input
                id="new-prof-citation"
                type="text"
                value={newProfCitation}
                onChange={(e) => setNewProfCitation(e.target.value)}
                placeholder="Short citation note"
                className="min-h-[44px] w-full border px-2.5 text-sm"
                style={{ borderColor: "var(--border-rule)" }}
              />
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Recipient</span>
            </button>
          </form>
        )}

        {professorAwards.length === 0 ? (
          <p
            className="border p-6 text-center text-xs"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-muted)",
            }}
          >
            No Professor of the Year records found in the database yet. Apply
            the Wave 1 migration to seed the 2016–2026 archive, or add an entry
            above.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {professorAwards.map((entry) => (
              <form
                key={entry.id}
                onSubmit={(e) => handleSaveProfAward(e, entry)}
                className="border p-4 space-y-3"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="space-y-1">
                    <label
                      htmlFor={`prof-year-${entry.id}`}
                      className="block font-tech text-xs font-bold uppercase"
                    >
                      Year *
                    </label>
                    <input
                      id={`prof-year-${entry.id}`}
                      name="academic_year"
                      type="text"
                      required
                      defaultValue={entry.academic_year}
                      disabled={!allowProfEdit}
                      className="min-h-[44px] w-full border px-2.5 font-tech text-sm font-bold tabular-nums"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-rule)",
                      }}
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label
                      htmlFor={`prof-name-${entry.id}`}
                      className="block font-tech text-xs font-bold uppercase"
                    >
                      Professor Name *
                    </label>
                    <input
                      id={`prof-name-${entry.id}`}
                      name="professor_name"
                      type="text"
                      required
                      defaultValue={entry.professor_name}
                      disabled={!allowProfEdit}
                      className="min-h-[44px] w-full border px-2.5 text-sm"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-rule)",
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`prof-dept-${entry.id}`}
                      className="block font-tech text-xs font-bold uppercase"
                    >
                      Dept
                    </label>
                    <input
                      id={`prof-dept-${entry.id}`}
                      name="department"
                      type="text"
                      defaultValue={entry.department ?? ""}
                      disabled={!allowProfEdit}
                      placeholder="ECE / CSE"
                      className="min-h-[44px] w-full border px-2.5 font-tech text-sm"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-rule)",
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor={`prof-story-${entry.id}`}
                    className="block font-tech text-xs font-bold uppercase"
                  >
                    Story URL
                  </label>
                  <input
                    id={`prof-story-${entry.id}`}
                    name="story_url"
                    type="url"
                    defaultValue={entry.story_url ?? ""}
                    disabled={!allowProfEdit}
                    placeholder="https://..."
                    className="min-h-[44px] w-full border px-2.5 text-xs"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="space-y-1 sm:col-span-3">
                    <label
                      htmlFor={`prof-citation-${entry.id}`}
                      className="block font-tech text-xs font-bold uppercase"
                    >
                      Citation (Optional)
                    </label>
                    <input
                      id={`prof-citation-${entry.id}`}
                      name="citation"
                      type="text"
                      defaultValue={entry.citation ?? ""}
                      disabled={!allowProfEdit}
                      placeholder="Optional teaching award note"
                      className="min-h-[44px] w-full border px-2.5 text-xs"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-rule)",
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`prof-sort-${entry.id}`}
                      className="block font-tech text-xs font-bold uppercase"
                    >
                      Sort
                    </label>
                    <input
                      id={`prof-sort-${entry.id}`}
                      name="sort_order"
                      type="number"
                      defaultValue={entry.sort_order}
                      disabled={!allowProfEdit}
                      className="min-h-[44px] w-full border px-2.5 font-tech text-sm tabular-nums"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-rule)",
                      }}
                    />
                  </div>
                </div>

                {allowProfEdit && (
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDeleteProfAward(entry)}
                      className="inline-flex min-h-[44px] items-center gap-1 border px-2.5 font-tech text-xs uppercase"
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
                      className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#002855] px-3.5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save</span>
                    </button>
                  </div>
                )}
              </form>
            ))}
          </div>
        )}
      </div>
      {confirmDialog}
    </div>
  );
}
