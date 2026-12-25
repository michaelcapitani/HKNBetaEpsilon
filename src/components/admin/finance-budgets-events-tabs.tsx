"use client";

import * as React from "react";
import { AlertTriangle, CalendarCheck } from "lucide-react";
import {
  FINANCE_CATEGORIES,
  type EventFinanceRow,
} from "@/lib/finance/types";
import type { CategoryBudgetRollup } from "@/lib/finance/calculations";
import { formatCents } from "@/lib/currency";
import { StatusLabel } from "@/components/ui/status-label";

export function FinanceBudgetsTab({
  budgetCategory,
  setBudgetCategory,
  budgetAmount,
  setBudgetAmount,
  budgetNotes,
  setBudgetNotes,
  budgetRollup,
  isPending,
  hasActiveSemester,
  onSaveBudget,
}: {
  budgetCategory: string;
  setBudgetCategory: (v: string) => void;
  budgetAmount: string;
  setBudgetAmount: (v: string) => void;
  budgetNotes: string;
  setBudgetNotes: (v: string) => void;
  budgetRollup: CategoryBudgetRollup[];
  isPending: boolean;
  hasActiveSemester: boolean;
  onSaveBudget: (e: React.FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={onSaveBudget}
        className="lg:col-span-4 border p-5 space-y-4 self-start"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <h3 className="font-editorial text-xl">Set Category Budget</h3>
        <label className="block space-y-1">
          <span className="font-tech text-xs font-bold uppercase">
            Category
          </span>
          <select
            value={budgetCategory}
            onChange={(e) => setBudgetCategory(e.target.value)}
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

        <label className="block space-y-1">
          <span className="font-tech text-xs font-bold uppercase">
            Allocated Budget ($)
          </span>
          <input
            type="number"
            step="0.01"
            min="0"
            required
            placeholder="500.00"
            value={budgetAmount}
            onChange={(e) => setBudgetAmount(e.target.value)}
            className="min-h-[44px] w-full border px-3 font-tech text-sm tabular-nums"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          />
        </label>

        <label className="block space-y-1">
          <span className="font-tech text-xs font-bold uppercase">
            Notes (Optional)
          </span>
          <input
            type="text"
            placeholder="e.g., Food + supplies for 3 socials"
            value={budgetNotes}
            onChange={(e) => setBudgetNotes(e.target.value)}
            className="min-h-[44px] w-full border px-3 text-sm"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          />
        </label>

        <button
          type="submit"
          disabled={isPending || !hasActiveSemester}
          className="inline-flex min-h-[44px] w-full items-center justify-center bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
        >
          {isPending ? "Saving..." : "Save Category Budget"}
        </button>
      </form>

      <div className="lg:col-span-8 space-y-3">
        {budgetRollup.length === 0 ? (
          <div
            className="border p-8 text-center text-sm"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-muted)",
            }}
          >
            No category budgets configured for this semester yet.
          </div>
        ) : (
          budgetRollup.map((row) => {
            const overBudget = row.remainingCents < 0;
            const clampedPct = Math.min(100, Math.max(0, row.percentUsed));
            return (
              <div
                key={row.category}
                className="border p-4 space-y-2.5"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-ui text-sm font-bold">
                      {row.category}
                    </span>
                    {row.notes && (
                      <span
                        className="ml-2 text-xs"
                        style={{ color: "var(--text-muted)" }}
                      >
                        · {row.notes}
                      </span>
                    )}
                  </div>
                  <div className="font-tech text-xs font-bold tabular-nums">
                    {formatCents(row.totalCommittedCents)} /{" "}
                    {formatCents(row.allocatedCents)}{" "}
                    <span
                      style={{
                        color: overBudget
                          ? "var(--brand-scarlet)"
                          : "var(--text-muted)",
                      }}
                    >
                      ({row.percentUsed.toFixed(0)}%)
                    </span>
                  </div>
                </div>

                <div
                  className="h-2.5 w-full overflow-hidden"
                  style={{ backgroundColor: "var(--bg-canvas)" }}
                >
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${clampedPct}%`,
                      backgroundColor: overBudget
                        ? "var(--brand-scarlet)"
                        : "var(--brand-ieee-blue)",
                    }}
                  />
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2 font-tech text-xs tabular-nums"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <span>
                    Confirmed: {formatCents(row.confirmedSpentCents)} ·
                    Projected: {formatCents(row.projectedSpentCents)}
                  </span>
                  <span
                    style={{
                      color: overBudget
                        ? "var(--brand-scarlet)"
                        : "var(--status-approved)",
                    }}
                  >
                    {overBudget
                      ? `Over by ${formatCents(Math.abs(row.remainingCents))}`
                      : `${formatCents(row.remainingCents)} remaining`}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function FinanceEventsTab({
  events,
  nowMs,
  getEventDraft,
  onUpdateDraft,
  onConfirmEvent,
  isPending,
}: {
  events: EventFinanceRow[];
  nowMs: number;
  getEventDraft: (evt: EventFinanceRow) => { revenue: string; cost: string };
  onUpdateDraft: (
    eventId: string,
    draft: { revenue: string; cost: string }
  ) => void;
  onConfirmEvent: (evt: EventFinanceRow) => void;
  isPending: boolean;
}) {
  return (
    <div className="space-y-3">
      {events.length === 0 ? (
        <div
          className="border p-8 text-center text-sm"
          style={{
            borderColor: "var(--border-rule)",
            color: "var(--text-muted)",
          }}
        >
          No events found for this semester.
        </div>
      ) : (
        events.map((evt) => {
          const refTime = evt.latest_end_time ?? evt.earliest_start_time;
          const isPast = refTime
            ? new Date(refTime).getTime() < nowMs
            : false;
          const needsConfirmation = isPast && !evt.finance_confirmed_at;
          const draft = getEventDraft(evt);

          return (
            <article
              key={evt.id}
              className="border p-4 sm:p-5 space-y-3"
              style={{
                borderColor: needsConfirmation
                  ? "#FFC72C"
                  : "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
                borderLeft: needsConfirmation
                  ? "4px solid #FFC72C"
                  : undefined,
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {evt.finance_confirmed_at ? (
                      <StatusLabel tone="approved" label="Confirmed" />
                    ) : needsConfirmation ? (
                      <span className="inline-flex items-center gap-1 bg-[#FFC72C] px-2 py-0.5 font-tech text-xs font-bold uppercase text-[#002855]">
                        <AlertTriangle
                          className="h-3 w-3"
                          aria-hidden={true}
                        />
                        Needs Confirmation
                      </span>
                    ) : (
                      <StatusLabel tone="pending" label="Upcoming" />
                    )}
                    <span
                      className="font-tech text-xs uppercase"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {evt.event_type}
                    </span>
                    {refTime && (
                      <span
                        className="font-tech text-xs tabular-nums"
                        style={{ color: "var(--text-muted)" }}
                      >
                        ·{" "}
                        {new Date(refTime).toLocaleDateString("en-US", {
                          timeZone: "America/Detroit",
                        })}
                      </span>
                    )}
                  </div>
                  <h3 className="font-editorial text-lg">{evt.title}</h3>
                </div>

                <div
                  className="flex flex-wrap gap-4 font-tech text-xs tabular-nums"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <div>
                    <div className="text-xs uppercase opacity-70">
                      Expected Rev
                    </div>
                    <div className="font-bold">
                      {formatCents(evt.expected_revenue_cents)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs uppercase opacity-70">
                      Expected Cost
                    </div>
                    <div className="font-bold">
                      {formatCents(evt.expected_cost_cents)}
                    </div>
                  </div>
                  {evt.finance_confirmed_at && (
                    <>
                      <div>
                        <div className="text-xs uppercase opacity-70">
                          Actual Rev
                        </div>
                        <div
                          className="font-bold"
                          style={{ color: "var(--status-approved)" }}
                        >
                          {formatCents(evt.actual_revenue_cents)}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs uppercase opacity-70">
                          Actual Cost
                        </div>
                        <div
                          className="font-bold"
                          style={{ color: "var(--brand-scarlet)" }}
                        >
                          {formatCents(evt.actual_cost_cents)}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div
                className="flex flex-wrap items-end gap-3 border-t pt-3"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <label className="space-y-1">
                  <span className="block font-tech text-xs font-bold uppercase">
                    Actual Revenue ($)
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={draft.revenue}
                    onChange={(e) =>
                      onUpdateDraft(evt.id, {
                        ...draft,
                        revenue: e.target.value,
                      })
                    }
                    className="min-h-[44px] w-36 border px-3 font-tech text-sm tabular-nums"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                      color: "var(--text-primary)",
                    }}
                  />
                </label>

                <label className="space-y-1">
                  <span className="block font-tech text-xs font-bold uppercase">
                    Actual Cost ($)
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={draft.cost}
                    onChange={(e) =>
                      onUpdateDraft(evt.id, { ...draft, cost: e.target.value })
                    }
                    className="min-h-[44px] w-36 border px-3 font-tech text-sm tabular-nums"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                      color: "var(--text-primary)",
                    }}
                  />
                </label>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => onConfirmEvent(evt)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                >
                  <CalendarCheck className="h-4 w-4" aria-hidden={true} />
                  <span>
                    {evt.finance_confirmed_at
                      ? "Update Actuals"
                      : "Confirm Actuals"}
                  </span>
                </button>
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}
