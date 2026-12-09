"use client";

import * as React from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  FileText,
  GripVertical,
  Pencil,
  Trash2,
  Users,
  X,
  XCircle,
} from "lucide-react";
import {
  awardTrackKey,
  REQUIREMENT_TRACK_OPTIONS,
  type AwardTrackRow,
  type RequirementCategoryRow,
  type RequirementTrack,
  type SemesterRow,
} from "@/lib/progress/types";
import { StatusLabel } from "@/components/ui/status-label";
import {
  cloneSemesterRequirementsAction,
  createAwardTrackAction,
  createRequirementCategoryAction,
  createSemesterAction,
  deleteAwardTrackAction,
  deleteRequirementCategoryAction,
  deleteSemesterAction,
  reorderRequirementCategoriesAction,
  setActiveSemesterAction,
  updateRequirementCategoryAction,
} from "@/app/admin/semesters/actions";

interface SemestersConsoleProps {
  semesters: SemesterRow[];
  categories: RequirementCategoryRow[];
  awardTracks: AwardTrackRow[];
  officerCountsBySemester: Record<string, number>;
}

export function SemestersConsole({
  semesters,
  categories,
  awardTracks,
  officerCountsBySemester,
}: SemestersConsoleProps) {
  const defaultSemId =
    semesters.find((s) => s.is_active)?.id ?? semesters[0]?.id ?? "";
  const [selectedSemId, setSelectedSemId] = React.useState(defaultSemId);
  const [localCategories, setLocalCategories] = React.useState(categories);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [confirmDeleteSemId, setConfirmDeleteSemId] = React.useState<string | null>(
    null
  );
  const [confirmDeleteAwardId, setConfirmDeleteAwardId] = React.useState<
    string | null
  >(null);
  const [cloneSourceId, setCloneSourceId] = React.useState<string>("");
  const [dragState, setDragState] = React.useState<{
    track: RequirementTrack;
    sourceId: string;
    overId: string | null;
  } | null>(null);
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  React.useEffect(() => {
    setLocalCategories(categories);
  }, [categories]);

  const semCategories = React.useMemo(
    () =>
      localCategories
        .filter((c) => c.semester_id === selectedSemId)
        .sort((a, b) => a.sort_order - b.sort_order),
    [localCategories, selectedSemId]
  );

  const semAwardTracks = React.useMemo(
    () => awardTracks.filter((a) => a.semester_id === selectedSemId),
    [awardTracks, selectedSemId]
  );

  const allTrackOptions = React.useMemo(
    () => [
      ...REQUIREMENT_TRACK_OPTIONS.map((opt) => ({
        value: opt.value as RequirementTrack,
        label: opt.label,
        isAward: false,
        award: null as AwardTrackRow | null,
      })),
      ...semAwardTracks.map((award) => ({
        value: awardTrackKey(award.slug) as RequirementTrack,
        label: `Award · ${award.name}`,
        isAward: true,
        award,
      })),
    ],
    [semAwardTracks]
  );

  const trackGroups = allTrackOptions.map((opt) => ({
    key: opt.value,
    label: opt.label,
    isAward: opt.isAward,
    award: opt.award,
    list: semCategories.filter((c) => c.track === opt.value),
  }));

  const uniqueParentSlugs = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const c of semCategories) {
      if (!map.has(c.slug)) map.set(c.slug, c.name);
    }
    return Array.from(map.entries());
  }, [semCategories]);

  function handleCloneRules() {
    if (!cloneSourceId || !selectedSemId) return;
    startTransition(async () => {
      const res = await cloneSemesterRequirementsAction(
        cloneSourceId,
        selectedSemId
      );
      setBanner(res);
      if (res.ok) setCloneSourceId("");
    });
  }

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

  function handleDeleteSemester(id: string) {
    startTransition(async () => {
      const res = await deleteSemesterAction(id);
      setBanner(res);
      setConfirmDeleteSemId(null);
      if (res.ok && selectedSemId === id) {
        const next = semesters.find((s) => s.id !== id);
        if (next) setSelectedSemId(next.id);
      }
    });
  }

  function handleCreateAwardTrack(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await createAwardTrackAction(formData);
      setBanner(res);
      if (res.ok) form.reset();
    });
  }

  function handleDeleteAwardTrack(id: string) {
    startTransition(async () => {
      const res = await deleteAwardTrackAction(id);
      setBanner(res);
      setConfirmDeleteAwardId(null);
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

  function handleUpdateCategory(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await updateRequirementCategoryAction(formData);
      setBanner(res);
      if (res.ok) setEditingId(null);
    });
  }

  function handleDeleteCategory(id: string, name: string) {
    if (!window.confirm(`Remove requirement category "${name}"?`)) return;
    startTransition(async () => {
      const res = await deleteRequirementCategoryAction(id);
      setBanner(res);
      if (res.ok && editingId === id) setEditingId(null);
    });
  }

  function handleDrop(track: RequirementTrack, targetId: string) {
    if (!dragState || dragState.track !== track) {
      setDragState(null);
      return;
    }

    const { sourceId } = dragState;
    setDragState(null);
    if (sourceId === targetId) return;

    const trackList = semCategories.filter((c) => c.track === track);
    const fromIndex = trackList.findIndex((c) => c.id === sourceId);
    const toIndex = trackList.findIndex((c) => c.id === targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const reordered = [...trackList];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);

    const orderMap = new Map(reordered.map((c, idx) => [c.id, idx + 1]));
    const previous = localCategories;

    setLocalCategories((prev) =>
      prev.map((c) =>
        orderMap.has(c.id) ? { ...c, sort_order: orderMap.get(c.id)! } : c
      )
    );

    startTransition(async () => {
      const res = await reorderRequirementCategoriesAction(
        selectedSemId,
        track,
        reordered.map((c) => c.id)
      );
      if (!res.ok) {
        setLocalCategories(previous);
      }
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
            {semesters.map((sem) => {
              const officerCount = officerCountsBySemester[sem.id] ?? 0;
              const isConfirmingDelete = confirmDeleteSemId === sem.id;
              return (
                <div
                  key={sem.id}
                  className="space-y-3 p-4"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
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
                      <div className="mt-1">
                        <Link
                          href={`/admin/leadership?semester=${sem.id}`}
                          className="inline-flex items-center gap-1.5 font-tech text-[11px] font-semibold uppercase tracking-wider hover:underline"
                          style={{ color: "var(--brand-ieee-blue)" }}
                        >
                          <Users className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {officerCount} linked officer
                            {officerCount === 1 ? "" : "s"} · Manage Officers →
                          </span>
                        </Link>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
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
                        <>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleActivate(sem.id)}
                            className="inline-flex min-h-[44px] items-center px-3 font-ui text-xs font-bold uppercase text-white disabled:opacity-50"
                            style={{ backgroundColor: "#002855" }}
                          >
                            Set Active
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              setConfirmDeleteSemId(
                                isConfirmingDelete ? null : sem.id
                              )
                            }
                            aria-label={`Delete semester ${sem.name}`}
                            title={`Delete ${sem.name}`}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border hover:opacity-80 disabled:opacity-50"
                            style={{
                              borderColor: "var(--brand-scarlet)",
                              color: "var(--brand-scarlet)",
                            }}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isConfirmingDelete && (
                    <div
                      className="flex flex-wrap items-center justify-between gap-3 border-l-4 px-3 py-2.5 text-xs"
                      style={{
                        borderColor: "var(--brand-scarlet)",
                        backgroundColor: "var(--bg-surface)",
                      }}
                    >
                      <span className="font-semibold">
                        Are you sure? Deleting &ldquo;{sem.name}&rdquo; permanently
                        removes its requirement rules and award tracks.
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleDeleteSemester(sem.id)}
                          className="inline-flex min-h-[36px] items-center px-3 font-ui text-xs font-bold uppercase text-white disabled:opacity-50"
                          style={{ backgroundColor: "#BA0C2F" }}
                        >
                          Yes, Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSemId(null)}
                          className="inline-flex min-h-[36px] items-center border px-3 font-ui text-xs font-bold uppercase"
                          style={{ borderColor: "var(--border-rule)" }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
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

      {/* Requirement Rules & Award Tracks for Selected Semester */}
      <div
        className="space-y-6 border-t pt-8"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-2xl">
              Requirement Rules ·{" "}
              {semesters.find((s) => s.id === selectedSemId)?.name ?? ""}
            </h2>
            <p
              className="font-tech text-xs"
              style={{ color: "var(--text-muted)" }}
            >
              Drag the left grip handle to reorder rules within a track, or click
              Edit to configure sub-requirement rollups and page hooks.
            </p>
          </div>

          {semesters.length > 1 && selectedSemId && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={cloneSourceId}
                onChange={(e) => setCloneSourceId(e.target.value)}
                aria-label="Source semester to clone rules from"
                className="min-h-[40px] border px-3 text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              >
                <option value="">Copy rules from another semester...</option>
                {semesters
                  .filter((s) => s.id !== selectedSemId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={isPending || !cloneSourceId}
                onClick={handleCloneRules}
                className="inline-flex min-h-[40px] items-center bg-[#002855] px-3.5 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-40"
              >
                Clone Rules
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {trackGroups.map((group) => (
            <div key={group.key} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-widest">
                    {group.isAward && (
                      <Award
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: "var(--status-pending)" }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate">
                      {group.label} ({group.list.length})
                    </span>
                  </h3>
                  {group.award && (
                    <div
                      className="mt-0.5 font-tech text-[10px] uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {group.award.requires_base_completion
                        ? "Base track + extras · "
                        : "Standalone · "}
                      Applies to:{" "}
                      {group.award.applies_to_tracks
                        .map((t) =>
                          t === "electee_undergrad"
                            ? "UG"
                            : t === "electee_grad"
                              ? "Grad"
                              : "Active"
                        )
                        .join(", ")}
                    </div>
                  )}
                </div>

                {group.award && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      setConfirmDeleteAwardId(
                        confirmDeleteAwardId === group.award!.id
                          ? null
                          : group.award!.id
                      )
                    }
                    aria-label={`Delete award track ${group.award.name}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center border hover:opacity-80"
                    style={{
                      borderColor: "var(--brand-scarlet)",
                      color: "var(--brand-scarlet)",
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {group.award && confirmDeleteAwardId === group.award.id && (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-l-4 px-3 py-2 text-xs"
                  style={{
                    borderColor: "var(--brand-scarlet)",
                    backgroundColor: "var(--bg-surface)",
                  }}
                >
                  <span>Delete &ldquo;{group.award.name}&rdquo; and its rules?</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDeleteAwardTrack(group.award!.id)}
                      className="px-2.5 py-1 font-ui text-[11px] font-bold uppercase text-white"
                      style={{ backgroundColor: "#BA0C2F" }}
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAwardId(null)}
                      className="border px-2.5 py-1 font-ui text-[11px] font-bold uppercase"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div
                className="divide-y border"
                style={{
                  borderColor: "var(--border-rule)",
                  borderTop: group.isAward ? "3px solid #FFC72C" : undefined,
                }}
              >
                {group.list.map((cat) => {
                  const isEditing = editingId === cat.id;
                  const isDragging = dragState?.sourceId === cat.id;
                  const isDropTarget =
                    dragState?.track === group.key &&
                    dragState?.overId === cat.id &&
                    dragState?.sourceId !== cat.id;

                  return (
                    <div
                      key={cat.id}
                      draggable={!isEditing && !isPending}
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", cat.id);
                        setDragState({
                          track: group.key,
                          sourceId: cat.id,
                          overId: null,
                        });
                      }}
                      onDragOver={(e) => {
                        if (dragState?.track !== group.key) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        if (dragState.overId !== cat.id) {
                          setDragState((prev) =>
                            prev ? { ...prev, overId: cat.id } : null
                          );
                        }
                      }}
                      onDragLeave={() => {
                        if (dragState?.overId === cat.id) {
                          setDragState((prev) =>
                            prev ? { ...prev, overId: null } : null
                          );
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDrop(group.key, cat.id);
                      }}
                      onDragEnd={() => setDragState(null)}
                      className={`p-3.5 transition-opacity ${
                        isDragging ? "opacity-40" : ""
                      }`}
                      style={{
                        borderColor: "var(--border-rule)",
                        borderTop: isDropTarget
                          ? "3px solid #FFC72C"
                          : undefined,
                        backgroundColor: isEditing
                          ? "var(--bg-surface)"
                          : undefined,
                      }}
                    >
                      {isEditing ? (
                        <form
                          onSubmit={handleUpdateCategory}
                          className="space-y-3"
                        >
                          <input type="hidden" name="id" value={cat.id} />
                          <div className="flex items-center justify-between">
                            <span
                              className="font-tech text-[11px] font-bold uppercase tracking-wider"
                              style={{ color: "var(--brand-ieee-blue)" }}
                            >
                              Edit Requirement
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="Cancel editing"
                              className="inline-flex h-8 w-8 items-center justify-center border"
                              style={{ borderColor: "var(--border-rule)" }}
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <input
                            name="name"
                            type="text"
                            required
                            defaultValue={cat.name}
                            aria-label="Requirement name"
                            className="min-h-[40px] w-full border px-2.5 text-sm"
                            style={{
                              backgroundColor: "var(--bg-canvas)",
                              borderColor: "var(--border-rule)",
                            }}
                          />

                          <div className="grid grid-cols-2 gap-2">
                            <select
                              name="unit"
                              defaultValue={cat.unit}
                              aria-label="Requirement unit"
                              className="min-h-[40px] border px-2 text-xs"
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
                              defaultValue={Number(cat.target_value)}
                              aria-label="Target value"
                              className="min-h-[40px] border px-2.5 font-tech text-xs"
                              style={{
                                backgroundColor: "var(--bg-canvas)",
                                borderColor: "var(--border-rule)",
                              }}
                            />
                          </div>

                          <select
                            name="track"
                            defaultValue={cat.track}
                            aria-label="Requirement track"
                            className="min-h-[40px] w-full border px-2 text-xs"
                            style={{
                              backgroundColor: "var(--bg-canvas)",
                              borderColor: "var(--border-rule)",
                            }}
                          >
                            {allTrackOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>

                          <input
                            name="description"
                            type="text"
                            defaultValue={cat.description ?? ""}
                            placeholder="Short description (optional)"
                            aria-label="Requirement description"
                            className="min-h-[40px] w-full border px-2.5 text-xs"
                            style={{
                              backgroundColor: "var(--bg-canvas)",
                              borderColor: "var(--border-rule)",
                            }}
                          />

                          <div className="grid grid-cols-2 gap-2">
                            <select
                              name="parent_slug"
                              defaultValue={cat.parent_slug ?? ""}
                              aria-label="Parent requirement rollup"
                              className="min-h-[40px] border px-2 text-xs"
                              style={{
                                backgroundColor: "var(--bg-canvas)",
                                borderColor: "var(--border-rule)",
                              }}
                            >
                              <option value="">No parent rollup</option>
                              {uniqueParentSlugs
                                .filter(([slug]) => slug !== cat.slug)
                                .map(([slug, label]) => (
                                  <option key={slug} value={slug}>
                                    Rolls up → {label} ({slug})
                                  </option>
                                ))}
                            </select>

                            <select
                              name="feature_hook"
                              defaultValue={cat.feature_hook ?? ""}
                              aria-label="Page integration hook"
                              className="min-h-[40px] border px-2 text-xs"
                              style={{
                                backgroundColor: "var(--bg-canvas)",
                                borderColor: "var(--border-rule)",
                              }}
                            >
                              <option value="">No page hook</option>
                              <option value="tutoring">Unlocks /tutoring</option>
                              <option value="db_cafe">Unlocks /db-cafe POS</option>
                            </select>
                          </div>

                          <label className="flex items-center gap-2 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              name="requires_pdf_upload"
                              defaultChecked={Boolean(cat.requires_pdf_upload)}
                            />
                            <span>Allow PDF upload (e.g., Electee Exam)</span>
                          </label>

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="submit"
                              disabled={isPending}
                              className="inline-flex min-h-[40px] items-center px-3.5 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
                              style={{
                                backgroundColor: "#002855",
                                borderBottom: "2px solid #FFC72C",
                              }}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="inline-flex min-h-[40px] items-center border px-3 font-ui text-xs font-bold uppercase"
                              style={{ borderColor: "var(--border-rule)" }}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              title="Drag to reorder"
                              aria-label={`Drag to reorder ${cat.name}`}
                              className="inline-flex h-10 w-6 shrink-0 cursor-grab items-center justify-center active:cursor-grabbing"
                              style={{ color: "var(--text-muted)" }}
                            >
                              <GripVertical
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            </span>
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-sm">
                                  {cat.name}
                                </span>
                                {cat.requires_pdf_upload && (
                                  <span
                                    className="inline-flex items-center gap-1 border px-1.5 py-0.5 font-tech text-[10px] font-bold uppercase"
                                    style={{
                                      borderColor: "var(--brand-ieee-blue)",
                                      color: "var(--brand-ieee-blue)",
                                    }}
                                  >
                                    <FileText
                                      className="h-2.5 w-2.5"
                                      aria-hidden="true"
                                    />
                                    PDF
                                  </span>
                                )}
                              </div>
                              <div
                                className="font-tech text-xs"
                                style={{ color: "var(--text-muted)" }}
                              >
                                Target: {Number(cat.target_value)} {cat.unit}
                                {cat.parent_slug ? ` · → ${cat.parent_slug}` : ""}
                                {cat.feature_hook ? ` · /${cat.feature_hook === "db_cafe" ? "db-cafe" : "tutoring"}` : ""}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => setEditingId(cat.id)}
                              aria-label={`Edit ${cat.name}`}
                              title={`Edit ${cat.name}`}
                              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center border hover:opacity-80"
                              style={{
                                borderColor: "var(--border-rule)",
                                color: "var(--brand-ieee-blue)",
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                handleDeleteCategory(cat.id, cat.name)
                              }
                              aria-label={`Delete ${cat.name}`}
                              title={`Delete ${cat.name}`}
                              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center border hover:opacity-80"
                              style={{
                                borderColor: "var(--brand-scarlet)",
                                color: "var(--brand-scarlet)",
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                {group.list.length === 0 && (
                  <p
                    className="p-4 text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    No rules configured for this track yet.
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Add Requirement Rule Form + Create Custom Award Track Form */}
        {selectedSemId && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleAddCategory}
              className="lg:col-span-7 border p-5 space-y-4"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <input type="hidden" name="semester_id" value={selectedSemId} />
              <div className="font-tech text-xs font-bold uppercase tracking-wider">
                Add Requirement Rule
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  name="name"
                  type="text"
                  required
                  placeholder="Rule Name (e.g., Service Hours)"
                  className="min-h-[44px] border px-3 text-sm sm:col-span-2"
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
                  {allTrackOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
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
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  name="parent_slug"
                  defaultValue=""
                  aria-label="Optional parent requirement"
                  className="min-h-[44px] border px-3 text-xs"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                >
                  <option value="">Sub-requirement of: None (standalone)</option>
                  {uniqueParentSlugs.map(([slug, label]) => (
                    <option key={slug} value={slug}>
                      Rolls up into {label} ({slug})
                    </option>
                  ))}
                </select>
                <select
                  name="feature_hook"
                  defaultValue=""
                  aria-label="Optional page integration hook"
                  className="min-h-[44px] border px-3 text-xs"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                >
                  <option value="">Page Hook: None</option>
                  <option value="tutoring">Tutoring Page (/tutoring)</option>
                  <option value="db_cafe">dB Cafe Page &amp; POS (/db-cafe)</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" name="requires_pdf_upload" />
                <span>
                  Allow Electee / Member PDF upload (e.g., Electee Exam)
                </span>
              </label>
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

            {/* Create Custom Award Track Form */}
            <form
              onSubmit={handleCreateAwardTrack}
              className="lg:col-span-5 border p-5 space-y-4"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
                borderTop: "3px solid #FFC72C",
              }}
            >
              <input type="hidden" name="semester_id" value={selectedSemId} />
              <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
                <Award
                  className="h-4 w-4"
                  style={{ color: "var(--status-pending)" }}
                  aria-hidden="true"
                />
                <span>Create Custom Award Track</span>
              </div>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Add optional recognition tracks (e.g., <strong>Exemplary Member</strong>)
                that stack extra requirements on top of selected base tracks.
              </p>
              <input
                name="name"
                type="text"
                required
                placeholder="Track Name (e.g., Exemplary Member)"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              />
              <input
                name="description"
                type="text"
                placeholder="Description (e.g., Complete base requirements + 5 extra service hours)"
                className="min-h-[44px] w-full border px-3 text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              />

              <fieldset className="space-y-1.5">
                <legend
                  className="font-tech text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  Applies To Base Tracks *
                </legend>
                <div className="flex flex-wrap gap-3 text-xs">
                  {REQUIREMENT_TRACK_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className="inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        name="applies_to_tracks"
                        value={opt.value}
                        defaultChecked
                      />
                      <span>{opt.shortLabel}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  name="requires_base_completion"
                  defaultChecked
                />
                <span>Require completing base track requirements first</span>
              </label>

              <button
                type="submit"
                disabled={isPending}
                className="inline-flex min-h-[44px] items-center px-5 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
                style={{
                  backgroundColor: "#002855",
                  borderBottom: "3px solid #FFC72C",
                }}
              >
                Create Award Track
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
