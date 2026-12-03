"use client";

import * as React from "react";
import { CheckCircle2, Trash2, XCircle } from "lucide-react";
import {
  REQUIREMENT_TRACK_OPTIONS,
  type RequirementCategoryRow,
  type SemesterRow,
} from "@/lib/progress/types";
import { StatusLabel } from "@/components/ui/status-label";
import {
  createRequirementCategoryAction,
  createSemesterAction,
  deleteRequirementCategoryAction,
  setActiveSemesterAction,
} from "@/app/admin/semesters/actions";

interface SemestersConsoleProps {
  semesters: SemesterRow[];
  categories: RequirementCategoryRow[];
}

export function SemestersConsole({
  semesters,
  categories,
}: SemestersConsoleProps) {
  const defaultSemId =
    semesters.find((s) => s.is_active)?.id ?? semesters[0]?.id ?? "";
  const [selectedSemId, setSelectedSemId] = React.useState(defaultSemId);
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const semCategories = React.useMemo(
    () => categories.filter((c) => c.semester_id === selectedSemId),
    [categories, selectedSemId]
  );

  const trackGroups = REQUIREMENT_TRACK_OPTIONS.map((opt) => ({
    key: opt.value,
    label: opt.label,
    list: semCategories.filter((c) => c.track === opt.value),
  }));

  function handleCreateSemester(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await createSemesterAction(formData);
      setBanner(res);
      if (res.ok) form.reset();
    });
  }

  function handleActivate(id: string) {
    startTransition(async () => {
      const res = await setActiveSemesterAction(id);
      setBanner(res);
    });
  }

  function handleAddCategory(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await createRequirementCategoryAction(formData);
      setBanner(res);
      if (res.ok) form.reset();
    });
  }

  function handleDeleteCategory(id: string, name: string) {
    if (!window.confirm(`Remove requirement category "${name}"?`)) return;
    startTransition(async () => {
      const res = await deleteRequirementCategoryAction(id);
      setBanner(res);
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

      {/* Semesters List + Create Form */}
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <h2 className="font-editorial text-2xl">Academic Semesters</h2>
          <div
            className="divide-y border"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {semesters.map((sem) => (
              <div
                key={sem.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{sem.name}</span>
                    {sem.is_active && (
                      <StatusLabel tone="approved" label="Active" />
                    )}
                  </div>
                  <div
                    className="font-tech text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {sem.starts_on} → {sem.ends_on}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSemId(sem.id)}
                    className="inline-flex min-h-[44px] items-center border px-3 font-ui text-xs font-bold uppercase"
                    style={{
                      borderColor:
                        selectedSemId === sem.id
                          ? "var(--brand-gold)"
                          : "var(--border-rule)",
                    }}
                  >
                    View Rules
                  </button>
                  {!sem.is_active && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleActivate(sem.id)}
                      className="inline-flex min-h-[44px] items-center px-3 font-ui text-xs font-bold uppercase text-white disabled:opacity-50"
                      style={{ backgroundColor: "#002855" }}
                    >
                      Set Active
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleCreateSemester}
          className="border p-5 space-y-4 self-start"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <h2 className="font-editorial text-2xl">Add New Semester</h2>
          <div className="space-y-1">
            <label
              htmlFor="sem-name"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Semester Name *
            </label>
            <input
              id="sem-name"
              name="name"
              type="text"
              required
              placeholder="e.g., Fall 2027"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="sem-start"
                className="block font-tech text-xs font-bold uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                Start Date *
              </label>
              <input
                id="sem-start"
                name="starts_on"
                type="date"
                required
                className="min-h-[44px] w-full border px-3 font-tech text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="sem-end"
                className="block font-tech text-xs font-bold uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                End Date *
              </label>
              <input
                id="sem-end"
                name="ends_on"
                type="date"
                required
                className="min-h-[44px] w-full border px-3 font-tech text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-[44px] items-center px-5 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
            style={{
              backgroundColor: "#002855",
              borderBottom: "3px solid #FFC72C",
            }}
          >
            Create Semester
          </button>
        </form>
      </div>

      {/* Requirement Rules for Selected Semester */}
      <div className="space-y-6 border-t pt-8" style={{ borderColor: "var(--border-rule)" }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-editorial text-2xl">
            Requirement Rules ·{" "}
            {semesters.find((s) => s.id === selectedSemId)?.name ?? ""}
          </h2>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {trackGroups.map((group) => (
            <div key={group.key} className="space-y-3">
              <h3 className="font-tech text-xs font-bold uppercase tracking-widest">
                {group.label} ({group.list.length})
              </h3>
              <div
                className="divide-y border"
                style={{ borderColor: "var(--border-rule)" }}
              >
                {group.list.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-3 p-4"
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold text-sm">{cat.name}</div>
                      <div
                        className="font-tech text-xs"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Target: {Number(cat.target_value)} {cat.unit}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDeleteCategory(cat.id, cat.name)}
                      aria-label={`Delete ${cat.name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border"
                      style={{
                        borderColor: "var(--brand-scarlet)",
                        color: "var(--brand-scarlet)",
                      }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {group.list.length === 0 && (
                  <p
                    className="p-4 text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    No rules configured for this track.
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Add Requirement Category Form */}
        {selectedSemId && (
          <form
            onSubmit={handleAddCategory}
            className="border p-5 space-y-4"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            <input type="hidden" name="semester_id" value={selectedSemId} />
            <div className="font-tech text-xs font-bold uppercase tracking-wider">
              Add Requirement Rule
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <input
                name="name"
                type="text"
                required
                placeholder="Rule Name (e.g., Service Hours)"
                className="min-h-[44px] border px-3 text-sm lg:col-span-2"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              />
              <select
                name="track"
                defaultValue="electee_undergrad"
                className="min-h-[44px] border px-3 text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-input)",
                }}
              >
                {REQUIREMENT_TRACK_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <select
                name="unit"
                defaultValue="hours"
                className="min-h-[44px] border px-3 text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              >
                <option value="hours">Hours</option>
                <option value="events">Events</option>
                <option value="points">Points</option>
                <option value="checklist">Manual Checklist</option>
              </select>
              <input
                name="target_value"
                type="number"
                step="0.5"
                min="0"
                defaultValue="1"
                placeholder="Target"
                className="min-h-[44px] border px-3 font-tech text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              />
            </div>
            <input
              name="description"
              type="text"
              placeholder="Short description shown on /progress (optional)"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            />
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-[44px] items-center px-5 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
              style={{
                backgroundColor: "#002855",
                borderBottom: "3px solid #FFC72C",
              }}
            >
              Add Requirement Rule
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
