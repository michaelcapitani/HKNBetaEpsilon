"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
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
  toggleMenuItemStockAction,
  upsertDbCafeHourAction,
  upsertDbCafeMenuItemAction,
} from "@/app/admin/db-cafe/actions";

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
  menuItems: DbCafeMenuItemRow[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [hourForm, setHourForm] = React.useState(EMPTY_HOUR);
  const [itemForm, setItemForm] = React.useState(EMPTY_ITEM);
  const [feedback, setFeedback] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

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

      {/* Hours Manager */}
      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={saveHour}
          className="lg:col-span-5 border p-5 space-y-4 self-start"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
            borderTop: "3px solid #FFC72C",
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
                className="font-tech text-xs uppercase underline"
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
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
            style={{ borderBottom: "3px solid #FFC72C" }}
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
                    className="min-h-[40px] border px-3 font-tech text-xs font-semibold uppercase"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    Edit
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => removeHour(row.id)}
                      aria-label={`Delete ${row.day_label}`}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center border"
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
            borderTop: "3px solid #002855",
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
                className="font-tech text-xs uppercase underline"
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
              <select
                disabled={!canEdit}
                value={itemForm.category}
                onChange={(e) =>
                  setItemForm({ ...itemForm, category: e.target.value })
                }
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                {DB_CAFE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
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
                className="min-h-[44px] w-full border px-3 font-tech text-sm"
                style={{
                  borderColor: "var(--border-input)",
                  backgroundColor: "var(--bg-canvas)",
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
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
            style={{ borderBottom: "3px solid #FFC72C" }}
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
                      className="font-tech text-[11px] uppercase"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      {item.category}
                    </span>
                    <span className="font-ui text-sm font-bold">
                      {item.name}
                    </span>
                    <span className="font-tech text-xs font-bold">
                      {formatPriceCents(item.price_cents)}
                    </span>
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
                </div>

                <div className="flex items-center gap-2">
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => toggleStock(item)}
                      className="min-h-[40px] border px-2.5 font-tech text-[11px] font-semibold uppercase"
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
                    className="min-h-[40px] border px-3 font-tech text-xs font-semibold uppercase"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    Edit
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Delete ${item.name}`}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center border"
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
