import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { updateFeedbackStatusAction } from "@/app/admin/feedback/actions";

export const dynamic = "force-dynamic";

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

export default async function AdminFeedbackPage() {
  const profile = await getCurrentProfile();
  if (!profile || (!profile.is_admin && !profile.is_officer)) {
    redirect("/admin");
  }

  const supabase = await createServerSupabaseClient();
  const { data } = supabase
    ? await supabase
        .from("site_feedback")
        .select(
          "id, category, message, page_url, submitter_name, submitter_email, status, emailed_at, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(100)
    : { data: [] };

  const items = (data ?? []) as FeedbackRow[];
  const openCount = items.filter((i) => i.status === "open").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-4" style={{ borderColor: "var(--border-rule)" }}>
        <div>
          <div className="font-tech text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--brand-ieee-blue)" }}>
            Website &amp; Comms
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-normal">
            Feedback &amp; Issue Triage
          </h1>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            Submissions from <code>/feedback</code>. Un-emailed items are also sent in the weekly Monday admin digest.
          </p>
        </div>
        <div className="font-tech text-xs uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
          {openCount} Open · {items.length} Total
        </div>
      </div>

      {items.length === 0 ? (
        <div
          className="border p-8 text-center text-sm"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
            color: "var(--text-secondary)",
          }}
        >
          No feedback or bug reports submitted yet.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <article
              key={item.id}
              className="border p-4 sm:p-5 space-y-3"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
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
                      color: item.status === "open" ? "var(--brand-gold-ink)" : "var(--text-secondary)",
                    }}
                  >
                    {item.status}
                  </span>
                  <span style={{ color: "var(--text-muted)" }}>
                    {new Date(item.created_at).toLocaleString()}
                  </span>
                  {item.emailed_at && (
                    <span style={{ color: "var(--text-muted)" }}>· Emailed</span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {STATUS_OPTIONS.map((st) => (
                    <form key={st} action={updateFeedbackStatusAction}>
                      <input type="hidden" name="id" value={item.id} />
                      <input type="hidden" name="status" value={st} />
                      <button
                        type="submit"
                        disabled={item.status === st}
                        className="min-h-[36px] border px-2.5 font-tech text-[11px] font-bold uppercase tracking-wider disabled:opacity-40 hover:bg-[var(--bg-canvas)]"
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

              <div className="flex flex-wrap gap-4 text-xs" style={{ color: "var(--text-secondary)" }}>
                {(item.submitter_name || item.submitter_email) && (
                  <span>
                    From: <strong>{item.submitter_name || "Anonymous"}</strong>
                    {item.submitter_email ? ` (${item.submitter_email})` : ""}
                  </span>
                )}
                {item.page_url && (
                  <span>
                    Page: <code>{item.page_url}</code>
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
