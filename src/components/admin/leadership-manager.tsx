"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from "lucide-react";
import {
  deleteLeadershipAction,
  reorderLeadershipAction,
  upsertLeadershipAction,
} from "@/app/admin/actions";
import { StatusLabel } from "@/components/ui/status-label";
import { STANDARD_LEADERSHIP_ROLE_PRESETS } from "@/lib/cms/defaults";
import { resolveLeadershipPhotoUrl } from "@/lib/cms/leadership-photos";
import { LEADERSHIP_GROUP_META, sortLeadershipGroup } from "@/lib/cms/sorting";
import type { LeadershipEntry, LeadershipGroup } from "@/lib/cms/types";
import type { SemesterRow } from "@/lib/progress/types";

const EMPTY_FORM = {
  id: "",
  full_name: "",
  role_title: "",
  role_group: "executive_board" as LeadershipGroup,
  role_description: "",
  email: "",
  semester_id: "",
  is_active: true,
};

export function LeadershipManager({
  entries,
  semesters = [],
  initialSemesterId = "",
  canEdit,
}: {
  entries: LeadershipEntry[];
  semesters?: SemesterRow[];
  initialSemesterId?: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [localEntries, setLocalEntries] = React.useState(entries);
  const [filterSemesterId, setFilterSemesterId] =
    React.useState<string>(initialSemesterId);
  const [form, setForm] = React.useState({
    ...EMPTY_FORM,
    semester_id: initialSemesterId,
  });
  const [saving, setSaving] = React.useState(false);
  const [reorderingGroup, setReorderingGroup] =
    React.useState<LeadershipGroup | null>(null);
  const [feedback, setFeedback] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const editingEntry = form.id
    ? localEntries.find((e) => e.id === form.id) ?? null
    : null;

  React.useEffect(() => {
    setLocalEntries(entries);
  }, [entries]);

  function loadEntry(entry: LeadershipEntry) {
    setForm({
      id: entry.id,
      full_name: entry.full_name,
      role_title: entry.role_title,
      role_group: entry.role_group,
      role_description: entry.role_description,
      email: entry.email ?? "",
      semester_id: entry.semester_id ?? "",
      is_active: entry.is_active,
    });
    setFeedback(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setFeedback(null);
    const res = await upsertLeadershipAction({
      ...form,
      id: form.id || undefined,
      semester_id: form.semester_id || null,
    });
    setSaving(false);
    setFeedback(res);
    if (res.ok) {
      setForm({ ...EMPTY_FORM, semester_id: filterSemesterId });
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

  async function handleMove(
    group: LeadershipGroup,
    index: number,
    direction: -1 | 1
  ) {
    if (!canEdit || reorderingGroup) return;
    const groupItems = sortLeadershipGroup(localEntries, group);
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= groupItems.length) return;

    const reordered = [...groupItems];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    const newOrderById = new Map(
      reordered.map((item, idx) => [item.id, idx + 1])
    );

    const previousEntries = localEntries;
    setLocalEntries((prev) =>
      prev.map((item) =>
        newOrderById.has(item.id)
          ? { ...item, sort_order: newOrderById.get(item.id)! }
          : item
      )
    );

    setReorderingGroup(group);
    setFeedback(null);
    const res = await reorderLeadershipAction(
      group,
      reordered.map((item) => item.id)
    );
    setReorderingGroup(null);
    if (!res.ok) {
      setLocalEntries(previousEntries);
      setFeedback(res);
    } else {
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
              borderColor: "var(--border-input)",
              backgroundColor: "var(--bg-canvas)",
            }}
          />
        </label>

        <label className="block space-y-1">
          <span className="font-tech text-xs font-bold uppercase">
            Quick Role Preset (Optional)
          </span>
          <div className="relative">
            <select
              disabled={!canEdit}
              value=""
              onChange={(e) => {
                const preset = STANDARD_LEADERSHIP_ROLE_PRESETS.find(
                  (p) => p.role_title === e.target.value
                );
                if (!preset) return;
                setForm((prev) => ({
                  ...prev,
                  role_title: preset.role_title,
                  role_group: preset.role_group,
                  email: preset.email ?? "",
                  role_description:
                    prev.role_description.trim() || preset.role_description,
                }));
              }}
              className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
              style={{
                borderColor: "var(--border-input)",
                backgroundColor: "var(--bg-canvas)",
                color: "var(--text-primary)",
              }}
            >
              <option value="">Auto-fill role, group &amp; default email...</option>
              {STANDARD_LEADERSHIP_ROLE_PRESETS.map((preset) => (
                <option key={preset.role_title} value={preset.role_title}>
                  {preset.role_title}
                  {preset.role_group === "committee_chairs" ? " (Committee)" : ""}
                  {preset.email ? ` — ${preset.email}` : ""}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
              aria-hidden={true}
            />
          </div>
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">
              Role / Committee Title
            </span>
            <input
              type="text"
              required
              disabled={!canEdit}
              value={form.role_title}
              onChange={(e) => setForm({ ...form, role_title: e.target.value })}
              placeholder="e.g. Tutoring Chair, Faculty Advisor"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-input)",
                backgroundColor: "var(--bg-canvas)",
              }}
            />
          </label>

          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">Group</span>
            <div className="relative">
              <select
                disabled={!canEdit}
                value={form.role_group}
                onChange={(e) =>
                  setForm({
                    ...form,
                    role_group: e.target.value as LeadershipGroup,
                  })
                }
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="executive_board">Executive Board</option>
                <option value="committee_chairs">Committee Chairs</option>
                <option value="faculty_advisors">Faculty &amp; Chapter Advisors</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden={true}
              />
            </div>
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
              borderColor: "var(--border-input)",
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
                borderColor: "var(--border-input)",
                backgroundColor: "var(--bg-canvas)",
              }}
            />
          </label>

          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">
              Linked Semester
            </span>
            <div className="relative">
              <select
                disabled={!canEdit}
                value={form.semester_id}
                onChange={(e) => setForm({ ...form, semester_id: e.target.value })}
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="">Ongoing / All Semesters</option>
                {semesters.map((sem) => (
                  <option key={sem.id} value={sem.id}>
                    {sem.name}
                    {sem.is_active ? " (Active)" : ""}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden={true}
              />
            </div>
          </label>
        </div>

        <div
          className="border p-3 space-y-1.5"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-canvas)",
          }}
        >
          <span className="block font-tech text-xs font-bold uppercase">
            Synced from Personal Profile
          </span>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Headshots, display name, major, and graduation term sync
            automatically from each member&apos;s personal{" "}
            <span className="font-tech">/profile</span> (matched by{" "}
            <span className="font-tech">@umich.edu</span> email or full name).
            Officers can update their photo directly on their profile page.
          </p>
          {editingEntry && (
            <p
              className="font-tech text-xs uppercase tracking-wider pt-0.5"
              style={{ color: "var(--text-muted)" }}
            >
              {editingEntry.profile_matched
                ? editingEntry.profile_avatar_url
                  ? "Status: Linked to member profile (using profile photo)"
                  : "Status: Linked to member profile (no profile photo uploaded yet)"
                : editingEntry.photo_url
                  ? "Status: Legacy headshot fallback (no matching member profile)"
                  : "Status: No matching member profile yet (showing initials)"}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={!canEdit || saving}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden={true} />
          {saving ? "Saving..." : form.id ? "Update Entry" : "Add Leadership Entry"}
        </button>
      </form>

      {/* Grouped Roster List */}
      <div className="lg:col-span-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="font-tech text-xs font-bold uppercase tracking-widest tabular-nums"
            style={{ color: "var(--text-muted)" }}
          >
            Current Leadership Roster (
            {
              localEntries.filter((e) =>
                !filterSemesterId
                  ? true
                  : filterSemesterId === "__ongoing__"
                    ? !e.semester_id
                    : e.semester_id === filterSemesterId
              ).length
            }
            )
          </div>

          {semesters.length > 0 && (
            <div className="relative">
              <select
                aria-label="Filter officers by semester"
                value={filterSemesterId}
                onChange={(e) => setFilterSemesterId(e.target.value)}
                className="min-h-[44px] appearance-none border pl-3 pr-10 font-tech text-xs"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="">All Semesters</option>
                <option value="__ongoing__">Ongoing / Unassigned</option>
                {semesters.map((sem) => (
                  <option key={sem.id} value={sem.id}>
                    {sem.name}
                    {sem.is_active ? " (Active)" : ""}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden={true}
              />
            </div>
          )}
        </div>

        {LEADERSHIP_GROUP_META.map((group) => {
          const visibleEntries = localEntries.filter((e) =>
            !filterSemesterId
              ? true
              : filterSemesterId === "__ongoing__"
                ? !e.semester_id
                : e.semester_id === filterSemesterId
          );
          const items = sortLeadershipGroup(visibleEntries, group.key);
          const isBusy = reorderingGroup === group.key;

          return (
            <div key={group.key} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-ui text-xs font-bold uppercase tracking-wider tabular-nums">
                  {group.title} ({items.length})
                </h3>
                <span
                  className="font-tech text-xs uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  {group.autoSorted
                    ? "Auto-sorted: Committee A–Z, then Name A–Z"
                    : "Use ↑ / ↓ to reorder"}
                </span>
              </div>

              {items.length === 0 ? (
                <div
                  className="border p-4 text-xs"
                  style={{
                    borderColor: "var(--border-rule)",
                    color: "var(--text-muted)",
                  }}
                >
                  No entries in {group.title} yet.
                </div>
              ) : (
                <div
                  className="divide-y border"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  {items.map((entry, idx) => {
                    const resolvedPhoto = resolveLeadershipPhotoUrl(entry);
                    const initials = entry.full_name
                      .split(/\s+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase() ?? "")
                      .join("");
                    return (
                    <div
                      key={entry.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {resolvedPhoto ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolvedPhoto}
                            alt={entry.full_name}
                            referrerPolicy="no-referrer"
                            className="h-10 w-10 shrink-0 border object-cover"
                            style={{ borderColor: "var(--border-rule)" }}
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#002855] font-tech text-xs font-bold text-[#FFC72C]"
                          >
                            {initials}
                          </div>
                        )}
                        <div className="space-y-0.5 min-w-0">
                          <div
                            className="font-tech text-xs uppercase"
                            style={{ color: "var(--brand-ieee-blue)" }}
                          >
                            {entry.role_title}
                          </div>
                          <div className="font-ui text-sm font-bold">
                            {entry.full_name}
                          </div>
                          {(entry.profile_major || entry.profile_grad_term) && (
                            <div
                              className="font-tech text-xs truncate"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {[entry.profile_major, entry.profile_grad_term]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                          )}
                          {entry.role_description && (
                            <p
                              className="text-xs truncate"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {entry.role_description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {canEdit && !group.autoSorted && items.length > 1 && (
                          <>
                            <button
                              type="button"
                              aria-label={`Move ${entry.full_name} up`}
                              disabled={idx === 0 || isBusy}
                              onClick={() => handleMove(group.key, idx, -1)}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border disabled:opacity-30"
                              style={{ borderColor: "var(--border-rule)" }}
                            >
                              <ArrowUp className="h-4 w-4" aria-hidden={true} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${entry.full_name} down`}
                              disabled={idx === items.length - 1 || isBusy}
                              onClick={() => handleMove(group.key, idx, 1)}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border disabled:opacity-30"
                              style={{ borderColor: "var(--border-rule)" }}
                            >
                              <ArrowDown className="h-4 w-4" aria-hidden={true} />
                            </button>
                          </>
                        )}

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
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
