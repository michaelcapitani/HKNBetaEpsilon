"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Coffee,
  Download,
  ExternalLink,
  Plus,
  Receipt,
} from "lucide-react";
import {
  confirmEventFinancialsAction,
  createManualTransactionAction,
  reviewReimbursementAction,
  updateTransactionStatusAction,
  upsertCategoryBudgetAction,
} from "@/app/admin/finance/actions";
import { StatusLabel } from "@/components/ui/status-label";
import { ResponsiveDataTable } from "@/components/ui/responsive-data-table";
import { ConsoleBanner } from "@/components/ui/console-banner";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { runViewTransition } from "@/lib/ui/view-transition";

// Code-split Budgets & Events tabs so initial Reimbursements/Ledger load stays lean (T3.2)
const FinanceBudgetsTab = dynamic(
  () =>
    import("@/components/admin/finance-budgets-events-tabs").then(
      (mod) => mod.FinanceBudgetsTab
    ),
  { ssr: false }
);

const FinanceEventsTab = dynamic(
  () =>
    import("@/components/admin/finance-budgets-events-tabs").then(
      (mod) => mod.FinanceEventsTab
    ),
  { ssr: false }
);
import {
  buildFinanceLedgerCsv,
  computeCategoryBudgetRollup,
  computeFinanceSummary,
  type FinanceTransactionLike,
} from "@/lib/finance/calculations";
import {
  FINANCE_CATEGORIES,
  FINANCE_TX_SOURCE_LABELS,
  FINANCE_TX_STATUS_LABELS,
  formatCents,
  PAYMENT_METHOD_LABELS,
  REIMBURSEMENT_STATUS_LABELS,
  type EventFinanceRow,
  type FinanceDashboardData,
  type FinanceTxStatus,
  type FinanceTxType,
  type ReimbursementStatus,
} from "@/lib/finance/types";

type FinanceTab = "reimbursements" | "ledger" | "budgets" | "events";

const STATUS_SORT_ORDER: Record<ReimbursementStatus, number> = {
  submitted: 0,
  approved: 1,
  paid: 2,
  rejected: 3,
  withdrawn: 4,
};

function reimbursementTone(
  status: ReimbursementStatus
): "approved" | "pending" | "alert" | "neutral" {
  if (status === "paid") return "approved";
  if (status === "approved" || status === "submitted") return "pending";
  if (status === "rejected") return "alert";
  return "neutral";
}

function txTone(
  status: FinanceTxStatus
): "approved" | "pending" | "alert" | "neutral" {
  if (status === "confirmed") return "approved";
  if (status === "projected") return "pending";
  return "neutral";
}

