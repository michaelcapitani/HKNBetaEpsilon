"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ChevronDown,
  Download,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import { buildCsv } from "@/lib/csv";
import {
  DB_CAFE_CATEGORIES,
  formatPriceCents,
  type DbCafeHourRow,
  type DbCafeMenuItemRow,
} from "@/lib/cms/db-cafe-shared";
import { StatusLabel } from "@/components/ui/status-label";
import {
  deleteDbCafeHourAction,
  deleteDbCafeMenuItemAction,
  logDbCafeRestockToFinanceAction,
  toggleMenuItemStockAction,
  updateDbCafeRestockSettingsAction,
  upsertDbCafeHourAction,
  upsertDbCafeMenuItemAction,
} from "@/app/admin/db-cafe/actions";

export interface DbCafeMenuItemWithRestock extends DbCafeMenuItemRow {
  par_level?: number;
}

const EMPTY_HOUR = {
  id: "",
  day_label: "",
  hours_text: "",
  notes: "",
  sort_order: 0,
  is_active: true,
};

const EMPTY_ITEM = {
  id: "",
  name: "",
  category: "Coffee & Tea",
  price_dollars: "1.50",
  description: "",
  in_stock: true,
  is_active: true,
  sort_order: 0,
};

export function DbCafeManager({
  hours,
  menuItems,
  canEdit,
}: {
  hours: DbCafeHourRow[];
  menuItems: DbCafeMenuItemWithRestock[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [hourForm, setHourForm] = React.useState(EMPTY_HOUR);
  const [itemForm, setItemForm] = React.useState(EMPTY_ITEM);
  const [restockStatus, setRestockStatus] = React.useState<
    "projected" | "confirmed"
  >("projected");
  const [editingRestockId, setEditingRestockId] = React.useState<string | null>(
    null
  );
  const [restockParInput, setRestockParInput] = React.useState("5");
  const [restockCostInput, setRestockCostInput] = React.useState("");
  const [feedback, setFeedback] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const lowStockItems = React.useMemo(() => {
    return menuItems
      .filter((item) => {
        const par = item.par_level ?? 5;
        return item.is_active && item.stock_quantity <= par;
      })
      .map((item) => {
        const par = item.par_level ?? 5;
        const suggestedQty = Math.max(par * 2 - item.stock_quantity, par);
        const unitCostCents = item.unit_cost_cents > 0 ? item.unit_cost_cents : 0;
        const estimatedCostCents = suggestedQty * unitCostCents;
        return {
          ...item,
          par,
          suggestedQty,
          unitCostCents,
          estimatedCostCents,
        };
      });
  }, [menuItems]);

  const totalEstimatedRestockCents = React.useMemo(
    () => lowStockItems.reduce((sum, item) => sum + item.estimatedCostCents, 0),
    [lowStockItems]
  );

  function handleDownloadRestockCsv() {
    const csv = buildCsv(
      [
        "Item",
        "Category",
        "In Stock",
        "Par Level",
        "Suggested Order Qty",
        "Unit Cost (USD)",
        "Est. Line Cost (USD)",
      ],
      lowStockItems.map((item) => [
        item.name,
        item.category,
        item.stock_quantity,
        item.par,
        item.suggestedQty,
        item.unitCostCents > 0 ? (item.unitCostCents / 100).toFixed(2) : "",
        item.estimatedCostCents > 0
          ? (item.estimatedCostCents / 100).toFixed(2)
          : "",
      ])
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `db-cafe-restock-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleLogRestockExpense() {
    if (!canEdit || lowStockItems.length === 0) return;
    if (totalEstimatedRestockCents <= 0) {
      setFeedback({
        ok: false,
        message:
          "Set unit costs on at least one low-stock item before logging to Treasury.",
      });
      return;
    }
    const itemSummary = lowStockItems
      .slice(0, 4)
      .map((i) => `${i.name} (x${i.suggestedQty})`)
      .join(", ");
    const suffix =
      lowStockItems.length > 4
        ? ` +${lowStockItems.length - 4} more`
        : "";
    startTransition(async () => {
      const res = await logDbCafeRestockToFinanceAction({
        description: `dB Cafe Restock (${lowStockItems.length} items): ${itemSummary}${suffix}`,
        amountCents: totalEstimatedRestockCents,
        status: restockStatus,
      });
      setFeedback(res);
      if (res.ok) router.refresh();
    });
  }

  function startRestockEdit(item: DbCafeMenuItemWithRestock) {
    setEditingRestockId(item.id);
    setRestockParInput(String(item.par_level ?? 5));
    setRestockCostInput(
      item.unit_cost_cents > 0 ? (item.unit_cost_cents / 100).toFixed(2) : ""
    );
  }

  function saveRestockSettings(itemId: string) {
    if (!canEdit) return;
    const parsedPar = Number.parseInt(restockParInput, 10);
    if (!Number.isFinite(parsedPar) || parsedPar < 0) {
      setFeedback({ ok: false, message: "Enter a valid non-negative par level." });
      return;
    }
    const cleanedCost = restockCostInput.trim().replace(/[^0-9.]/g, "");
    let unitCostCents: number | null = null;
    if (cleanedCost) {
      const parsedCost = Number.parseFloat(cleanedCost);
      if (!Number.isFinite(parsedCost) || parsedCost < 0) {
        setFeedback({ ok: false, message: "Enter a valid non-negative unit cost." });
        return;
      }
      unitCostCents = Math.round(parsedCost * 100);
    }
    startTransition(async () => {
      const res = await updateDbCafeRestockSettingsAction({
        itemId,
        parLevel: parsedPar,
        unitCostCents,
      });
      setFeedback(res);
      if (res.ok) {
        setEditingRestockId(null);
        router.refresh();
      }
    });
  }

  function saveHour(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    startTransition(async () => {
      const res = await upsertDbCafeHourAction({
        ...hourForm,
        id: hourForm.id || undefined,
      });
      setFeedback(res);
      if (res.ok) {
        setHourForm(EMPTY_HOUR);
        router.refresh();
      }
    });
  }

  function removeHour(id: string) {
    if (!canEdit) return;
    startTransition(async () => {
      const res = await deleteDbCafeHourAction(id);
      setFeedback(res);
      if (res.ok) router.refresh();
    });
  }

  function saveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    startTransition(async () => {
      const res = await upsertDbCafeMenuItemAction({
        ...itemForm,
        id: itemForm.id || undefined,
      });
      setFeedback(res);
      if (res.ok) {
        setItemForm(EMPTY_ITEM);
        router.refresh();
      }
    });
  }

  function removeItem(id: string) {
    if (!canEdit) return;
    startTransition(async () => {
      const res = await deleteDbCafeMenuItemAction(id);
      setFeedback(res);
      if (res.ok) router.refresh();
    });
  }

  function toggleStock(item: DbCafeMenuItemRow) {
    if (!canEdit) return;
    startTransition(async () => {
      const res = await toggleMenuItemStockAction(item.id, !item.in_stock);
      setFeedback(res);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-12">
      {feedback && (
        <div
          role="status"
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

      {/* Low-Stock Alerts & Restock Shopping List */}
      <section
        aria-label="Low-Stock Alerts and Restock Shopping List"
        className="border p-5 space-y-4"
        style={{
          borderColor:
            lowStockItems.length > 0
              ? "var(--brand-gold)"
              : "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div
              className="inline-flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-widest"
              style={{
                color:
                  lowStockItems.length > 0
                    ? "var(--brand-scarlet)"
                    : "var(--brand-ieee-blue)",
              }}
            >
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span>Low-Stock Alerts &amp; Restock Shopping List</span>
            </div>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {lowStockItems.length === 0
                ? "All active menu items are currently above their par level."
                : `${lowStockItems.length} active item${
                    lowStockItems.length === 1 ? "" : "s"
                  } at or below par level. Estimated total restock cost: ${formatPriceCents(
                    totalEstimatedRestockCents
                  )}.`}
            </p>
          </div>

          {lowStockItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={handleDownloadRestockCsv}
                className="inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 font-ui text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-canvas)]"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download Restock CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 font-ui text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-canvas)]"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>Print Shopping List</span>
              </button>
              {canEdit && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <select
                      aria-label="Restock expense ledger status"
                      value={restockStatus}
                      onChange={(e) =>
                        setRestockStatus(
                          e.target.value as "projected" | "confirmed"
                        )
                      }
                      className="min-h-[44px] appearance-none border pl-3 pr-10 font-tech text-xs uppercase"
                      style={{
                        borderColor: "var(--border-input)",
                        backgroundColor: "var(--bg-canvas)",
                        color: "var(--text-primary)",
                      }}
                    >
                      <option value="projected">Projected</option>
                      <option value="confirmed">Confirmed</option>
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                      style={{ color: "var(--text-muted)" }}
                      aria-hidden="true"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleLogRestockExpense}
                    className="inline-flex min-h-[44px] items-center bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                  >
                    Log Restock Expense to Treasury (/admin/finance)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {lowStockItems.length > 0 && (
          <>
            <div
              role="region"
              tabIndex={0}
              aria-label="Low-stock restock shopping list"
              className="hidden overflow-x-auto border md:block"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr
                    className="border-b font-tech text-xs uppercase tracking-wider"
                    style={{
                      borderColor: "var(--border-rule)",
                      color: "var(--text-muted)",
                    }}
                  >
                    <th className="py-2 pl-3 pr-3">Item</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3 text-right">Stock</th>
                    <th className="py-2 pr-3 text-right">Par</th>
                    <th className="py-2 pr-3 text-right">Order Qty</th>
                    <th className="py-2 pr-3 text-right">Unit Cost</th>
                    <th className="py-2 pr-3 text-right">Est. Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-rule)]">
                  {lowStockItems.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 pl-3 pr-3 font-ui text-sm font-semibold">
                        {item.name}
                      </td>
                      <td
                        className="py-2.5 pr-3"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {item.category}
                      </td>
                      <td
                        className="py-2.5 pr-3 text-right font-tech font-bold tabular-nums"
                        style={{ color: "var(--brand-scarlet)" }}
                      >
                        {item.stock_quantity}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-tech tabular-nums">
                        {item.par}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-tech font-bold tabular-nums">
                        {item.suggestedQty}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-tech tabular-nums">
                        {item.unitCostCents > 0
                          ? formatPriceCents(item.unitCostCents)
                          : "—"}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-tech font-bold tabular-nums">
                        {item.estimatedCostCents > 0
                          ? formatPriceCents(item.estimatedCostCents)
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div
              className="divide-y divide-[var(--border-rule)] border md:hidden"
              style={{ borderColor: "var(--border-rule)" }}
            >
              {lowStockItems.map((item) => (
                <div key={item.id} className="space-y-1.5 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-ui text-sm font-semibold">
                      {item.name}
                    </div>
                    <div
                      className="font-tech text-xs font-bold tabular-nums"
                      style={{ color: "var(--brand-scarlet)" }}
                    >
                      {item.stock_quantity} / {item.par} par
                    </div>
                  </div>
                  <div
                    className="text-xs"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {item.category}
                  </div>
                  <div className="grid grid-cols-3 gap-2 font-tech text-xs tabular-nums">
                    <div>
                      <span style={{ color: "var(--text-muted)" }}>Order:</span>{" "}
                      <strong>{item.suggestedQty}</strong>
                    </div>
                    <div>
                      <span style={{ color: "var(--text-muted)" }}>Unit:</span>{" "}
                      {item.unitCostCents > 0
                        ? formatPriceCents(item.unitCostCents)
                        : "—"}
                    </div>
                    <div className="text-right font-bold">
                      {item.estimatedCostCents > 0
                        ? formatPriceCents(item.estimatedCostCents)
                        : "—"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Hours Manager */}
      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={saveHour}
          className="lg:col-span-5 border p-5 space-y-4 self-start"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-xl">
              {hourForm.id ? "Edit Hours Row" : "Add Hours Row"}
            </h2>
            {hourForm.id && (
              <button
                type="button"
                onClick={() => setHourForm(EMPTY_HOUR)}
                className="min-h-[44px] px-2 font-tech text-xs uppercase underline"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                New Row
              </button>
            )}
          </div>

          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">Day(s)</span>
            <input
              type="text"
              required
              disabled={!canEdit}
              value={hourForm.day_label}
              onChange={(e) =>
                setHourForm({ ...hourForm, day_label: e.target.value })
              }
              placeholder="e.g. Monday – Thursday"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-input)",
                backgroundColor: "var(--bg-canvas)",
              }}
            />
          </label>

          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">Hours</span>
            <input
              type="text"
              required
              disabled={!canEdit}
              value={hourForm.hours_text}
              onChange={(e) =>
                setHourForm({ ...hourForm, hours_text: e.target.value })
              }
              placeholder="e.g. 10:00 AM – 4:00 PM"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-input)",
                backgroundColor: "var(--bg-canvas)",
              }}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-tech text-xs font-bold uppercase">Notes</span>
              <input
                type="text"
                disabled={!canEdit}
                value={hourForm.notes}
                onChange={(e) =>
                  setHourForm({ ...hourForm, notes: e.target.value })
                }
                placeholder="Optional note"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-tech text-xs font-bold uppercase">
                Sort Order
              </span>
              <input
                type="number"
                disabled={!canEdit}
                value={hourForm.sort_order}
                onChange={(e) =>
                  setHourForm({
                    ...hourForm,
                    sort_order: Number(e.target.value) || 0,
                  })
                }
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={!canEdit || isPending}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{hourForm.id ? "Update Hours" : "Add Hours"}</span>
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <div
            className="font-tech text-xs font-bold uppercase tracking-widest"
            style={{ color: "var(--text-muted)" }}
          >
            Posted dB Cafe Hours ({hours.length})
          </div>
          <div
            className="divide-y border"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {hours.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="space-y-0.5">
                  <div className="font-ui text-sm font-bold">{row.day_label}</div>
                  <div
                    className="font-tech text-xs"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    {row.hours_text}
                  </div>
                  {row.notes && (
                    <div
                      className="text-xs"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {row.notes}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setHourForm({
                        id: row.id,
                        day_label: row.day_label,
                        hours_text: row.hours_text,
                        notes: row.notes,
                        sort_order: row.sort_order,
                        is_active: row.is_active,
                      })
                    }
                    className="min-h-[44px] border px-3 font-tech text-xs font-semibold uppercase"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    Edit
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => removeHour(row.id)}
                      aria-label={`Delete ${row.day_label}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--brand-scarlet)",
                      }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Menu Manager */}
      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={saveItem}
          className="lg:col-span-5 border p-5 space-y-4 self-start"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-xl">
              {itemForm.id ? "Edit Menu Item" : "Add Menu Item"}
            </h2>
            {itemForm.id && (
              <button
                type="button"
                onClick={() => setItemForm(EMPTY_ITEM)}
                className="min-h-[44px] px-2 font-tech text-xs uppercase underline"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                New Item
              </button>
            )}
          </div>

          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">
              Item Name
            </span>
            <input
              type="text"
              required
              disabled={!canEdit}
              value={itemForm.name}
              onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
              placeholder="e.g. Drip Coffee"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-input)",
                backgroundColor: "var(--bg-canvas)",
              }}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-tech text-xs font-bold uppercase">
                Category
              </span>
              <div className="relative">
                <select
                  disabled={!canEdit}
                  value={itemForm.category}
                  onChange={(e) =>
                    setItemForm({ ...itemForm, category: e.target.value })
                  }
                  className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                  style={{
                    borderColor: "var(--border-input)",
                    backgroundColor: "var(--bg-canvas)",
                    color: "var(--text-primary)",
                  }}
                >
                  {DB_CAFE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>
            </label>

            <label className="block space-y-1">
              <span className="font-tech text-xs font-bold uppercase">
                Price (USD)
              </span>
              <input
                type="text"
                required
                disabled={!canEdit}
                value={itemForm.price_dollars}
                onChange={(e) =>
                  setItemForm({ ...itemForm, price_dollars: e.target.value })
                }
                placeholder="1.50"
                className="min-h-[44px] w-full border px-3 font-tech text-sm tabular-nums"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
                  color: "var(--text-primary)",
                }}
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-tech text-xs font-bold uppercase">
              Description
            </span>
            <input
              type="text"
              disabled={!canEdit}
              value={itemForm.description}
              onChange={(e) =>
                setItemForm({ ...itemForm, description: e.target.value })
              }
              placeholder="Short detail (optional)"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                borderColor: "var(--border-input)",
                backgroundColor: "var(--bg-canvas)",
              }}
            />
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={itemForm.in_stock}
              onChange={(e) =>
                setItemForm({ ...itemForm, in_stock: e.target.checked })
              }
              className="h-4 w-4"
            />
            <span>Currently in stock</span>
          </label>

          <button
            type="submit"
            disabled={!canEdit || isPending}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{itemForm.id ? "Update Menu Item" : "Add Menu Item"}</span>
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <div
            className="font-tech text-xs font-bold uppercase tracking-widest"
            style={{ color: "var(--text-muted)" }}
          >
            Current Menu Items ({menuItems.length})
          </div>
          <div
            className="divide-y border"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {menuItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="font-tech text-xs uppercase"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      {item.category}
                    </span>
                    <span className="font-ui text-sm font-bold">
                      {item.name}
                    </span>
                    <span className="font-tech text-xs font-bold tabular-nums">
                      {formatPriceCents(item.price_cents)}
                    </span>
                    <span
                      className="border px-1.5 py-0.5 font-tech text-xs tabular-nums"
                      style={{
                        borderColor:
                          item.is_active &&
                          item.stock_quantity <= (item.par_level ?? 5)
                            ? "var(--brand-scarlet)"
                            : "var(--border-rule)",
                        color:
                          item.is_active &&
                          item.stock_quantity <= (item.par_level ?? 5)
                            ? "var(--brand-scarlet)"
                            : "var(--text-secondary)",
                      }}
                    >
                      Stock: {item.stock_quantity} / Par: {item.par_level ?? 5}
                    </span>
                    {item.unit_cost_cents > 0 && (
                      <span
                        className="font-tech text-xs tabular-nums"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Cost: {formatPriceCents(item.unit_cost_cents)}
                      </span>
                    )}
                    {!item.in_stock && (
                      <StatusLabel tone="neutral" label="Out of Stock" />
                    )}
                  </div>
                  {item.description && (
                    <div
                      className="text-xs"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {item.description}
                    </div>
                  )}
                  {editingRestockId === item.id && canEdit && (
                    <div className="mt-2 flex flex-wrap items-end gap-2 pt-1">
                      <label className="space-y-1">
                        <span className="block font-tech text-xs uppercase">
                          Par Level
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={restockParInput}
                          onChange={(e) => setRestockParInput(e.target.value)}
                          className="min-h-[44px] w-20 border px-2 font-tech text-xs"
                          style={{
                            borderColor: "var(--border-input)",
                            backgroundColor: "var(--bg-canvas)",
                          }}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="block font-tech text-xs uppercase">
                          Unit Cost ($)
                        </span>
                        <input
                          type="text"
                          placeholder="0.00"
                          value={restockCostInput}
                          onChange={(e) => setRestockCostInput(e.target.value)}
                          className="min-h-[44px] w-24 border px-2 font-tech text-xs"
                          style={{
                            borderColor: "var(--border-input)",
                            backgroundColor: "var(--bg-canvas)",
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => saveRestockSettings(item.id)}
                        className="min-h-[44px] bg-[#002855] px-3 font-tech text-xs font-bold uppercase text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingRestockId(null)}
                        className="min-h-[44px] border px-3 font-tech text-xs uppercase"
                        style={{ borderColor: "var(--border-rule)" }}
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => startRestockEdit(item)}
                      className="min-h-[44px] border px-2.5 font-tech text-xs font-semibold uppercase"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      Par / Cost
                    </button>
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => toggleStock(item)}
                      className="min-h-[44px] border px-2.5 font-tech text-xs font-semibold uppercase"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      {item.in_stock ? "Mark Out" : "Restock"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setItemForm({
                        id: item.id,
                        name: item.name,
                        category: item.category,
                        price_dollars: (item.price_cents / 100).toFixed(2),
                        description: item.description,
                        in_stock: item.in_stock,
                        is_active: item.is_active,
                        sort_order: item.sort_order,
                      })
                    }
                    className="min-h-[44px] border px-3 font-tech text-xs font-semibold uppercase"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    Edit
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Delete ${item.name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--brand-scarlet)",
                      }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
