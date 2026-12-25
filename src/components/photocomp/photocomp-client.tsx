"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Camera,
  CheckCircle2,
  ChevronDown,
  Download,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  PHOTOCOMP_CATEGORIES,
  PHOTOCOMP_MAX_BATCH_FILES,
  PHOTOCOMP_MAX_FILE_BYTES,
  type PhotocompRoundRow,
  type PhotocompSubmissionRow,
} from "@/lib/photocomp/types";
import {
  deletePhotocompSubmissionAction,
  registerPhotocompSubmissionAction,
} from "@/app/photocomp/actions";
import { useFocusTrap } from "@/lib/a11y/use-focus-trap";

interface PhotocompClientProps {
  rounds: PhotocompRoundRow[];
  activeRoundId: string;
  submissions: PhotocompSubmissionRow[];
  currentProfileId: string;
  canManage: boolean;
}

interface QueuedPhoto {
  id: string;
  file: File;
  previewUrl: string;
  caption: string;
}

function sanitizeFileName(raw: string): string {
  return (
    raw
      .replace(/[^a-zA-Z0-9._-]+/g, "_")
      .replace(/^_+/, "")
      .slice(0, 120) || "photo.jpg"
  );
}

export function PhotocompClient({
  rounds,
  activeRoundId,
  submissions,
  currentProfileId,
  canManage,
}: PhotocompClientProps) {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = React.useState("All");
  const [onlyMine, setOnlyMine] = React.useState(false);

  // Upload queue state
  const [uploadCategory, setUploadCategory] = React.useState("Events");
  const [batchCaption, setBatchCaption] = React.useState("");
  const [queue, setQueue] = React.useState<QueuedPhoto[]>([]);
  const [isDragging, setIsDragging] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState({
    done: 0,
    total: 0,
  });
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [lightbox, setLightbox] = React.useState<PhotocompSubmissionRow | null>(
    null
  );
  const [isPending, startTransition] = React.useTransition();

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const lightboxRef = React.useRef<HTMLDivElement | null>(null);
  const closeLightbox = React.useCallback(() => setLightbox(null), []);
  useFocusTrap(Boolean(lightbox), lightboxRef, closeLightbox);

  const activeRound =
    rounds.find((r) => r.id === activeRoundId) ?? rounds[0] ?? null;

  const queueRef = React.useRef<QueuedPhoto[]>(queue);
  React.useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  // Clean up object URLs only on unmount (not on every caption keystroke!)
  React.useEffect(() => {
    return () => {
      for (const q of queueRef.current) URL.revokeObjectURL(q.previewUrl);
    };
  }, []);

  function addFilesToQueue(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    const rejected: string[] = [];
    const next: QueuedPhoto[] = [];
    const remainingSlots = Math.max(0, PHOTOCOMP_MAX_BATCH_FILES - queue.length);

    for (const file of incoming) {
      if (next.length >= remainingSlots) {
        rejected.push(
          `batch limit reached (max ${PHOTOCOMP_MAX_BATCH_FILES} photos per upload)`
        );
        break;
      }
      if (!file.type.startsWith("image/")) {
        rejected.push(`${file.name} (not an image)`);
        continue;
      }
      if (file.size > PHOTOCOMP_MAX_FILE_BYTES) {
        rejected.push(`${file.name} (> 15 MB)`);
        continue;
      }
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        caption: "",
      });
    }

    if (next.length > 0) {
      setQueue((prev) => [...prev, ...next]);
    }
    if (rejected.length > 0) {
      setBanner({
        ok: false,
        message: `Skipped ${rejected.length} file(s): ${rejected.slice(0, 3).join(", ")}${rejected.length > 3 ? "…" : ""}`,
      });
    }
  }

  function removeQueued(id: string) {
    setQueue((prev) => {
      const target = prev.find((q) => q.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((q) => q.id !== id);
    });
  }

  async function handleUploadAll() {
    if (!activeRound || activeRound.status !== "open" || queue.length === 0) {
      return;
    }

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setBanner({ ok: false, message: "Supabase client is not configured." });
      return;
    }

    setUploading(true);
    setBanner(null);
    setUploadProgress({ done: 0, total: queue.length });

    let succeeded = 0;
    const failedNames: string[] = [];

    for (let i = 0; i < queue.length; i += 1) {
      const entry = queue[i];
      const safeName = sanitizeFileName(entry.file.name);
      const storagePath = `${activeRound.id}/${currentProfileId}/${Date.now()}-${i}-${safeName}`;

      const { error: uploadErr } = await supabase.storage
        .from("photocomp")
        .upload(storagePath, entry.file, {
          contentType: entry.file.type || "image/jpeg",
          upsert: false,
        });

      if (uploadErr) {
        failedNames.push(entry.file.name);
        setUploadProgress({ done: i + 1, total: queue.length });
        continue;
      }

      const reg = await registerPhotocompSubmissionAction({
        round_id: activeRound.id,
        storage_path: storagePath,
        file_name: entry.file.name,
        mime_type: entry.file.type || "image/jpeg",
        file_size_bytes: entry.file.size,
        caption: entry.caption.trim() || batchCaption.trim(),
        category: uploadCategory,
      });

      if (reg.ok) {
        succeeded += 1;
      } else {
        failedNames.push(entry.file.name);
      }
      setUploadProgress({ done: i + 1, total: queue.length });
    }

    for (const q of queue) URL.revokeObjectURL(q.previewUrl);
    setQueue([]);
    setBatchCaption("");
    setUploading(false);

    if (failedNames.length === 0) {
      setBanner({
        ok: true,
        message: `Uploaded ${succeeded} photo${succeeded === 1 ? "" : "s"} to ${activeRound.title}!`,
      });
    } else {
      setBanner({
        ok: succeeded > 0,
        message: `Uploaded ${succeeded} photo(s); ${failedNames.length} failed (${failedNames.slice(0, 3).join(", ")}).`,
      });
    }
    router.refresh();
  }

  function handleDelete(sub: PhotocompSubmissionRow) {
    if (!window.confirm(`Delete "${sub.file_name}" from Photocomp?`)) return;
    startTransition(async () => {
      const res = await deletePhotocompSubmissionAction(sub.id);
      setBanner(res);
      if (res.ok) {
        if (lightbox?.id === sub.id) setLightbox(null);
        router.refresh();
      }
    });
  }

  const visibleSubmissions = React.useMemo(() => {
    return submissions.filter((sub) => {
      if (onlyMine && sub.submitted_by !== currentProfileId) return false;
      if (selectedCategory !== "All" && sub.category !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [submissions, onlyMine, selectedCategory, currentProfileId]);

  if (!activeRound) {
    return (
      <div
        className="border p-8 text-center space-y-2"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <p className="font-editorial text-xl">No Photocomp Rounds Open Yet</p>
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          Check back soon when officers open this semester&apos;s Photocomp!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Round Selector */}
      {rounds.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {rounds.map((r) => {
            const active = r.id === activeRound.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => router.push(`/photocomp?round=${r.id}`)}
                className="min-h-[44px] border px-4 font-tech text-xs font-bold uppercase tracking-wider"
                style={{
                  borderColor: active
                    ? "var(--brand-gold)"
                    : "var(--border-rule)",
                  backgroundColor: active ? "#002855" : "var(--bg-canvas)",
                  color: active ? "#FFFFFF" : "var(--text-primary)",
                }}
              >
                {r.title} ({r.status})
              </button>
            );
          })}
        </div>
      )}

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
            className="inline-flex min-h-[44px] items-center px-2 font-tech text-xs font-bold uppercase underline"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Unlimited Multi-Photo Uploader */}
      {activeRound.status === "open" && (
        <section
          aria-label="Upload photos"
          className="border p-6 space-y-5"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
            borderTop: "3px solid #FFC72C",
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div
                className="font-tech text-xs font-bold uppercase tracking-widest"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                Photo Upload · {activeRound.title}
              </div>
              <h2 className="font-editorial text-2xl">Submit Your Photos</h2>
              {activeRound.description && (
                <p
                  className="text-sm max-w-2xl"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {activeRound.description}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="pc-category"
                className="block font-tech text-xs font-bold uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                Category
              </label>
              <div className="relative">
                <select
                  id="pc-category"
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  {PHOTOCOMP_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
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

            <div className="space-y-1">
              <label
                htmlFor="pc-caption"
                className="block font-tech text-xs font-bold uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                Default Caption (Optional)
              </label>
              <input
                id="pc-caption"
                type="text"
                value={batchCaption}
                onChange={(e) => setBatchCaption(e.target.value)}
                placeholder="e.g., Fall Electee Initiation Banquet"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              />
            </div>
          </div>

          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) {
                addFilesToQueue(e.dataTransfer.files);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed p-8 text-center transition-colors"
            style={{
              borderColor: isDragging
                ? "var(--brand-gold)"
                : "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <UploadCloud
              className="h-8 w-8"
              style={{ color: "var(--brand-ieee-blue)" }}
              aria-hidden="true"
            />
            <div className="font-ui text-sm font-bold">
              Drag &amp; drop photos here, or click to browse
            </div>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              JPEG, PNG, WebP, or HEIC · Up to 15 MB per photo · Up to{" "}
              {PHOTOCOMP_MAX_BATCH_FILES} photos per batch
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  addFilesToQueue(e.target.files);
                  e.target.value = "";
                }
              }}
            />
          </div>

          {/* Staged Upload Queue */}
          {queue.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-tech text-xs font-bold uppercase tabular-nums">
                  Ready to Upload ({queue.length} photo
                  {queue.length === 1 ? "" : "s"})
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => {
                      for (const q of queue) URL.revokeObjectURL(q.previewUrl);
                      setQueue([]);
                    }}
                    className="inline-flex min-h-[44px] items-center px-2 font-tech text-xs uppercase underline"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Clear Queue
                  </button>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={handleUploadAll}
                    className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white tabular-nums transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {uploading
                        ? `Uploading ${uploadProgress.done} / ${uploadProgress.total}...`
                        : `Upload ${queue.length} Photo${queue.length === 1 ? "" : "s"}`}
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {queue.map((entry) => (
                  <div
                    key={entry.id}
                    className="border p-2 space-y-2"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <div
                      className="relative aspect-[4/3] overflow-hidden"
                      style={{ backgroundColor: "var(--bg-surface)" }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={entry.previewUrl}
                        alt={entry.file.name}
                        width={400}
                        height={300}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeQueued(entry.id)}
                        aria-label={`Remove ${entry.file.name}`}
                        className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center bg-[#001B3A]/85 text-white hover:bg-[#001B3A]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={entry.caption}
                      onChange={(e) =>
                        setQueue((prev) =>
                          prev.map((q) =>
                            q.id === entry.id
                              ? { ...q, caption: e.target.value }
                              : q
                          )
                        )
                      }
                      placeholder="Photo caption (optional)"
                      className="min-h-[44px] w-full border px-2.5 text-xs"
                      style={{
                        borderColor: "var(--border-rule)",
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-primary)",
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Gallery Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {["All", ...PHOTOCOMP_CATEGORIES].map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className="min-h-[44px] border px-3 font-tech text-xs font-semibold uppercase"
                style={{
                  borderColor: active
                    ? "var(--brand-gold)"
                    : "var(--border-rule)",
                  backgroundColor: active ? "#002855" : "var(--bg-canvas)",
                  color: active ? "#FFFFFF" : "var(--text-primary)",
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <label className="inline-flex min-h-[44px] items-center gap-2 px-1 font-tech text-xs font-bold uppercase cursor-pointer">
          <input
            type="checkbox"
            checked={onlyMine}
            onChange={(e) => setOnlyMine(e.target.checked)}
            className="h-4 w-4 accent-[#002855] dark:accent-[#FFC72C]"
          />
          <span>My Photos Only</span>
        </label>
      </div>

      {/* Member Gallery Grid */}
      {visibleSubmissions.length === 0 ? (
        <div
          className="border p-8 text-center space-y-2"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <p className="font-editorial text-xl">No Photos Submitted Yet</p>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            Be the first to upload photos to {activeRound.title}!
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSubmissions.map((sub) => (
            <article
              key={sub.id}
              className="group border overflow-hidden flex flex-col min-w-0"
              style={{
                borderColor: sub.is_winner
                  ? "var(--brand-gold)"
                  : "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
                borderTop: sub.is_winner ? "3px solid #FFC72C" : undefined,
              }}
            >
              <button
                type="button"
                onClick={() => setLightbox(sub)}
                className="relative aspect-[4/3] w-full overflow-hidden text-left"
                style={{ backgroundColor: "var(--bg-surface)" }}
              >
                {sub.signed_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={sub.signed_url}
                    alt={sub.caption || sub.file_name}
                    width={640}
                    height={480}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                ) : (
                  <div
                    className="flex h-full items-center justify-center text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Preview unavailable
                  </div>
                )}
                {sub.is_winner && (
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 bg-[#FFC72C] px-2.5 py-1 font-tech text-xs font-bold uppercase text-[#002855]">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{sub.winner_label || "Winner"}</span>
                  </span>
                )}
              </button>

              <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-tech text-xs font-bold uppercase truncate"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      {sub.category}
                    </span>
                    <span
                      className="font-tech text-xs truncate"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {sub.submitter_name}
                    </span>
                  </div>
                  {sub.caption && (
                    <p
                      className="text-xs leading-snug"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {sub.caption}
                    </p>
                  )}
                </div>

                {(sub.submitted_by === currentProfileId || canManage) && (
                  <div className="flex items-center justify-end pt-1">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(sub)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 px-2 font-tech text-xs font-semibold uppercase hover:underline disabled:opacity-50"
                      style={{ color: "var(--brand-scarlet)" }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Accessible Lightbox Modal */}
      {lightbox && (
        <div
          ref={lightboxRef}
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.caption || lightbox.file_name}
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92dvh] w-full max-w-4xl overflow-hidden border bg-[#071629] text-white"
            style={{ borderColor: "rgba(255,255,255,0.2)" }}
          >
            <div className="flex items-center justify-between border-b border-white/15 px-4 py-3">
              <div className="min-w-0">
                <div className="truncate font-ui text-sm font-bold">
                  {lightbox.caption || lightbox.file_name}
                </div>
                <div className="font-tech text-xs text-slate-300">
                  {lightbox.submitter_name} · {lightbox.category}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {lightbox.signed_url && (
                  <a
                    href={lightbox.signed_url}
                    download={lightbox.file_name}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 border border-white/30 px-3 font-tech text-xs font-bold uppercase text-white hover:bg-white/10"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  aria-label="Close photo preview"
                  className="inline-flex h-11 w-11 items-center justify-center border border-white/30 text-white hover:bg-white/10"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            {lightbox.signed_url && (
              <div className="flex max-h-[75dvh] items-center justify-center bg-[#030C1A] p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={lightbox.signed_url}
                  alt={lightbox.caption || lightbox.file_name}
                  width={1200}
                  height={900}
                  loading="lazy"
                  className="max-h-[72dvh] w-auto object-contain"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