export function FinanceDashboardClient({
  data,
}: {
  data: FinanceDashboardData;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<FinanceTab>("reimbursements");
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();
  const [nowMs] = React.useState(() => Date.now());

  // Reimbursement tab state
  const [reimbFilter, setReimbFilter] = React.useState<
    "all" | "pending" | ReimbursementStatus
  >("all");
  const [notesById, setNotesById] = React.useState<Record<string, string>>({});
  const [reviewingReimbId, setReviewingReimbId] = React.useState<string | null>(
    null
  );

  // Ledger tab state
  const [ledgerTypeFilter, setLedgerTypeFilter] = React.useState<
    "all" | FinanceTxType
  >("all");
  const [ledgerStatusFilter, setLedgerStatusFilter] = React.useState<
    "all" | FinanceTxStatus
  >("all");
  const [ledgerCategoryFilter, setLedgerCategoryFilter] =
    React.useState<string>("all");
  const [showManualForm, setShowManualForm] = React.useState(false);
  const [manualType, setManualType] = React.useState<FinanceTxType>("expense");
  const [manualStatus, setManualStatus] = React.useState<
    "projected" | "confirmed"
  >("confirmed");
  const [manualCategory, setManualCategory] = React.useState<string>(
    FINANCE_CATEGORIES[0]
  );
  const [manualDescription, setManualDescription] = React.useState("");
  const [manualAmount, setManualAmount] = React.useState("");
  const [manualDate, setManualDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  // Budget tab state
  const [budgetCategory, setBudgetCategory] = React.useState<string>(
    FINANCE_CATEGORIES[0]
  );
  const [budgetAmount, setBudgetAmount] = React.useState("");
  const [budgetNotes, setBudgetNotes] = React.useState("");

  // Event financials inline confirmation state
  const [eventDrafts, setEventDrafts] = React.useState<
    Record<string, { revenue: string; cost: string }>
  >({});

  const summary = React.useMemo(
    () =>
      computeFinanceSummary(
        data.transactions,
        data.events,
        data.reimbursements,
        data.dbCafeRollup.netRevenueCents
      ),
    [
      data.transactions,
      data.events,
      data.reimbursements,
      data.dbCafeRollup.netRevenueCents,
    ]
  );

  const budgetRollup = React.useMemo(
    () => computeCategoryBudgetRollup(data.budgets, data.transactions),
    [data.budgets, data.transactions]
  );

  const sortedReimbursements = React.useMemo(() => {
    return [...data.reimbursements]
      .filter((r) => {
        if (reimbFilter === "all") return true;
        if (reimbFilter === "pending") {
          return r.status === "submitted" || r.status === "approved";
        }
        return r.status === reimbFilter;
      })
      .sort((a, b) => {
        const rankDiff =
          STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status];
        if (rankDiff !== 0) return rankDiff;
        return b.created_at.localeCompare(a.created_at);
      });
  }, [data.reimbursements, reimbFilter]);

  const ledgerCategories = React.useMemo(() => {
    const set = new Set<string>(FINANCE_CATEGORIES);
    for (const tx of data.transactions) {
      if (tx.category) set.add(tx.category);
    }
    return Array.from(set);
  }, [data.transactions]);

  const filteredTransactions = React.useMemo(() => {
    return data.transactions.filter((tx) => {
      if (ledgerTypeFilter !== "all" && tx.tx_type !== ledgerTypeFilter) {
        return false;
      }
      if (ledgerStatusFilter !== "all" && tx.status !== ledgerStatusFilter) {
        return false;
      }
      if (
        ledgerCategoryFilter !== "all" &&
        tx.category !== ledgerCategoryFilter
      ) {
        return false;
      }
      return true;
    });
  }, [
    data.transactions,
    ledgerTypeFilter,
    ledgerStatusFilter,
    ledgerCategoryFilter,
  ]);

  const unconfirmedPastEventsCount = React.useMemo(() => {
    return data.events.filter((evt) => {
      if (evt.finance_confirmed_at) return false;
      const refTime = evt.latest_end_time ?? evt.earliest_start_time;
      return refTime ? new Date(refTime).getTime() < nowMs : false;
    }).length;
  }, [data.events, nowMs]);

  function getEventDraft(evt: EventFinanceRow) {
    return (
      eventDrafts[evt.id] ?? {
        revenue: (
          (evt.actual_revenue_cents ?? evt.expected_revenue_cents ?? 0) / 100
        ).toFixed(2),
        cost: (
          (evt.actual_cost_cents ?? evt.expected_cost_cents ?? 0) / 100
        ).toFixed(2),
      }
    );
  }

  function handleReviewReimbursement(
    id: string,
    nextStatus: "approved" | "paid" | "rejected"
  ) {
    setBanner(null);
    startTransition(async () => {
      const res = await reviewReimbursementAction({
        id,
        nextStatus,
        reviewerNotes: notesById[id],
      });
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleAddManualTx(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBanner(null);
    startTransition(async () => {
      const res = await createManualTransactionAction({
        semesterId: data.activeSemester?.id ?? null,
        txType: manualType,
        status: manualStatus,
        category: manualCategory,
        description: manualDescription,
        amount: manualAmount,
        occurredOn: manualDate,
      });
      setBanner(res);
      if (res.ok) {
        setManualDescription("");
        setManualAmount("");
        setShowManualForm(false);
        router.refresh();
      }
    });
  }

  function handleTxStatus(id: string, status: FinanceTxStatus) {
    setBanner(null);
    startTransition(async () => {
      const res = await updateTransactionStatusAction({ id, status });
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleSaveBudget(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!data.activeSemester) {
      setBanner({ ok: false, message: "No active semester selected." });
      return;
    }
    setBanner(null);
    startTransition(async () => {
      const res = await upsertCategoryBudgetAction({
        semesterId: data.activeSemester!.id,
        category: budgetCategory,
        allocated: budgetAmount,
        notes: budgetNotes,
      });
      setBanner(res);
      if (res.ok) {
        setBudgetAmount("");
        setBudgetNotes("");
        router.refresh();
      }
    });
  }

  function handleConfirmEvent(evt: EventFinanceRow) {
    const draft = getEventDraft(evt);
    setBanner(null);
    startTransition(async () => {
      const res = await confirmEventFinancialsAction({
        eventId: evt.id,
        actualRevenue: draft.revenue,
        actualCost: draft.cost,
      });
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleExportCsv() {
    const exportRows: FinanceTransactionLike[] = [...filteredTransactions];
    if (
      data.dbCafeRollup.netRevenueCents > 0 &&
      (ledgerTypeFilter === "all" || ledgerTypeFilter === "revenue") &&
      (ledgerStatusFilter === "all" || ledgerStatusFilter === "confirmed") &&
      (ledgerCategoryFilter === "all" ||
        ledgerCategoryFilter === "dB Cafe & Inventory")
    ) {
      exportRows.unshift({
        tx_type: "revenue",
        status: "confirmed",
        category: "dB Cafe & Inventory",
        description: `dB Cafe POS Auto-Synced Sales (${data.dbCafeRollup.saleCount} sales: Cash ${formatCents(data.dbCafeRollup.cashRevenueCents)}, Venmo ${formatCents(data.dbCafeRollup.venmoRevenueCents)})`,
        amount_cents: data.dbCafeRollup.netRevenueCents,
        occurred_on:
          data.activeSemester?.ends_on ??
          new Date().toISOString().slice(0, 10),
        source: "db_cafe",
      });
    }

    const csv = buildFinanceLedgerCsv(exportRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const slug = data.activeSemester?.slug ?? "all-semesters";
    const link = document.createElement("a");
    link.href = url;
    link.download = `hkn-finance-ledger-${slug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Semester Switcher & Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="finance-semester-select"
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Semester:
          </label>
          <select
              id="finance-semester-select"
              value={data.activeSemester?.id ?? ""}
              onChange={(e) => {
                const nextId = e.target.value;
                router.push(
                  nextId
                    ? `/admin/finance?semester=${encodeURIComponent(nextId)}`
                    : "/admin/finance"
                );
              }}
              className="min-h-[44px] select-clean border pl-3 pr-10 font-ui text-sm font-semibold"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            >
              {data.semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.is_active ? " (Active)" : ""}
                </option>
              ))}
            </select>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex min-h-[44px] items-center gap-2 border px-4 font-tech text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-surface)]"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <Download className="h-4 w-4" aria-hidden={true} />
          <span>Export SOAS / Nationals CSV</span>
        </button>
      </div>

      {banner && (
        <ConsoleBanner
          tone={banner.ok ? "success" : "error"}
          message={banner.message}
          onDismiss={() => setBanner(null)}
        />
      )}

      {/* KPI Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div
          className="border p-4 space-y-1"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Confirmed Revenue
          </div>
          <div className="font-tech text-xl font-bold tabular-nums">
            {formatCents(summary.confirmedRevenueCents)}
          </div>
          <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Incl. dB Cafe POS
          </div>
        </div>

        <div
          className="border p-4 space-y-1"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Confirmed Costs
          </div>
          <div className="font-tech text-xl font-bold tabular-nums">
            {formatCents(summary.confirmedExpenseCents)}
          </div>
          <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Paid &amp; confirmed actuals
          </div>
        </div>

        <div
          className="border p-4 space-y-1"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Net Profit / Loss
          </div>
          <div
            className="font-tech text-xl font-bold tabular-nums"
            style={{
              color:
                summary.netProfitCents >= 0
                  ? "var(--status-approved)"
                  : "var(--brand-scarlet)",
            }}
          >
            {formatCents(summary.netProfitCents)}
          </div>
          <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Confirmed Rev − Costs
          </div>
        </div>

        <div
          className="border p-4 space-y-1"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Projected Net
          </div>
          <div className="font-tech text-xl font-bold tabular-nums">
            {formatCents(summary.projectedNetCents)}
          </div>
          <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Incl. upcoming events
          </div>
        </div>

        <div
          className="border p-4 space-y-1"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Pending Reimbursements
          </div>
          <div className="font-tech text-xl font-bold tabular-nums">
            {formatCents(summary.pendingReimbursementsCents)}
          </div>
          <div className="text-xs tabular-nums" style={{ color: "var(--text-secondary)" }}>
            {summary.pendingReimbursementsCount}{" "}
            {summary.pendingReimbursementsCount === 1 ? "request" : "requests"}{" "}
            awaiting payment
          </div>
        </div>

        <div
          className="border p-4 space-y-1"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div
            className="flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            <Coffee className="h-3.5 w-3.5" aria-hidden={true} />
            <span>dB Cafe POS</span>
          </div>
          <div className="font-tech text-xl font-bold tabular-nums">
            {formatCents(data.dbCafeRollup.netRevenueCents)}
          </div>
          <div className="text-xs tabular-nums" style={{ color: "var(--text-secondary)" }}>
            {data.dbCafeRollup.saleCount} sales · Auto-synced
          </div>
        </div>
      </div>

      {/* 4 Tabs */}
      <div
        role="tablist"
        aria-label="Treasury sections"
        className="flex flex-wrap gap-2 border-b pb-3"
        style={{ borderColor: "var(--border-rule)" }}
      >
        {(
          [
            {
              key: "reimbursements" as const,
              label: "Reimbursement Queue",
              badge: summary.pendingReimbursementsCount,
            },
            {
              key: "ledger" as const,
              label: "Semester Ledger",
              badge: data.transactions.length,
            },
            {
              key: "budgets" as const,
              label: "Category Budgets",
              badge: budgetRollup.length,
            },
            {
              key: "events" as const,
              label: "Event Financials",
              badge: unconfirmedPastEventsCount,
            },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => runViewTransition(() => setActiveTab(tab.key))}
              className="inline-flex min-h-[44px] items-center gap-2 border px-4 font-ui text-xs font-bold uppercase tracking-wider transition-colors"
              style={{
                borderColor: active
                  ? "var(--brand-gold)"
                  : "var(--border-rule)",
                backgroundColor: active ? "#002855" : "var(--bg-surface)",
                color: active ? "#FFFFFF" : "var(--text-primary)",
              }}
            >
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span
                  className="px-1.5 py-0.5 font-tech text-xs font-bold tabular-nums"
                  style={{
                    backgroundColor: active ? "#FFC72C" : "var(--bg-canvas)",
                    color: active ? "#002855" : "var(--text-primary)",
                  }}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: REIMBURSEMENT QUEUE */}
      {activeTab === "reimbursements" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "all", label: "All" },
                { key: "pending", label: "Action Needed" },
                { key: "submitted", label: "Submitted" },
                { key: "approved", label: "Approved" },
                { key: "paid", label: "Paid" },
                { key: "rejected", label: "Rejected" },
                { key: "withdrawn", label: "Withdrawn" },
              ] as const
            ).map((opt) => {
              const selected = reimbFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setReimbFilter(opt.key)}
                  className="min-h-[44px] border px-3 font-tech text-xs font-semibold uppercase"
                  style={{
                    borderColor: selected
                      ? "var(--brand-ieee-blue)"
                      : "var(--border-rule)",
                    backgroundColor: selected
                      ? "var(--brand-ieee-blue)"
                      : "var(--bg-canvas)",
                    color: selected ? "#FFFFFF" : "var(--text-primary)",
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {sortedReimbursements.length === 0 ? (
            <div
              className="border p-8 text-center text-sm"
              style={{
                borderColor: "var(--border-rule)",
                color: "var(--text-muted)",
              }}
            >
              No reimbursement requests match this filter.
            </div>
          ) : (
            <div className="space-y-3">
              {sortedReimbursements.map((req) => (
                <article
                  key={req.id}
                  className="border p-4 sm:p-5 space-y-3"
                  style={{
                    borderColor: "var(--border-rule)",
                    backgroundColor: "var(--bg-surface)",
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusLabel
                          tone={reimbursementTone(req.status)}
                          label={REIMBURSEMENT_STATUS_LABELS[req.status]}
                        />
                        <span
                          className="font-tech text-xs uppercase"
                          style={{ color: "var(--brand-ieee-blue)" }}
                        >
                          {req.category}
                        </span>
                        <span
                          className="font-tech text-xs tabular-nums"
                          style={{ color: "var(--text-muted)" }}
                        >
                          · {req.purchase_date}
                        </span>
                      </div>
                      <h3 className="font-editorial text-lg leading-snug">
                        {req.title}
                      </h3>
                      <div
                        className="text-xs"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Requested by{" "}
                        <strong>
                          {req.requester_name || req.requester_email || "Member"}
                        </strong>
                        {req.requester_email ? ` (${req.requester_email})` : ""}
                        {req.vendor ? ` · Vendor: ${req.vendor}` : ""}
                        {req.event_title ? ` · Event: ${req.event_title}` : ""}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-tech text-xl font-bold tabular-nums">
                        {formatCents(req.amount_cents)}
                      </div>
                      <div
                        className="font-tech text-xs"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {PAYMENT_METHOD_LABELS[req.payment_method]}
                        {req.payment_handle ? `: ${req.payment_handle}` : ""}
                      </div>
                    </div>
                  </div>

                  {req.notes && (
                    <p
                      className="border-l-2 pl-3 text-xs leading-relaxed"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      {req.notes}
                    </p>
                  )}

                  {req.reviewer_notes && (
                    <p
                      className="text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <strong>Treasurer Note:</strong> {req.reviewer_notes}
                    </p>
                  )}

                  <div
                    className="flex flex-wrap items-center justify-between gap-3 border-t pt-3"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setReviewingReimbId(req.id)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-canvas)]"
                        style={{
                          borderColor: "var(--brand-ieee-blue)",
                          color: "var(--brand-ieee-blue)",
                        }}
                      >
                        <Receipt className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>Inspect Details →</span>
                      </button>
                      {req.receipt_signed_url ? (
                        <a
                          href={req.receipt_signed_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-semibold uppercase hover:bg-[var(--bg-canvas)]"
                          style={{
                            borderColor: "var(--border-rule)",
                            color: "var(--brand-ieee-blue)",
                          }}
                        >
                          <span>Open Receipt</span>
                          <ExternalLink className="h-3 w-3" aria-hidden={true} />
                        </a>
                      ) : (
                        <span
                          className="font-tech text-xs"
                          style={{ color: "var(--text-muted)" }}
                        >
                          No receipt uploaded
                        </span>
                      )}
                    </div>

                    {req.status !== "paid" &&
                      req.status !== "rejected" &&
                      req.status !== "withdrawn" && (
                      <div className="flex flex-wrap items-center gap-2">
                        {req.payment_method === "venmo" &&
                          req.payment_handle?.trim() && (
                            <a
                              href={`https://venmo.com/${encodeURIComponent(
                                req.payment_handle.trim().replace(/^@/, "")
                              )}?txn=pay&amount=${(req.amount_cents / 100).toFixed(
                                2
                              )}&note=${encodeURIComponent(
                                "IEEE-HKN Reimbursement: " + req.title
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 font-ui text-xs font-bold uppercase hover:bg-[var(--bg-canvas)]"
                              style={{
                                borderColor: "var(--brand-ieee-blue)",
                                color: "var(--brand-ieee-blue)",
                              }}
                            >
                              <span>Pay on Venmo</span>
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
                            </a>
                          )}
                        <input
                          type="text"
                          aria-label={`Reviewer note for ${req.title}`}
                          placeholder="Optional note (e.g. Venmo ref)..."
                          value={notesById[req.id] ?? ""}
                          onChange={(e) =>
                            setNotesById((prev) => ({
                              ...prev,
                              [req.id]: e.target.value,
                            }))
                          }
                          className="min-h-[44px] w-full sm:w-56 border px-3 text-xs"
                          style={{
                            borderColor: "var(--border-rule)",
                            backgroundColor: "var(--bg-canvas)",
                          }}
                        />
                        {req.status === "submitted" && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              handleReviewReimbursement(req.id, "approved")
                            }
                            className="inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 font-ui text-xs font-bold uppercase disabled:opacity-50"
                            style={{
                              borderColor: "var(--brand-ieee-blue)",
                              color: "var(--brand-ieee-blue)",
                            }}
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden={true} />
                            <span>Approve</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            handleReviewReimbursement(req.id, "paid")
                          }
                          className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#002855] px-4 font-ui text-xs font-bold uppercase text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                        >
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden={true}
                          />
                          <span>Mark Paid</span>
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            handleReviewReimbursement(req.id, "rejected")
                          }
                          className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase disabled:opacity-50"
                          style={{
                            borderColor: "var(--brand-scarlet)",
                            color: "var(--brand-scarlet)",
                          }}
                        >
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SEMESTER LEDGER */}
      {activeTab === "ledger" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                  aria-label="Filter by type"
                  value={ledgerTypeFilter}
                  onChange={(e) =>
                    setLedgerTypeFilter(e.target.value as "all" | FinanceTxType)
                  }
                  className="min-h-[44px] select-clean border pl-3 pr-10 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="all">All Types</option>
                  <option value="revenue">Revenue</option>
                  <option value="expense">Expense</option>
                </select>

              <select
                  aria-label="Filter by status"
                  value={ledgerStatusFilter}
                  onChange={(e) =>
                    setLedgerStatusFilter(
                      e.target.value as "all" | FinanceTxStatus
                    )
                  }
                  className="min-h-[44px] select-clean border pl-3 pr-10 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="all">All Statuses</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="projected">Projected</option>
                  <option value="void">Void</option>
                </select>

              <select
                  aria-label="Filter by category"
                  value={ledgerCategoryFilter}
                  onChange={(e) => setLedgerCategoryFilter(e.target.value)}
                  className="min-h-[44px] select-clean border pl-3 pr-10 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="all">All Categories</option>
                  {ledgerCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
            </div>

            <button
              type="button"
              onClick={() => setShowManualForm((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
            >
              <Plus className="h-4 w-4" aria-hidden={true} />
              <span>{showManualForm ? "Close Form" : "Add Transaction"}</span>
            </button>
          </div>

          {showManualForm && (
            <form
              onSubmit={handleAddManualTx}
              className="border p-4 sm:p-5 space-y-4"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <div className="font-editorial text-lg">
                Log Manual Revenue or Expense
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="space-y-1">
                  <span className="block font-tech text-xs font-bold uppercase">
                    Type
                  </span>
                  <select
                      value={manualType}
                      onChange={(e) =>
                        setManualType(e.target.value as FinanceTxType)
                      }
                      className="min-h-[44px] w-full select-clean border pl-3 pr-10 text-sm"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-rule)",
                        color: "var(--text-primary)",
                      }}
                    >
                      <option value="revenue">Revenue (+)</option>
                      <option value="expense">Expense (−)</option>
                    </select>
                </label>

                <label className="space-y-1">
                  <span className="block font-tech text-xs font-bold uppercase">
                    Status
                  </span>
                  <select
                      value={manualStatus}
                      onChange={(e) =>
                        setManualStatus(
                          e.target.value as "projected" | "confirmed"
                        )
                      }
                      className="min-h-[44px] w-full select-clean border pl-3 pr-10 text-sm"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-rule)",
                        color: "var(--text-primary)",
                      }}
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="projected">Projected</option>
                    </select>
                </label>

                <label className="space-y-1">
                  <span className="block font-tech text-xs font-bold uppercase">
                    Category
                  </span>
                  <select
                      value={manualCategory}
                      onChange={(e) => setManualCategory(e.target.value)}
                      className="min-h-[44px] w-full select-clean border pl-3 pr-10 text-sm"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-rule)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {FINANCE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                </label>

                <label className="space-y-1">
                  <span className="block font-tech text-xs font-bold uppercase">
                    Date
                  </span>
                  <input
                    type="date"
                    required
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                    className="min-h-[44px] w-full border px-3 font-tech text-sm"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="sm:col-span-2 space-y-1">
                  <span className="block font-tech text-xs font-bold uppercase">
                    Description
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Corporate Sponsorship — NVIDIA, SOAS Pizza Order"
                    value={manualDescription}
                    onChange={(e) => setManualDescription(e.target.value)}
                    className="min-h-[44px] w-full border px-3 text-sm"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                    }}
                  />
                </label>

                <label className="space-y-1">
                  <span className="block font-tech text-xs font-bold uppercase">
                    Amount ($)
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="0.00"
                    value={manualAmount}
                    onChange={(e) => setManualAmount(e.target.value)}
                    className="min-h-[44px] w-full border px-3 font-tech text-sm tabular-nums"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                      color: "var(--text-primary)",
                    }}
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                >
                  {isPending ? "Saving..." : "Save Ledger Entry"}
                </button>
              </div>
            </form>
          )}

          {/* Auto-synced dB Cafe POS banner */}
          <div
            className="flex flex-wrap items-center justify-between gap-3 border p-4"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              borderLeft: "4px solid #FFC72C",
            }}
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 font-ui text-sm font-bold">
                <Coffee className="h-4 w-4" aria-hidden={true} />
                <span>dB Cafe POS Auto-Synced Revenue</span>
              </div>
              <div
                className="font-tech text-xs tabular-nums"
                style={{ color: "var(--text-secondary)" }}
              >
                {data.dbCafeRollup.saleCount} sales · Cash:{" "}
                {formatCents(data.dbCafeRollup.cashRevenueCents)} · Venmo:{" "}
                {formatCents(data.dbCafeRollup.venmoRevenueCents)}
                {data.dbCafeRollup.estimatedCogsCents > 0
                  ? ` · Est. COGS: ${formatCents(data.dbCafeRollup.estimatedCogsCents)}`
                  : ""}
              </div>
            </div>
            <div
              className="font-tech text-lg font-bold tabular-nums"
              style={{ color: "var(--status-approved)" }}
            >
              +{formatCents(data.dbCafeRollup.netRevenueCents)}
            </div>
          </div>

          <ResponsiveDataTable caption="Semester ledger transactions">
            <thead className="font-tech text-xs uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td
                    data-empty="true"
                    colSpan={7}
                    className="px-4 py-8 text-center text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    No ledger transactions match the current filters.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <tr
                    key={tx.id}
                    style={{
                      opacity: tx.status === "void" ? 0.55 : 1,
                    }}
                  >
                    <td
                      data-label="Date"
                      className="px-4 py-3 font-tech text-xs tabular-nums whitespace-nowrap"
                    >
                      {tx.occurred_on}
                    </td>
                    <td data-primary="true" data-label="Description" className="px-4 py-3">
                      <div className="font-ui font-semibold">
                        {tx.description}
                      </div>
                      {tx.event_title && (
                        <div
                          className="text-xs"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Event: {tx.event_title}
                        </div>
                      )}
                    </td>
                    <td data-label="Category" className="px-4 py-3 text-xs">
                      {tx.category}
                    </td>
                    <td data-label="Source" className="px-4 py-3 font-tech text-xs">
                      {FINANCE_TX_SOURCE_LABELS[tx.source]}
                    </td>
                    <td data-label="Status" className="px-4 py-3">
                      <StatusLabel
                        tone={txTone(tx.status)}
                        label={FINANCE_TX_STATUS_LABELS[tx.status]}
                      />
                    </td>
                    <td
                      data-label="Amount"
                      className="px-4 py-3 text-right font-tech font-bold tabular-nums whitespace-nowrap"
                      style={{
                        color:
                          tx.status === "void"
                            ? "var(--text-muted)"
                            : tx.tx_type === "revenue"
                              ? "var(--status-approved)"
                              : "var(--brand-scarlet)",
                      }}
                    >
                      {tx.tx_type === "revenue" ? "+" : "−"}
                      {formatCents(tx.amount_cents)}
                    </td>
                    <td
                      data-actions="true"
                      data-label="Actions"
                      className="px-4 py-3 text-right md:whitespace-nowrap"
                    >
                      <div className="inline-flex flex-wrap items-center gap-1.5">
                        {tx.status === "projected" && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleTxStatus(tx.id, "confirmed")}
                            className="min-h-[44px] border px-3 font-tech text-xs font-bold uppercase"
                            style={{
                              borderColor: "var(--status-approved)",
                              color: "var(--status-approved)",
                            }}
                          >
                            Confirm
                          </button>
                        )}
                        {tx.status !== "void" && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleTxStatus(tx.id, "void")}
                            className="min-h-[44px] border px-3 font-tech text-xs uppercase"
                            style={{
                              borderColor: "var(--border-rule)",
                              color: "var(--text-muted)",
                            }}
                          >
                            Void
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </ResponsiveDataTable>
        </div>
      )}

      {/* TAB 3: CATEGORY BUDGETS (code-split, T3.2) */}
      {activeTab === "budgets" && (
        <FinanceBudgetsTab
          budgetCategory={budgetCategory}
          setBudgetCategory={setBudgetCategory}
          budgetAmount={budgetAmount}
          setBudgetAmount={setBudgetAmount}
          budgetNotes={budgetNotes}
          setBudgetNotes={setBudgetNotes}
          budgetRollup={budgetRollup}
          isPending={isPending}
          hasActiveSemester={Boolean(data.activeSemester)}
          onSaveBudget={handleSaveBudget}
        />
      )}

      {/* TAB 4: EVENT FINANCIALS (code-split, T3.2) */}
      {activeTab === "events" && (
        <FinanceEventsTab
          events={data.events}
          nowMs={nowMs}
          getEventDraft={getEventDraft}
          onUpdateDraft={(eventId, draft) =>
            setEventDrafts((prev) => ({ ...prev, [eventId]: draft }))
          }
          onConfirmEvent={handleConfirmEvent}
          isPending={isPending}
        />
      )}

      {/* Slide-Over Reimbursement Review Drawer (preserves scroll position, T3.2) */}
      {(() => {
        const req = reviewingReimbId
          ? data.reimbursements.find((r) => r.id === reviewingReimbId) ?? null
          : null;
        const canAction =
          req !== null &&
          req.status !== "paid" &&
          req.status !== "rejected" &&
          req.status !== "withdrawn";
        return (
          <SlideOverDrawer
            open={Boolean(req)}
            onClose={() => setReviewingReimbId(null)}
            eyebrow={
              req
                ? `${req.category} · ${req.purchase_date}`
                : "Reimbursement Review"
            }
            title={req?.title || "Reimbursement"}
            subtitle={
              req
                ? `${req.requester_name || req.requester_email || "Member"} · ${formatCents(req.amount_cents)}`
                : undefined
            }
            footer={
              req && canAction ? (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {req.status === "submitted" && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        handleReviewReimbursement(req.id, "approved");
                        setReviewingReimbId(null);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 font-ui text-xs font-bold uppercase disabled:opacity-50"
                      style={{
                        borderColor: "var(--brand-ieee-blue)",
                        color: "var(--brand-ieee-blue)",
                      }}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>Approve</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      handleReviewReimbursement(req.id, "paid");
                      setReviewingReimbId(null);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#002855] px-4 font-ui text-xs font-bold uppercase text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                    <span>Mark Paid</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      handleReviewReimbursement(req.id, "rejected");
                      setReviewingReimbId(null);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase disabled:opacity-50"
                    style={{
                      borderColor: "var(--brand-scarlet)",
                      color: "var(--brand-scarlet)",
                    }}
                  >
                    <span>Reject</span>
                  </button>
                </div>
              ) : undefined
            }
          >
            {req && (
              <div className="space-y-5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusLabel
                    tone={reimbursementTone(req.status)}
                    label={REIMBURSEMENT_STATUS_LABELS[req.status]}
                  />
                  <span className="font-tech text-2xl font-bold tabular-nums">
                    {formatCents(req.amount_cents)}
                  </span>
                </div>

                <dl
                  className="grid grid-cols-2 gap-3 border-y py-4 text-xs"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <div>
                    <dt
                      className="font-tech uppercase"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Requester
                    </dt>
                    <dd className="font-semibold mt-0.5">
                      {req.requester_name || req.requester_email || "Member"}
                    </dd>
                  </div>
                  <div>
                    <dt
                      className="font-tech uppercase"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Payment Method
                    </dt>
                    <dd className="font-tech font-semibold mt-0.5">
                      {PAYMENT_METHOD_LABELS[req.payment_method]}
                      {req.payment_handle ? `: ${req.payment_handle}` : ""}
                    </dd>
                  </div>
                  {req.vendor && (
                    <div>
                      <dt
                        className="font-tech uppercase"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Vendor
                      </dt>
                      <dd className="mt-0.5">{req.vendor}</dd>
                    </div>
                  )}
                  {req.event_title && (
                    <div>
                      <dt
                        className="font-tech uppercase"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Linked Event
                      </dt>
                      <dd className="mt-0.5">{req.event_title}</dd>
                    </div>
                  )}
                </dl>

                {req.notes && (
                  <div className="space-y-1">
                    <div
                      className="font-tech text-xs font-bold uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Requester Notes
                    </div>
                    <p
                      className="border-l-2 pl-3 text-xs leading-relaxed"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      {req.notes}
                    </p>
                  </div>
                )}

                {req.reviewer_notes && (
                  <div className="space-y-1">
                    <div
                      className="font-tech text-xs font-bold uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Recorded Treasurer Note
                    </div>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {req.reviewer_notes}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {req.receipt_signed_url ? (
                    <a
                      href={req.receipt_signed_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 font-ui text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-surface)]"
                      style={{
                        borderColor: "var(--brand-ieee-blue)",
                        color: "var(--brand-ieee-blue)",
                      }}
                    >
                      <Receipt className="h-4 w-4" aria-hidden={true} />
                      <span>Open Signed Receipt</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
                    </a>
                  ) : (
                    <span
                      className="font-tech text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      No receipt uploaded for this request.
                    </span>
                  )}

                  {canAction &&
                    req.payment_method === "venmo" &&
                    req.payment_handle?.trim() && (
                      <a
                        href={`https://venmo.com/${encodeURIComponent(
                          req.payment_handle.trim().replace(/^@/, "")
                        )}?txn=pay&amount=${(req.amount_cents / 100).toFixed(
                          2
                        )}&note=${encodeURIComponent(
                          "IEEE-HKN Reimbursement: " + req.title
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#FFC72C] px-3.5 font-ui text-xs font-bold uppercase text-[#002855]"
                      >
                        <span>Pay on Venmo</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
                      </a>
                    )}
                </div>

                {canAction && (
                  <label className="block space-y-1.5">
                    <span
                      className="block font-tech text-xs font-bold uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Treasurer Review Note
                    </span>
                    <textarea
                      rows={3}
                      placeholder="Optional note (e.g., Venmo transaction ref, partial adjustment reason)..."
                      value={notesById[req.id] ?? ""}
                      onChange={(e) =>
                        setNotesById((prev) => ({
                          ...prev,
                          [req.id]: e.target.value,
                        }))
                      }
                      className="min-h-[44px] w-full border p-3 text-xs"
                      style={{
                        borderColor: "var(--border-rule)",
                        backgroundColor: "var(--bg-canvas)",
                        color: "var(--text-primary)",
                      }}
                    />
                  </label>
                )}
              </div>
            )}
          </SlideOverDrawer>
        );
      })()}
    </div>
  );
}
