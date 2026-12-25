"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Award,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import type {
  PhotocompRoundRow,
  PhotocompRoundStatus,
  PhotocompSubmissionRow,
} from "@/lib/photocomp/types";
import {
  createPhotocompRoundAction,
  deletePhotocompSubmissionAction,
  moderatePhotocompSubmissionAction,
  updatePhotocompRoundStatusAction,
} from "@/app/photocomp/actions";

interface SemesterOption {
  id: string;
  name: string;
  is_active: boolean;
}

interface PhotocompAdminClientProps {
  rounds: PhotocompRoundRow[];
  activeRoundId: string;
  submissions: PhotocompSubmissionRow[];
  semesters: SemesterOption[];
}

export function PhotocompAdminClient({
  rounds,
  activeRoundId,
  submissions,
  semesters,
}: PhotocompAdminClientProps) {
  const router = useRouter();
  const activeSemesterId =
    semesters.find((s) => s.is_active)?.id ?? semesters[0]?.id ?? "";

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [semesterId, setSemesterId] = React.useState(activeSemesterId);
  const [status, setStatus] = React.useState<PhotocompRoundStatus>("open");
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const activeRound =
    rounds.find((r) => r.id === activeRoundId) ?? rounds[0] ?? null;

  function handleCreateRound(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createPhotocompRoundAction({
        title,
        description,
        semester_id: semesterId || null,
        status,
      });
      setBanner(res);
      if (res.ok) {
        setTitle("");
        setDescription("");
        router.refresh();
      }
    });
  }

  function handleRoundStatus(roundId: string, nextStatus: PhotocompRoundStatus) {
    startTransition(async () => {
      const res = await updatePhotocompRoundStatusAction(roundId, nextStatus);
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleToggleVisibility(sub: PhotocompSubmissionRow) {
    const nextStatus =
      sub.moderation_status === "approved" ? "hidden" : "approved";
    startTransition(async () => {
      const res = await moderatePhotocompSubmissionAction({
        submissionId: sub.id,
        moderation_status: nextStatus,
      });
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleToggleWinner(sub: PhotocompSubmissionRow) {
    const nextWinner = !sub.is_winner;
    let label = sub.winner_label;
    if (nextWinner) {
      const input = window.prompt(
        "Optional winner label (e.g., 1st Place, Best Event Photo):",
        sub.winner_label || "Winner"
      );
      if (input === null) return;
      label = input;
    }
    startTransition(async () => {
      const res = await moderatePhotocompSubmissionAction({
        submissionId: sub.id,
        is_winner: nextWinner,
        winner_label: nextWinner ? label : "",
      });
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleDelete(sub: PhotocompSubmissionRow) {
    if (!window.confirm(`Permanently delete "${sub.file_name}"?`)) return;
    startTransition(async () => {
      const res = await deletePhotocompSubmissionAction(sub.id);
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-8">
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

      {/* Create New Photocomp Round */}
      <form
        onSubmit={handleCreateRound}
        className="border p-6 space-y-4"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="space-y-1">
          <div
            className="font-tech text-xs font-bold uppercase tracking-widest"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            New Photocomp Round
          </div>
          <h2 className="font-editorial text-2xl">Create Submission Round</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1 sm:col-span-2">
            <label
              htmlFor="pcr-title"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Round Title *
            </label>
            <input
              id="pcr-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Fall 2026 Photocomp"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="pcr-semester"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Semester
            </label>
            <div className="relative">
              <select
                id="pcr-semester"
                value={semesterId}
                onChange={(e) => setSemesterId(e.target.value)}
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="">No Semester</option>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.is_active ? "(Active)" : ""}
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
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1 sm:col-span-2">
            <label
              htmlFor="pcr-desc"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Prompt / Instructions
            </label>
            <input
              id="pcr-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share photos from socials, tutoring, dB Cafe, and outreach..."
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="pcr-status"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Initial Status
            </label>
            <div className="relative">
              <select
                id="pcr-status"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as PhotocompRoundStatus)
                }
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="open">Open (Accepting Uploads)</option>
                <option value="draft">Draft (Hidden)</option>
                <option value="closed">Closed (Gallery Only)</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{isPending ? "Creating..." : "Create Round"}</span>
        </button>
      </form>

      {/* Round Switcher & Bulk ZIP Export */}
      {activeRound && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4" style={{ borderColor: "var(--border-rule)" }}>
            <div className="flex flex-wrap items-center gap-2">
              {rounds.map((r) => {
                const active = r.id === activeRound.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => router.push(`/admin/photocomp?round=${r.id}`)}
                    className="min-h-[44px] border px-3.5 font-tech text-xs font-bold uppercase"
                    style={{
                      borderColor: active
                        ? "var(--brand-gold)"
                        : "var(--border-rule)",
                      backgroundColor: active ? "#002855" : "var(--bg-canvas)",
                      color: active ? "#FFFFFF" : "var(--text-primary)",
                    }}
                  >
                    {r.title} · {r.status}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <select
                  aria-label="Update round status"
                  value={activeRound.status}
                  disabled={isPending}
                  onChange={(e) =>
                    handleRoundStatus(
                      activeRound.id,
                      e.target.value as PhotocompRoundStatus
                    )
                  }
                  className="min-h-[44px] appearance-none border pl-3 pr-10 font-tech text-xs font-bold uppercase"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="draft">Draft</option>
                  <option value="open">Open</option>
                  <option value="closed">Closed</option>
                  <option value="archived">Archived</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>

              <a
                href={`/api/photocomp/zip?roundId=${encodeURIComponent(activeRound.id)}`}
                className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] tabular-nums"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download All Approved ({submissions.filter((s) => s.moderation_status === "approved").length}) ZIP</span>
              </a>
            </div>
          </div>

          {submissions.length === 0 ? (
            <div
              className="border p-6 text-center text-sm"
              style={{
                borderColor: "var(--border-rule)",
                color: "var(--text-muted)",
              }}
            >
              <Archive className="mx-auto mb-2 h-6 w-6 opacity-60" aria-hidden="true" />
              No submissions uploaded to this round yet.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {submissions.map((sub) => (
                <article
                  key={sub.id}
                  className="border overflow-hidden flex flex-col"
                  style={{
                    borderColor: sub.is_winner
                      ? "var(--brand-gold)"
                      : "var(--border-rule)",
                    backgroundColor: "var(--bg-canvas)",
                    opacity: sub.moderation_status === "hidden" ? 0.6 : 1,
                  }}
                >
                  <div className="relative aspect-[4/3] bg-slate-900/10">
                    {sub.signed_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={sub.signed_url}
                        alt={sub.caption || sub.file_name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    )}
                    {sub.is_winner && (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 bg-[#FFC72C] px-2 py-0.5 font-tech text-xs font-bold uppercase text-[#002855]">
                        <Award className="h-3 w-3" aria-hidden="true" />
                        {sub.winner_label || "Winner"}
                      </span>
                    )}
                    {sub.moderation_status === "hidden" && (
                      <span className="absolute right-2 top-2 bg-black/80 px-2 py-0.5 font-tech text-xs font-bold uppercase text-white">
                        Hidden
                      </span>
                    )}
                  </div>

                  <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between text-xs font-tech">
                        <span style={{ color: "var(--brand-ieee-blue)" }}>
                          {sub.category}
                        </span>
                        <span style={{ color: "var(--text-muted)" }}>
                          {sub.submitter_name}
                        </span>
                      </div>
                      <p className="text-xs font-medium">
                        {sub.caption || sub.file_name}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: "var(--border-rule)" }}>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleToggleWinner(sub)}
                        className="inline-flex min-h-[44px] items-center gap-1 border px-3 font-tech text-xs font-bold uppercase"
                        style={{
                          borderColor: sub.is_winner
                            ? "var(--brand-gold)"
                            : "var(--border-rule)",
                        }}
                      >
                        <Award className="h-3 w-3" aria-hidden="true" />
                        <span>{sub.is_winner ? "Unmark Winner" : "Winner"}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleToggleVisibility(sub)}
                        className="inline-flex min-h-[44px] items-center gap-1 border px-3 font-tech text-xs uppercase"
                        style={{ borderColor: "var(--border-rule)" }}
                      >
                        {sub.moderation_status === "approved" ? (
                          <>
                            <EyeOff className="h-3 w-3" aria-hidden="true" />
                            <span>Hide</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            <span>Approve</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDelete(sub)}
                        className="ml-auto inline-flex min-h-[44px] items-center gap-1 px-2 font-tech text-xs uppercase"
                        style={{ color: "var(--brand-scarlet)" }}
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
