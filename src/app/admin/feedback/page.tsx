import Link from "next/link";
import { redirect } from "next/navigation";
import { Mail } from "lucide-react";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { updateFeedbackStatusAction } from "@/app/admin/feedback/actions";
import { HairlineSection } from "@/components/ui/hairline-section";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Feedback & Issues · Officer Console",
};

interface FeedbackRow {
  id: string;
  category: string;
  message: string;
  page_url: string | null;
  submitter_name: string | null;
  submitter_email: string | null;
  status: string;
  emailed_at: string | null;
  created_at: string;
}

const STATUS_OPTIONS = ["open", "reviewed", "resolved", "dismissed"] as const;

const DETROIT_DATE_TIME_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Detroit",
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

function formatDetroitTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return DETROIT_DATE_TIME_FORMAT.format(date);
}

function buildFilterHref(
  status: string | null,
  category: string | null
): string {
  const params = new URLSearchParams();
  if (status && status !== "all") params.set("status", status);
  if (category && category !== "all") params.set("category", category);
  const qs = params.toString();
  return qs ? `/admin/feedback?${qs}` : "/admin/feedback";
}

export default async function AdminFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; category?: string; error?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/admin/feedback");
  }
  if (!profile.is_admin && !profile.is_officer) {
    redirect("/admin");
  }

  const params = await searchParams;
  const activeStatus = (params.status ?? "all").trim().toLowerCase();
  const activeCategory = (params.category ?? "all").trim().toLowerCase();
  const actionError = params.error ? params.error.trim() : null;

  const supabase = await createServerSupabaseClient();
  const { data, error: loadError } = supabase
    ? await supabase
        .from("site_feedback")
        .select(
          "id, category, message, page_url, submitter_name, submitter_email, status, emailed_at, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(100)
    : { data: [], error: null };

  if (loadError) {
    console.error("[admin/feedback] load error:", loadError);
  }

  const allItems = (data ?? []) as FeedbackRow[];
  const categories = Array.from(
    new Set(allItems.map((i) => i.category.trim().toLowerCase()).filter(Boolean))
  ).sort();

  const filteredItems = allItems.filter((item) => {
    if (
      activeStatus !== "all" &&
      item.status.trim().toLowerCase() !== activeStatus
    ) {
      return false;
    }
    if (
      activeCategory !== "all" &&
      item.category.trim().toLowerCase() !== activeCategory
    ) {
      return false;
    }
    return true;
  });

  const openCount = allItems.filter((i) => i.status === "open").length;

  async function handleStatusUpdate(formData: FormData) {
    "use server";
    const result = await updateFeedbackStatusAction(formData);
    if (!result.ok) {
      const next = new URLSearchParams();
      if (activeStatus !== "all") next.set("status", activeStatus);
      if (activeCategory !== "all") next.set("category", activeCategory);
      next.set("error", result.error ?? "Failed to update feedback status.");
      redirect(`/admin/feedback?${next.toString()}`);
    }
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-end justify-between gap-4 px-4 py-10 sm:px-6 lg:px-10">
          <div className="space-y-2">
            <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
              Officer Console · Website &amp; Comms
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
              Feedback &amp; Issue Triage
            </h1>
            <p className="max-w-2xl text-sm text-slate-200">
              Review submissions from <code className="font-tech">/feedback</code>.
              Un-emailed items are included in the weekly Monday admin digest.
            </p>
          </div>
          <div className="font-tech text-xs font-bold uppercase tracking-wider text-[#FFC72C] tabular-nums">
            {openCount} Open · {allItems.length} Total
          </div>
        </div>
      </section>

      <HairlineSection
        eyebrow="Submission Queue"
        eyebrowTone="gold"
        title={`Showing ${filteredItems.length} of ${allItems.length} Submission${allItems.length === 1 ? "" : "s"}`}
      >
        <div className="space-y-6">
          {(loadError || actionError) && (
            <div
              role="alert"
              className="border-l-4 px-4 py-3 text-sm"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--brand-scarlet)",
                color: "var(--text-primary)",
              }}
            >
              {actionError ?? `Unable to load feedback: ${loadError?.message}`}
            </div>
          )}

          {/* Status & Category Filter Controls */}
          <div
            className="flex flex-col gap-4 border-b pb-5 lg:flex-row lg:items-center lg:justify-between"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter feedback by status">
              <span
                className="mr-1 font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Status:
              </span>
              {(["all", ...STATUS_OPTIONS] as const).map((st) => {
                const isActive = activeStatus === st;
                return (
                  <Link
                    key={st}
                    href={buildFilterHref(st, activeCategory)}
                    aria-current={isActive ? "true" : undefined}
                    className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-surface)]"
                    style={{
                      borderColor: isActive
                        ? "var(--brand-gold)"
                        : "var(--border-rule)",
                      backgroundColor: isActive
                        ? "#002855"
                        : "var(--bg-canvas)",
                      color: isActive ? "#FFFFFF" : "var(--text-primary)",
                    }}
                  >
                    {st}
                  </Link>
                );
              })}
            </div>

            {categories.length > 0 && (
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter feedback by category">
                <span
                  className="mr-1 font-tech text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  Category:
                </span>
                {["all", ...categories].map((cat) => {
                  const isActive = activeCategory === cat;
                  return (
                    <Link
                      key={cat}
                      href={buildFilterHref(activeStatus, cat)}
                      aria-current={isActive ? "true" : undefined}
                      className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-surface)]"
                      style={{
                        borderColor: isActive
                          ? "var(--brand-ieee-blue)"
                          : "var(--border-rule)",
                        backgroundColor: isActive
                          ? "var(--bg-surface)"
                          : "var(--bg-canvas)",
                        color: isActive
                          ? "var(--brand-ieee-blue)"
                          : "var(--text-secondary)",
                      }}
                    >
                      {cat}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {filteredItems.length === 0 ? (
            <div
              className="border p-8 text-center text-sm"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-secondary)",
              }}
            >
              {allItems.length === 0
                ? "No feedback or bug reports submitted yet."
                : "No submissions match the selected filters."}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredItems.map((item) => {
                const replySubject = encodeURIComponent(
                  `Re: IEEE-HKN Website Feedback (${item.category})`
                );
                return (
                  <article
                    key={item.id}
                    className="border p-5 space-y-3"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 font-tech text-xs uppercase tracking-wider">
                        <span
                          className="border px-2 py-0.5 font-bold"
                          style={{
                            borderColor: "var(--brand-ieee-blue)",
                            color: "var(--brand-ieee-blue)",
                          }}
                        >
                          {item.category}
                        </span>
                        <span
                          className="border px-2 py-0.5 font-semibold"
                          style={{
                            borderColor: "var(--border-rule)",
                            color:
                              item.status === "open"
                                ? "var(--brand-gold-ink)"
                                : "var(--text-secondary)",
                          }}
                        >
                          {item.status}
                        </span>
                        <span className="tabular-nums" style={{ color: "var(--text-muted)" }}>
                          {formatDetroitTimestamp(item.created_at)}
                        </span>
                        {item.emailed_at && (
                          <span style={{ color: "var(--text-muted)" }}>
                            · Emailed
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {STATUS_OPTIONS.map((st) => (
                          <form key={st} action={handleStatusUpdate}>
                            <input type="hidden" name="id" value={item.id} />
                            <input type="hidden" name="status" value={st} />
                            <button
                              type="submit"
                              disabled={item.status === st}
                              className="min-h-[44px] border px-3 font-tech text-xs font-bold uppercase tracking-wider disabled:opacity-40 hover:bg-[var(--bg-canvas)]"
                              style={{
                                borderColor: "var(--border-rule)",
                                color: "var(--text-primary)",
                              }}
                            >
                              {st}
                            </button>
                          </form>
                        ))}
                      </div>
                    </div>

                    <p className="whitespace-pre-wrap text-sm leading-relaxed">
                      {item.message}
                    </p>

                    <div
                      className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      <div className="flex flex-wrap gap-4">
                        {(item.submitter_name || item.submitter_email) && (
                          <span>
                            From:{" "}
                            <strong>{item.submitter_name || "Anonymous"}</strong>
                            {item.submitter_email
                              ? ` (${item.submitter_email})`
                              : ""}
                          </span>
                        )}
                        {item.page_url && (
                          <span>
                            Page: <code className="font-tech">{item.page_url}</code>
                          </span>
                        )}
                      </div>

                      {item.submitter_email && (
                        <a
                          href={`mailto:${item.submitter_email}?subject=${replySubject}`}
                          className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-canvas)]"
                          style={{
                            borderColor: "var(--brand-ieee-blue)",
                            color: "var(--brand-ieee-blue)",
                          }}
                        >
                          <Mail className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>Reply</span>
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </HairlineSection>
    </div>
  );
}
