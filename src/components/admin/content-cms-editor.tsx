"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { saveSiteContentAction } from "@/app/admin/actions";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { StatusLabel } from "@/components/ui/status-label";
import type { SiteContentEntry } from "@/lib/cms/types";

interface ContentCmsEditorProps {
  entries: SiteContentEntry[];
  canEdit: boolean;
}

export function ContentCmsEditor({ entries, canEdit }: ContentCmsEditorProps) {
  const router = useRouter();
  const [selectedSlug, setSelectedSlug] = React.useState(
    entries[0]?.slug ?? "home_hero"
  );
  const current =
    entries.find((e) => e.slug === selectedSlug) ?? entries[0] ?? null;

  const [title, setTitle] = React.useState(current?.title ?? "");
  const [eyebrow, setEyebrow] = React.useState(current?.eyebrow ?? "");
  const [bodyMd, setBodyMd] = React.useState(current?.body_md ?? "");
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [mobileMode, setMobileMode] = React.useState<"write" | "preview">("write");

  function selectEntry(entry: SiteContentEntry) {
    setSelectedSlug(entry.slug);
    setTitle(entry.title);
    setEyebrow(entry.eyebrow);
    setBodyMd(entry.body_md);
    setFeedback(null);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!current || !canEdit) return;
    setSaving(true);
    setFeedback(null);
    const res = await saveSiteContentAction({
      slug: current.slug,
      section_group: current.section_group,
      title,
      eyebrow,
      body_md: bodyMd,
    });
    setFeedback(res);
    setSaving(false);
    if (res.ok) {
      router.refresh();
    }
  }

  if (!current) {
    return (
      <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
        No CMS sections available.
      </p>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Section Selector */}
      <aside className="lg:col-span-4 space-y-2">
        <div className="font-tech text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
          Editable Sections ({entries.length})
        </div>
        <div
          className="divide-y border"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {entries.map((entry) => {
            const active = entry.slug === selectedSlug;
            return (
              <button
                key={entry.slug}
                type="button"
                onClick={() => selectEntry(entry)}
                className="flex min-h-[48px] w-full flex-col items-start justify-center px-4 py-3 text-left transition-colors"
                style={{
                  backgroundColor: active ? "var(--bg-surface)" : "var(--bg-canvas)",
                  borderLeft: active
                    ? "4px solid var(--brand-ieee-blue)"
                    : "4px solid transparent",
                  borderColor: "var(--border-rule)",
                }}
              >
                <span className="font-ui text-sm font-semibold">
                  {entry.title}
                </span>
                <span
                  className="font-tech text-xs uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  {entry.section_group} · {entry.slug}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Editor + Live Split Preview */}
      <form onSubmit={handleSave} className="lg:col-span-8 space-y-5">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div>
            <div className="font-tech text-xs uppercase tracking-widest" style={{ color: "var(--brand-ieee-blue)" }}>
              Slug: {current.slug}
            </div>
            <h2 className="font-editorial text-2xl">{title || current.title}</h2>
          </div>

          <button
            type="submit"
            disabled={!canEdit || saving}
            className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
            style={{ borderBottom: "3px solid #FFC72C" }}
          >
            <Save className="h-4 w-4" aria-hidden={true} />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>

        {feedback && (
          <div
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

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="block font-tech text-xs font-bold uppercase tracking-wider">
              Eyebrow Label
            </span>
            <input
              type="text"
              value={eyebrow}
              onChange={(e) => setEyebrow(e.target.value)}
              disabled={!canEdit}
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
              }}
            />
          </label>

          <label className="space-y-1.5">
            <span className="block font-tech text-xs font-bold uppercase tracking-wider">
              Section Heading
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={!canEdit}
              required
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
              }}
            />
          </label>
        </div>

        {/* Mobile Write / Preview toggle */}
        <div className="flex gap-2 md:hidden">
          <button
            type="button"
            onClick={() => setMobileMode("write")}
            className="min-h-[44px] flex-1 border font-ui text-xs font-bold uppercase tracking-wider"
            style={{
              borderColor:
                mobileMode === "write"
                  ? "var(--brand-ieee-blue)"
                  : "var(--border-rule)",
              backgroundColor:
                mobileMode === "write" ? "var(--bg-surface)" : "transparent",
            }}
          >
            Write Markdown
          </button>
          <button
            type="button"
            onClick={() => setMobileMode("preview")}
            className="min-h-[44px] flex-1 border font-ui text-xs font-bold uppercase tracking-wider"
            style={{
              borderColor:
                mobileMode === "preview"
                  ? "var(--brand-ieee-blue)"
                  : "var(--border-rule)",
              backgroundColor:
                mobileMode === "preview" ? "var(--bg-surface)" : "transparent",
            }}
          >
            Live Preview
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className={mobileMode === "preview" ? "hidden md:block" : "block"}>
            <label className="space-y-1.5 block">
              <span className="block font-tech text-xs font-bold uppercase tracking-wider">
                Markdown Body
              </span>
              <textarea
                value={bodyMd}
                onChange={(e) => setBodyMd(e.target.value)}
                disabled={!canEdit}
                rows={14}
                className="w-full border p-3 font-tech text-xs leading-relaxed"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              />
            </label>
          </div>

          <div className={mobileMode === "write" ? "hidden md:block" : "block"}>
            <div className="mb-1.5 font-tech text-xs font-bold uppercase tracking-wider">
              Live Preview
            </div>
            <div
              className="min-h-[300px] border p-4"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <MarkdownContent source={bodyMd} />
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
