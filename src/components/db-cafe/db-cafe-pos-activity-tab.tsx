"use client";

import * as React from "react";
import { ArrowDownToLine, RotateCcw } from "lucide-react";
import {
  formatPriceCents,
  type DbCafeTransactionRow,
  type DbCafeTransactionType,
} from "@/lib/cms/db-cafe-shared";
import { ResponsiveDataTable } from "@/components/ui/responsive-data-table";

function formatTxTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString("en-US", {
    timeZone: "America/Detroit",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function DbCafePosActivityTab({
  timeframe,
  setTimeframe,
  txTypeFilter,
  setTxTypeFilter,
  onExportCsv,
  kpis,
  visibleTransactions,
  canManage,
  isPending,
  onVoidTx,
}: {
  timeframe: "today" | "7d" | "30d" | "all";
  setTimeframe: (tf: "today" | "7d" | "30d" | "all") => void;
  txTypeFilter: "all" | DbCafeTransactionType;
  setTxTypeFilter: (t: "all" | DbCafeTransactionType) => void;
  onExportCsv: () => void;
  kpis: {
    totalRevenueCents: number;
    cashCents: number;
    venmoCents: number;
    itemsSold: number;
    profitCents: number;
  };
  visibleTransactions: DbCafeTransactionRow[];
  canManage: boolean;
  isPending: boolean;
  onVoidTx: (tx: DbCafeTransactionRow) => void;
}) {
  return (
    <div className="space-y-6">
      {/* Timeframe & Export Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Analytics timeframe"
          className="inline-flex flex-wrap border"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {(
            [
              { key: "today", label: "Today" },
              { key: "7d", label: "7 Days" },
              { key: "30d", label: "30 Days" },
              { key: "all", label: "All Time" },
            ] as const
          ).map((tf) => (
            <button
              key={tf.key}
              type="button"
              onClick={() => setTimeframe(tf.key)}
              className="min-h-[44px] px-3.5 font-tech text-xs font-bold uppercase"
              style={{
                backgroundColor:
                  timeframe === tf.key ? "#002855" : "var(--bg-canvas)",
                color:
                  timeframe === tf.key ? "#FFFFFF" : "var(--text-primary)",
              }}
            >
              {tf.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={txTypeFilter}
            onChange={(e) =>
              setTxTypeFilter(e.target.value as "all" | DbCafeTransactionType)
            }
            aria-label="Filter activity type"
            className="min-h-[44px] select-clean border pl-3 pr-10 font-tech text-xs uppercase"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
            }}
          >
            <option value="all">All Types</option>
            <option value="sale">Sale</option>
            <option value="return">Return</option>
            <option value="restock">Restock</option>
            <option value="adjustment">Adjustment</option>
            <option value="void">Void</option>
          </select>

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-bold uppercase"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          {
            label: "Net Revenue",
            value: formatPriceCents(kpis.totalRevenueCents),
            accent: "#FFC72C",
          },
          {
            label: "Cash Revenue",
            value: formatPriceCents(kpis.cashCents),
            accent: "#002855",
          },
          {
            label: "Venmo Revenue",
            value: formatPriceCents(kpis.venmoCents),
            accent: "#00629B",
          },
          {
            label: "Items Sold",
            value: String(kpis.itemsSold),
            accent: "#44C8F5",
          },
          {
            label: "Est. Profit",
            value: formatPriceCents(kpis.profitCents),
            accent: "var(--status-approved)",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="border p-4 space-y-1"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              borderTop: `3px solid ${card.accent}`,
            }}
          >
            <div
              className="font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              {card.label}
            </div>
            <div className="font-tech text-2xl font-bold tabular-nums">
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Activity Ledger Single-DOM Responsive Table (P1 / T3.3) */}
      <ResponsiveDataTable
        caption="dB Cafe activity ledger"
        tableClassName="text-xs"
      >
        <thead className="font-tech text-xs uppercase tracking-wider">
          <tr>
            <th className="px-3 py-3">Time</th>
            <th className="px-3 py-3">Type</th>
            <th className="px-3 py-3">Item</th>
            <th className="px-3 py-3">Qty</th>
            <th className="px-3 py-3">Amount</th>
            <th className="px-3 py-3">Payment</th>
            <th className="px-3 py-3">Operator / Note</th>
            {canManage && <th className="px-3 py-3 text-right">Action</th>}
          </tr>
        </thead>
        <tbody>
          {visibleTransactions.length === 0 ? (
            <tr>
              <td
                data-empty="true"
                colSpan={canManage ? 8 : 7}
                className="px-4 py-6 text-center"
                style={{ color: "var(--text-muted)" }}
              >
                No transactions recorded for this timeframe.
              </td>
            </tr>
          ) : (
            visibleTransactions.map((tx) => {
              const paymentDisplay =
                tx.payment_method === "none"
                  ? "—"
                  : `${tx.payment_method === "venmo" ? "Venmo" : "Cash"}${
                      tx.price_tier === "hkn"
                        ? " (IEEE-HKN)"
                        : tx.price_tier === "custom"
                          ? " (Custom)"
                          : ""
                    }`;
              const canVoid =
                canManage &&
                (tx.transaction_type === "sale" ||
                  tx.transaction_type === "return") &&
                !tx.voided_at;

              return (
                <tr key={tx.id} style={{ opacity: tx.voided_at ? 0.55 : 1 }}>
                  <td
                    data-label="Time"
                    className="px-3 py-2.5 whitespace-nowrap font-tech tabular-nums"
                  >
                    {formatTxTime(tx.created_at)}
                  </td>
                  <td
                    data-label="Type"
                    className="px-3 py-2.5 font-tech uppercase font-bold"
                  >
                    {tx.transaction_type}
                  </td>
                  <td
                    data-primary="true"
                    data-label="Item"
                    className="px-3 py-2.5 font-ui font-semibold"
                  >
                    {tx.item_name}
                  </td>
                  <td
                    data-label="Qty"
                    className="px-3 py-2.5 font-tech tabular-nums"
                  >
                    {tx.quantity > 0 ? `+${tx.quantity}` : tx.quantity}
                  </td>
                  <td
                    data-label="Amount"
                    className="px-3 py-2.5 font-tech font-bold tabular-nums"
                  >
                    {tx.total_cents !== 0
                      ? formatPriceCents(tx.total_cents)
                      : "—"}
                  </td>
                  <td
                    data-label="Payment"
                    className="px-3 py-2.5 whitespace-nowrap"
                  >
                    {paymentDisplay}
                  </td>
                  <td data-label="Operator / Note" className="px-3 py-2.5">
                    <span className="font-semibold">{tx.recorded_by_name}</span>
                    {tx.note && (
                      <span
                        className="ml-1.5"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        · {tx.note}
                      </span>
                    )}
                  </td>
                  {canManage && (
                    <td
                      data-actions="true"
                      data-label="Action"
                      className="px-3 py-2.5 text-right md:whitespace-nowrap"
                    >
                      {tx.voided_at ? (
                        <span
                          className="font-tech uppercase"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Voided
                        </span>
                      ) : canVoid ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => onVoidTx(tx)}
                          className="inline-flex min-h-[44px] w-full md:w-auto items-center justify-center gap-1.5 border px-3 font-tech text-xs font-bold uppercase hover:bg-[var(--bg-surface)]"
                          style={{
                            borderColor: "var(--brand-scarlet)",
                            color: "var(--brand-scarlet)",
                          }}
                        >
                          <RotateCcw
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>Undo</span>
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </ResponsiveDataTable>
    </div>
  );
}
