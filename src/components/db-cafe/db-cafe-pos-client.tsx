"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownToLine,
  CheckCircle2,
  ChevronDown,
  Edit3,
  Package,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShoppingCart,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from "lucide-react";
import {
  DB_CAFE_CATEGORIES,
  DB_CAFE_VENMO_HANDLE,
  formatPriceCents,
  type DbCafeMenuItemRow,
  type DbCafeTransactionRow,
  type DbCafeTransactionType,
} from "@/lib/cms/db-cafe-shared";
import {
  adjustDbCafeStockAction,
  recordDbCafeOrderAction,
  savePosMenuItemAction,
  voidDbCafeTransactionAction,
} from "@/app/db-cafe/pos/actions";
import { useFocusTrap } from "@/lib/a11y/use-focus-trap";

interface DbCafePosClientProps {
  items: DbCafeMenuItemRow[];
  transactions: DbCafeTransactionRow[];
  canManage: boolean;
  operatorName: string;
  accessLabel: string;
}

type PosTab = "register" | "stock" | "log";
type Timeframe = "today" | "7d" | "30d" | "all";

interface CartLine {
  item: DbCafeMenuItemRow;
  quantity: number;
  unitPriceCents: number;
  customPrice: boolean;
}

interface StockStageLine {
  item: DbCafeMenuItemRow;
  quantity: number;
}

let sharedAudioCtx: AudioContext | null = null;

function playBeep(enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume();
    }
    const ctx = sharedAudioCtx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.06;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  } catch {
    // Ignore audio context restrictions
  }
}

function formatTxTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getEffectiveUnitPrice(
  item: DbCafeMenuItemRow,
  isHknPrice: boolean
): number {
  if (isHknPrice && item.hkn_price_cents !== null) {
    return item.hkn_price_cents;
  }
  return item.price_cents;
}

export function DbCafePosClient({
  items,
  transactions,
  canManage,
  operatorName,
  accessLabel,
}: DbCafePosClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<PosTab>("register");
  const [soundOn, setSoundOn] = React.useState(true);
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  // Register state
  const [registerSearch, setRegisterSearch] = React.useState("");
  const [cart, setCart] = React.useState<CartLine[]>([]);
  const [isHknPrice, setIsHknPrice] = React.useState(false);
  const [isReturn, setIsReturn] = React.useState(false);
  const [paymentMethod, setPaymentMethod] = React.useState<"cash" | "venmo">(
    "cash"
  );
  const [cashGiven, setCashGiven] = React.useState("");
  const [orderNote, setOrderNote] = React.useState("");

  // Stock state
  const [stockSearch, setStockSearch] = React.useState("");
  const [stockMode, setStockMode] = React.useState<"add" | "set">("add");
  const [stockStage, setStockStage] = React.useState<StockStageLine[]>([]);
  const [stockNote, setStockNote] = React.useState("");

  // Item modal state (create / edit)
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingItem, setEditingItem] =
    React.useState<DbCafeMenuItemRow | null>(null);
  const [itemName, setItemName] = React.useState("");
  const [itemCategory, setItemCategory] = React.useState("Drinks");
  const [itemPrice, setItemPrice] = React.useState("2.00");
  const [itemHknPrice, setItemHknPrice] = React.useState("");
  const [itemUnitCost, setItemUnitCost] = React.useState("0.00");
  const [itemStartingStock, setItemStartingStock] = React.useState("0");
  const [itemBarcodes, setItemBarcodes] = React.useState("");
  const [itemDesc, setItemDesc] = React.useState("");
  const [itemActive, setItemActive] = React.useState(true);
  const itemModalRef = React.useRef<HTMLDivElement | null>(null);
  const closeItemModal = React.useCallback(() => setModalOpen(false), []);
  useFocusTrap(modalOpen && canManage, itemModalRef, closeItemModal);

  // Log & Analytics state
  const [timeframe, setTimeframe] = React.useState<Timeframe>("today");
  const [txTypeFilter, setTxTypeFilter] = React.useState<
    "all" | DbCafeTransactionType
  >("all");

  // Re-price non-custom cart lines when HKN price toggle changes
  React.useEffect(() => {
    setCart((prev) =>
      prev.map((line) =>
        line.customPrice
          ? line
          : {
              ...line,
              unitPriceCents: getEffectiveUnitPrice(line.item, isHknPrice),
            }
      )
    );
  }, [isHknPrice]);

  const activeItems = React.useMemo(
    () => items.filter((i) => i.is_active),
    [items]
  );

  // Categorized items for Register
  const filteredRegisterGroups = React.useMemo(() => {
    const q = registerSearch.trim().toLowerCase();
    const list = activeItems.filter((item) => {
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.barcodes.some((b) => b.toLowerCase().includes(q))
      );
    });
    const map = new Map<string, DbCafeMenuItemRow[]>();
    for (const item of list) {
      const cat = item.category || "Other";
      const arr = map.get(cat) ?? [];
      arr.push(item);
      map.set(cat, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) => {
      const ia = DB_CAFE_CATEGORIES.indexOf(a);
      const ib = DB_CAFE_CATEGORIES.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [activeItems, registerSearch]);

  const filteredStockItems = React.useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.barcodes.some((b) => b.toLowerCase().includes(q))
    );
  }, [items, stockSearch]);

  function addToCart(item: DbCafeMenuItemRow) {
    playBeep(soundOn);
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.item.id === item.id);
      if (idx >= 0) {
        return prev.map((l, i) =>
          i === idx ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          item,
          quantity: 1,
          unitPriceCents: getEffectiveUnitPrice(item, isHknPrice),
          customPrice: false,
        },
      ];
    });
  }

  function handleRegisterScanEnter(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    const q = registerSearch.trim();
    if (!q) return;
    const match = activeItems.find((item) =>
      item.barcodes.some((b) => b.toLowerCase() === q.toLowerCase())
    );
    if (match) {
      e.preventDefault();
      addToCart(match);
      setRegisterSearch("");
    }
  }

  function updateCartQty(itemId: string, nextQty: number) {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((l) => l.item.id !== itemId));
      return;
    }
    setCart((prev) =>
      prev.map((l) => (l.item.id === itemId ? { ...l, quantity: nextQty } : l))
    );
  }

  function updateCartUnitPrice(itemId: string, dollarsStr: string) {
    const val = Number(dollarsStr);
    if (!Number.isFinite(val) || val < 0) return;
    const cents = Math.round(val * 100);
    setCart((prev) =>
      prev.map((l) =>
        l.item.id === itemId
          ? { ...l, unitPriceCents: cents, customPrice: true }
          : l
      )
    );
  }

  const cartItemCount = cart.reduce((acc, l) => acc + l.quantity, 0);
  const cartSubtotalCents = cart.reduce(
    (acc, l) => acc + l.unitPriceCents * l.quantity,
    0
  );
  const cashGivenCents =
    cashGiven.trim() !== "" && Number.isFinite(Number(cashGiven))
      ? Math.round(Number(cashGiven) * 100)
      : null;
  const changeCents =
    !isReturn && paymentMethod === "cash" && cashGivenCents !== null
      ? cashGivenCents - cartSubtotalCents
      : null;

  function submitOrder() {
    if (cart.length === 0) return;
    startTransition(async () => {
      const res = await recordDbCafeOrderAction({
        items: cart.map((l) => ({
          menu_item_id: l.item.id,
          quantity: l.quantity,
          unit_price_cents: l.unitPriceCents,
        })),
        payment_method: paymentMethod,
        is_return: isReturn,
        is_hkn_price: isHknPrice,
        note: orderNote,
      });
      setBanner(res);
      if (res.ok) {
        setCart([]);
        setCashGiven("");
        setOrderNote("");
        setIsReturn(false);
        router.refresh();
      }
    });
  }

  // Stock staging helpers
  function stageStockItem(item: DbCafeMenuItemRow, defaultAdd = 12) {
    playBeep(soundOn);
    setStockStage((prev) => {
      const existing = prev.find((s) => s.item.id === item.id);
      if (existing) {
        return prev.map((s) =>
          s.item.id === item.id
            ? {
                ...s,
                quantity:
                  stockMode === "add" ? s.quantity + defaultAdd : s.quantity,
              }
            : s
        );
      }
      return [
        ...prev,
        {
          item,
          quantity: stockMode === "add" ? defaultAdd : item.stock_quantity,
        },
      ];
    });
  }

  function handleStockScanEnter(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    const q = stockSearch.trim();
    if (!q) return;
    const match = items.find((item) =>
      item.barcodes.some((b) => b.toLowerCase() === q.toLowerCase())
    );
    if (match) {
      e.preventDefault();
      stageStockItem(match, 1);
      setStockSearch("");
    }
  }

  function submitStockAdjustments() {
    if (stockStage.length === 0) return;
    startTransition(async () => {
      const res = await adjustDbCafeStockAction({
        adjustments: stockStage.map((s) => ({
          menu_item_id: s.item.id,
          quantity: s.quantity,
        })),
        mode: stockMode,
        note: stockNote,
      });
      setBanner(res);
      if (res.ok) {
        setStockStage([]);
        setStockNote("");
        router.refresh();
      }
    });
  }

  function openNewItemModal() {
    setEditingItem(null);
    setItemName("");
    setItemCategory("Drinks");
    setItemPrice("2.00");
    setItemHknPrice("");
    setItemUnitCost("0.00");
    setItemStartingStock("0");
    setItemBarcodes("");
    setItemDesc("");
    setItemActive(true);
    setModalOpen(true);
  }

  function openEditItemModal(item: DbCafeMenuItemRow) {
    setEditingItem(item);
    setItemName(item.name);
    setItemCategory(item.category || "Snacks");
    setItemPrice((item.price_cents / 100).toFixed(2));
    setItemHknPrice(
      item.hkn_price_cents !== null
        ? (item.hkn_price_cents / 100).toFixed(2)
        : ""
    );
    setItemUnitCost((item.unit_cost_cents / 100).toFixed(2));
    setItemStartingStock(String(item.stock_quantity));
    setItemBarcodes(item.barcodes.join(", "));
    setItemDesc(item.description);
    setItemActive(item.is_active);
    setModalOpen(true);
  }

  function handleSaveItemModal(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await savePosMenuItemAction({
        id: editingItem?.id,
        name: itemName,
        category: itemCategory,
        price_dollars: itemPrice,
        hkn_price_dollars: itemHknPrice,
        unit_cost_dollars: itemUnitCost,
        starting_stock: editingItem ? undefined : itemStartingStock,
        barcodes_raw: itemBarcodes,
        description: itemDesc,
        is_active: itemActive,
      });
      setBanner(res);
      if (res.ok) {
        setModalOpen(false);
        router.refresh();
      }
    });
  }

  function handleVoidTx(tx: DbCafeTransactionRow) {
    if (
      !window.confirm(
        `Void ${tx.transaction_type} of ${Math.abs(tx.quantity)}× ${tx.item_name} (${formatPriceCents(tx.total_cents)})? Inventory will be restored.`
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await voidDbCafeTransactionAction(tx.id);
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  // Analytics calculations
  const timeframeStartMs = React.useMemo(() => {
    const now = new Date();
    if (timeframe === "today") {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return start.getTime();
    }
    if (timeframe === "7d") return Date.now() - 7 * 24 * 60 * 60 * 1000;
    if (timeframe === "30d") return Date.now() - 30 * 24 * 60 * 60 * 1000;
    return 0;
  }, [timeframe]);

  const timeframeTransactions = React.useMemo(() => {
    return transactions.filter((tx) => {
      const t = new Date(tx.created_at).getTime();
      return t >= timeframeStartMs;
    });
  }, [transactions, timeframeStartMs]);

  const kpis = React.useMemo(() => {
    let totalRevenueCents = 0;
    let cashCents = 0;
    let venmoCents = 0;
    let itemsSold = 0;
    let cogsCents = 0;

    for (const tx of timeframeTransactions) {
      if (
        tx.transaction_type === "sale" ||
        tx.transaction_type === "return" ||
        tx.transaction_type === "void"
      ) {
        totalRevenueCents += tx.total_cents;
        if (tx.payment_method === "cash") cashCents += tx.total_cents;
        if (tx.payment_method === "venmo") venmoCents += tx.total_cents;
        itemsSold += tx.quantity;
        cogsCents += tx.unit_cost_cents * tx.quantity;
      }
    }

    return {
      totalRevenueCents,
      cashCents,
      venmoCents,
      itemsSold,
      profitCents: totalRevenueCents - cogsCents,
    };
  }, [timeframeTransactions]);

  const visibleTransactions = React.useMemo(() => {
    if (txTypeFilter === "all") return timeframeTransactions;
    return timeframeTransactions.filter(
      (tx) => tx.transaction_type === txTypeFilter
    );
  }, [timeframeTransactions, txTypeFilter]);

  function exportCsv() {
    const headers = [
      "Timestamp",
      "Type",
      "Item",
      "Qty",
      "Unit Price",
      "Total",
      "Payment",
      "Price Tier",
      "Recorded By",
      "Note",
      "Voided",
    ];
    const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = visibleTransactions.map((tx) => [
      tx.created_at,
      tx.transaction_type,
      tx.item_name,
      String(tx.quantity),
      (tx.unit_price_cents / 100).toFixed(2),
      (tx.total_cents / 100).toFixed(2),
      tx.payment_method,
      tx.price_tier,
      tx.recorded_by_name,
      tx.note,
      tx.voided_at ? "yes" : "no",
    ]);
    const csv = [headers, ...rows].map((r) => r.map(escape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `db-cafe-log-${timeframe}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* POS Top Navigation & Controls */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 border-b pb-3"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <div
          role="tablist"
          aria-label="dB Cafe POS Views"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "register"}
            onClick={() => setActiveTab("register")}
            className="inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 font-ui text-xs font-bold uppercase tracking-wider"
            style={{
              borderColor:
                activeTab === "register" ? "var(--brand-gold)" : "transparent",
              color:
                activeTab === "register"
                  ? "var(--text-primary)"
                  : "var(--text-muted)",
            }}
          >
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            <span>Register</span>
          </button>

          {canManage && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "stock"}
              onClick={() => setActiveTab("stock")}
              className="inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 font-ui text-xs font-bold uppercase tracking-wider"
              style={{
                borderColor:
                  activeTab === "stock" ? "var(--brand-gold)" : "transparent",
                color:
                  activeTab === "stock"
                    ? "var(--text-primary)"
                    : "var(--text-muted)",
              }}
            >
              <Package className="h-4 w-4" aria-hidden="true" />
              <span>Stock &amp; Inventory</span>
            </button>
          )}

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "log"}
            onClick={() => setActiveTab("log")}
            className="inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 font-ui text-xs font-bold uppercase tracking-wider"
            style={{
              borderColor:
                activeTab === "log" ? "var(--brand-gold)" : "transparent",
              color:
                activeTab === "log"
                  ? "var(--text-primary)"
                  : "var(--text-muted)",
            }}
          >
            <Receipt className="h-4 w-4" aria-hidden="true" />
            <span>Log &amp; Revenue</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="border px-2.5 py-2 font-tech text-xs uppercase"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-secondary)",
            }}
          >
            {operatorName} · {accessLabel}
          </span>
          <button
            type="button"
            onClick={() => setSoundOn((prev) => !prev)}
            className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-semibold uppercase"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            {soundOn ? (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{soundOn ? "Sound On" : "Muted"}</span>
          </button>
          <button
            type="button"
            onClick={() => router.refresh()}
            className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-semibold uppercase"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Status Banner */}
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

      {/* ================================================================== */}
      {/* TAB 1: REGISTER (POS)                                              */}
      {/* ================================================================== */}
      {activeTab === "register" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Item Catalog */}
          <div className="space-y-6 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={registerSearch}
                onChange={(e) => setRegisterSearch(e.target.value)}
                onKeyDown={handleRegisterScanEnter}
                placeholder="Scan barcode or filter items..."
                aria-label="Scan barcode or filter items"
                className="min-h-[44px] flex-1 border px-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              />
            </div>

            {filteredRegisterGroups.length === 0 ? (
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                No matching active items.
              </p>
            ) : (
              <div className="space-y-6">
                {filteredRegisterGroups.map(([category, groupItems]) => (
                  <div key={category} className="space-y-2.5">
                    <h2
                      className="border-b pb-1.5 font-tech text-xs font-bold uppercase tracking-widest"
                      style={{
                        borderColor: "var(--border-rule)",
                        color: "var(--brand-ieee-blue)",
                      }}
                    >
                      {category}
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {groupItems.map((item) => {
                        const displayPrice = getEffectiveUnitPrice(
                          item,
                          isHknPrice
                        );
                        const isOut = item.stock_quantity <= 0;
                        const isLow =
                          item.stock_quantity > 0 && item.stock_quantity <= 5;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => addToCart(item)}
                            className="flex min-h-[96px] flex-col justify-between border p-3.5 text-left transition-colors hover:border-[#00629B]"
                            style={{
                              borderColor: "var(--border-rule)",
                              backgroundColor: "var(--bg-canvas)",
                              borderTop: isOut
                                ? "3px solid var(--brand-scarlet)"
                                : "3px solid #002855",
                            }}
                          >
                            <div className="space-y-1">
                              <div className="font-ui text-sm font-bold leading-snug">
                                {item.name}
                              </div>
                              <div className="flex flex-wrap items-baseline gap-2">
                                <span
                                  className="font-tech text-base font-bold tabular-nums"
                                  style={{ color: "var(--brand-ieee-blue)" }}
                                >
                                  {formatPriceCents(displayPrice)}
                                </span>
                                {item.hkn_price_cents !== null && (
                                  <span
                                    className="font-tech text-xs tabular-nums"
                                    style={{ color: "var(--text-muted)" }}
                                  >
                                    {isHknPrice
                                      ? `Reg ${formatPriceCents(item.price_cents)}`
                                      : `IEEE-HKN ${formatPriceCents(item.hkn_price_cents)}`}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="mt-2 flex items-center justify-between text-xs font-tech tabular-nums">
                              <span
                                style={{
                                  color: isOut
                                    ? "var(--brand-scarlet)"
                                    : isLow
                                      ? "var(--status-pending)"
                                      : "var(--text-muted)",
                                  fontWeight: isOut || isLow ? 700 : 400,
                                }}
                              >
                                {isOut
                                  ? "Out (0)"
                                  : `${item.stock_quantity} in stock`}
                              </span>
                              <span
                                className="uppercase"
                                style={{ color: "var(--brand-ieee-blue)" }}
                              >
                                + Add
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Order Sidebar */}
          <aside
            aria-label="Current order"
            className="lg:col-span-4"
          >
            <div
              className="sticky top-20 border p-5 space-y-5"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
                borderTop: isReturn
                  ? "3px solid var(--brand-scarlet)"
                  : "3px solid #FFC72C",
              }}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl">
                  {isReturn ? "Return" : "Order"}{" "}
                  {cartItemCount > 0 ? `(${cartItemCount})` : ""}
                </h2>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="inline-flex min-h-[44px] items-center px-2 font-tech text-xs font-bold uppercase underline"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Clear
                  </button>
                )}
              </div>

              {cart.length === 0 ? (
                <p
                  className="border border-dashed p-4 text-center text-xs"
                  style={{
                    borderColor: "var(--border-rule)",
                    color: "var(--text-muted)",
                  }}
                >
                  Scan an item barcode or click any item on the left to start an
                  order.
                </p>
              ) : (
                <div
                  className="divide-y border-y"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  {cart.map((line) => {
                    const lineTotal =
                      (isReturn ? -1 : 1) * line.unitPriceCents * line.quantity;
                    return (
                      <div
                        key={line.item.id}
                        className="py-3 space-y-2"
                        style={{ borderColor: "var(--border-rule)" }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-ui text-sm font-bold leading-snug">
                            {line.item.name}
                            {line.customPrice && (
                              <span
                                className="ml-1.5 font-tech text-xs uppercase"
                                style={{ color: "var(--status-pending)" }}
                              >
                                (Custom)
                              </span>
                            )}
                          </span>
                          <span className="font-tech text-sm font-bold tabular-nums shrink-0">
                            {formatPriceCents(lineTotal)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1.5 text-xs">
                            <span
                              className="font-tech text-xs"
                              style={{ color: "var(--text-muted)" }}
                            >
                              Unit $
                            </span>
                            <input
                              type="number"
                              step="0.25"
                              min="0"
                              aria-label={`Unit price for ${line.item.name}`}
                              value={(line.unitPriceCents / 100).toFixed(2)}
                              onChange={(e) =>
                                updateCartUnitPrice(
                                  line.item.id,
                                  e.target.value
                                )
                              }
                              className="min-h-[44px] w-20 border px-2 font-tech text-xs tabular-nums"
                              style={{
                                backgroundColor: "var(--bg-canvas)",
                                borderColor: "var(--border-rule)",
                              }}
                            />
                          </label>

                          <div className="inline-flex items-center border" style={{ borderColor: "var(--border-rule)" }}>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(line.item.id, line.quantity - 1)
                              }
                              aria-label={`Decrease ${line.item.name} quantity`}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center font-tech text-sm font-bold hover:bg-[var(--bg-canvas)]"
                            >
                              −
                            </button>
                            <span className="min-w-[32px] text-center font-tech text-xs font-bold tabular-nums">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(line.item.id, line.quantity + 1)
                              }
                              aria-label={`Increase ${line.item.name} quantity`}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center font-tech text-sm font-bold hover:bg-[var(--bg-canvas)]"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Pricing & Mode Toggles */}
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
                <label className="inline-flex min-h-[44px] items-center gap-2 font-ui font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isHknPrice}
                    onChange={(e) => setIsHknPrice(e.target.checked)}
                    className="h-4 w-4"
                  />
                  <span>IEEE-HKN Member Price</span>
                </label>

                <label className="inline-flex min-h-[44px] items-center gap-2 font-ui font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isReturn}
                    onChange={(e) => setIsReturn(e.target.checked)}
                    className="h-4 w-4"
                  />
                  <span>Return / Refund</span>
                </label>
              </div>

              {/* Payment Method */}
              <div className="space-y-2.5">
                <div
                  className="font-tech text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  Payment Method
                </div>
                <div
                  role="group"
                  aria-label="Payment method"
                  className="grid grid-cols-2 gap-2"
                >
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("cash")}
                    className="min-h-[44px] border font-ui text-xs font-bold uppercase tracking-wider"
                    style={{
                      borderColor:
                        paymentMethod === "cash"
                          ? "#002855"
                          : "var(--border-rule)",
                      backgroundColor:
                        paymentMethod === "cash"
                          ? "#002855"
                          : "var(--bg-canvas)",
                      color:
                        paymentMethod === "cash"
                          ? "#FFFFFF"
                          : "var(--text-primary)",
                    }}
                  >
                    Cash
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("venmo")}
                    className="min-h-[44px] border font-ui text-xs font-bold uppercase tracking-wider"
                    style={{
                      borderColor:
                        paymentMethod === "venmo"
                          ? "#00629B"
                          : "var(--border-rule)",
                      backgroundColor:
                        paymentMethod === "venmo"
                          ? "#00629B"
                          : "var(--bg-canvas)",
                      color:
                        paymentMethod === "venmo"
                          ? "#FFFFFF"
                          : "var(--text-primary)",
                    }}
                  >
                    Venmo
                  </button>
                </div>

                {paymentMethod === "cash" && !isReturn && (
                  <div
                    className="border p-3 space-y-2"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <label className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className="font-tech uppercase"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Cash Given ($)
                      </span>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        value={cashGiven}
                        onChange={(e) => setCashGiven(e.target.value)}
                        placeholder="0.00"
                        className="min-h-[44px] w-24 border px-2 text-right font-tech text-sm tabular-nums"
                        style={{
                          borderColor: "var(--border-rule)",
                          backgroundColor: "var(--bg-surface)",
                        }}
                      />
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setCashGiven((cartSubtotalCents / 100).toFixed(2))
                        }
                        className="min-h-[44px] min-w-[44px] border px-2.5 font-tech text-xs font-bold uppercase hover:bg-[var(--bg-surface)]"
                        style={{
                          borderColor: "var(--brand-gold)",
                          color: "var(--brand-gold-ink)",
                        }}
                      >
                        Exact
                      </button>
                      {[1, 2, 5, 10, 20].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setCashGiven(String(amt))}
                          className="min-h-[44px] min-w-[44px] border px-2.5 font-tech text-xs font-bold tabular-nums hover:bg-[var(--bg-surface)]"
                          style={{ borderColor: "var(--border-rule)" }}
                        >
                          ${amt}
                        </button>
                      ))}
                    </div>
                    {changeCents !== null && (
                      <div className="flex items-center justify-between font-tech text-xs font-bold tabular-nums">
                        <span>{changeCents >= 0 ? "Change Due" : "Short"}</span>
                        <span
                          style={{
                            color:
                              changeCents >= 0
                                ? "var(--status-approved)"
                                : "var(--brand-scarlet)",
                          }}
                        >
                          {formatPriceCents(Math.abs(changeCents))}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {paymentMethod === "venmo" && (
                  <div
                    className="border px-3 py-2.5 text-xs space-y-0.5"
                    style={{
                      borderColor: "var(--brand-ieee-blue)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <div
                      className="font-tech text-xs uppercase"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Venmo Handle
                    </div>
                    <div
                      className="font-tech text-sm font-bold"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      {DB_CAFE_VENMO_HANDLE}
                    </div>
                  </div>
                )}
              </div>

              <input
                type="text"
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="Optional note (e.g., customer name, event)..."
                aria-label="Order note"
                className="min-h-[44px] w-full border px-3 text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              />

              <button
                type="button"
                disabled={isPending || cart.length === 0}
                onClick={submitOrder}
                className="min-h-[48px] w-full font-ui text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:opacity-45"
                style={{
                  backgroundColor: isReturn ? "#BA0C2F" : "#002855",
                }}
              >
                {isPending
                  ? "Recording..."
                  : isReturn
                    ? `Refund ${formatPriceCents(cartSubtotalCents)}`
                    : `Charge ${formatPriceCents(cartSubtotalCents)}`}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 2: STOCK & INVENTORY (MANAGERS ONLY)                           */}
      {/* ================================================================== */}
      {activeTab === "stock" && canManage && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              value={stockSearch}
              onChange={(e) => setStockSearch(e.target.value)}
              onKeyDown={handleStockScanEnter}
              placeholder="Scan barcode to restock or filter inventory..."
              aria-label="Scan barcode to restock or filter inventory"
              className="min-h-[44px] flex-1 border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            />
            <button
              type="button"
              onClick={openNewItemModal}
              className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Item</span>
            </button>
          </div>

          {/* Inline Stock Staging Panel */}
          {stockStage.length > 0 && (
            <div
              className="border p-5 space-y-4"
              style={{
                borderColor: "var(--brand-ieee-blue)",
                backgroundColor: "var(--bg-surface)",
                borderTop: "3px solid #00629B",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h3 className="font-editorial text-xl">
                    {stockMode === "add" ? "Add Stock" : "Set Stock Count"}
                  </h3>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    Stage multiple items from a Costco/restock run and save them
                    together.
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Stock update mode"
                  className="inline-flex border"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <button
                    type="button"
                    onClick={() => setStockMode("add")}
                    className="min-h-[44px] px-3.5 font-tech text-xs font-bold uppercase"
                    style={{
                      backgroundColor:
                        stockMode === "add" ? "#002855" : "var(--bg-canvas)",
                      color:
                        stockMode === "add" ? "#FFFFFF" : "var(--text-primary)",
                    }}
                  >
                    Add Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockMode("set")}
                    className="min-h-[44px] px-3.5 font-tech text-xs font-bold uppercase"
                    style={{
                      backgroundColor:
                        stockMode === "set" ? "#002855" : "var(--bg-canvas)",
                      color:
                        stockMode === "set" ? "#FFFFFF" : "var(--text-primary)",
                    }}
                  >
                    Set Count
                  </button>
                </div>
              </div>

              <div
                className="divide-y border"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                {stockStage.map((entry) => {
                  const nextStock =
                    stockMode === "add"
                      ? entry.item.stock_quantity + entry.quantity
                      : entry.quantity;
                  return (
                    <div
                      key={entry.item.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3"
                    >
                      <div>
                        <div className="font-ui text-sm font-bold">
                          {entry.item.name}
                        </div>
                        <div
                          className="font-tech text-xs tabular-nums"
                          style={{ color: "var(--brand-ieee-blue)" }}
                        >
                          {entry.item.stock_quantity} → {nextStock}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {stockMode === "add" &&
                          [12, 24, 54].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                setStockStage((prev) =>
                                  prev.map((s) =>
                                    s.item.id === entry.item.id
                                      ? { ...s, quantity: s.quantity + preset }
                                      : s
                                  )
                                )
                              }
                              className="min-h-[44px] min-w-[44px] border px-2.5 font-tech text-xs font-bold tabular-nums hover:bg-[var(--bg-surface)]"
                              style={{ borderColor: "var(--border-rule)" }}
                            >
                              +{preset}
                            </button>
                          ))}

                        <input
                          type="number"
                          min="0"
                          value={entry.quantity}
                          onChange={(e) => {
                            const val = Math.max(
                              0,
                              Math.floor(Number(e.target.value) || 0)
                            );
                            setStockStage((prev) =>
                              prev.map((s) =>
                                s.item.id === entry.item.id
                                  ? { ...s, quantity: val }
                                  : s
                              )
                            );
                          }}
                          className="min-h-[44px] w-20 border px-2 text-center font-tech text-sm tabular-nums"
                          style={{
                            borderColor: "var(--border-rule)",
                            backgroundColor: "var(--bg-surface)",
                          }}
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setStockStage((prev) =>
                              prev.filter((s) => s.item.id !== entry.item.id)
                            )
                          }
                          className="inline-flex min-h-[44px] items-center px-2 font-tech text-xs uppercase underline"
                          style={{ color: "var(--brand-scarlet)" }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={stockNote}
                  onChange={(e) => setStockNote(e.target.value)}
                  placeholder="Note (e.g., Costco run, semester audit)..."
                  className="min-h-[44px] flex-1 border px-3 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setStockStage([])}
                  className="min-h-[44px] border px-4 font-ui text-xs font-bold uppercase tracking-wider"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  Clear
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={submitStockAdjustments}
                  className="min-h-[44px] bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                >
                  {isPending ? "Saving..." : "Save Stock"}
                </button>
              </div>
            </div>
          )}

          {/* Inventory Table (Desktop) */}
          <div
            role="region"
            aria-label="dB Cafe inventory table"
            tabIndex={0}
            className="hidden md:block overflow-x-auto border"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <table className="w-full text-left text-sm">
              <thead
                className="border-b font-tech text-xs uppercase tracking-wider"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-muted)",
                }}
              >
                <tr>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Unit Cost</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Sold</th>
                  <th className="px-4 py-3">Barcodes</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody
                className="divide-y"
                style={{ borderColor: "var(--border-rule)" }}
              >
                {filteredStockItems.map((item) => {
                  const isOut = item.stock_quantity <= 0;
                  const isLow = item.stock_quantity > 0 && item.stock_quantity <= 5;
                  return (
                    <tr
                      key={item.id}
                      style={{
                        opacity: item.is_active ? 1 : 0.55,
                      }}
                    >
                      <td className="px-4 py-3">
                        <div className="font-ui font-bold">{item.name}</div>
                        {!item.is_active && (
                          <span className="font-tech text-xs uppercase text-[var(--text-muted)]">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">{item.category}</td>
                      <td className="px-4 py-3 font-tech text-xs tabular-nums">
                        <span className="font-bold">
                          {formatPriceCents(item.price_cents)}
                        </span>
                        {item.hkn_price_cents !== null && (
                          <span
                            className="ml-1.5"
                            style={{ color: "var(--brand-ieee-blue)" }}
                          >
                            / {formatPriceCents(item.hkn_price_cents)} IEEE-HKN
                          </span>
                        )}
                      </td>
                      <td
                        className="px-4 py-3 font-tech text-xs tabular-nums"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {formatPriceCents(item.unit_cost_cents)}
                      </td>
                      <td className="px-4 py-3 font-tech text-xs font-bold tabular-nums">
                        <span
                          className="inline-flex items-center gap-1.5 border px-2 py-0.5"
                          style={{
                            borderColor: isOut
                              ? "var(--brand-scarlet)"
                              : isLow
                                ? "var(--brand-gold)"
                                : "var(--border-rule)",
                            color: isOut
                              ? "var(--brand-scarlet)"
                              : isLow
                                ? "var(--brand-gold-ink)"
                                : "var(--text-primary)",
                          }}
                        >
                          <span>{item.stock_quantity}</span>
                          {isLow && (
                            <span className="text-xs uppercase">Low</span>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-tech text-xs tabular-nums">
                        {item.total_sold}
                      </td>
                      <td
                        className="px-4 py-3 font-tech text-xs tabular-nums max-w-[160px] truncate"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {item.barcodes.length > 0
                          ? item.barcodes.join(", ")
                          : "None"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => stageStockItem(item, 12)}
                            className="min-h-[44px] min-w-[44px] border px-2.5 font-tech text-xs font-bold uppercase tabular-nums hover:bg-[var(--bg-surface)]"
                            style={{
                              borderColor: "var(--brand-ieee-blue)",
                              color: "var(--brand-ieee-blue)",
                            }}
                          >
                            +12
                          </button>
                          <button
                            type="button"
                            onClick={() => stageStockItem(item, 24)}
                            className="min-h-[44px] min-w-[44px] border px-2.5 font-tech text-xs font-bold uppercase tabular-nums hover:bg-[var(--bg-surface)]"
                            style={{
                              borderColor: "var(--brand-gold)",
                              color: "var(--brand-gold-ink)",
                            }}
                          >
                            +24
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditItemModal(item)}
                            className="inline-flex min-h-[44px] items-center gap-1 border px-2.5 font-tech text-xs uppercase hover:bg-[var(--bg-surface)]"
                            style={{ borderColor: "var(--border-rule)" }}
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Inventory Stacked Rows (Mobile) */}
          <div
            className="md:hidden divide-y border"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {filteredStockItems.map((item) => {
              const isOut = item.stock_quantity <= 0;
              const isLow = item.stock_quantity > 0 && item.stock_quantity <= 5;
              return (
                <div
                  key={item.id}
                  className="p-4 space-y-3"
                  style={{ opacity: item.is_active ? 1 : 0.55 }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-ui text-sm font-bold leading-snug">
                        {item.name}
                      </div>
                      <div
                        className="font-tech text-xs uppercase"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {item.category}
                        {!item.is_active ? " · Inactive" : ""}
                      </div>
                    </div>
                    <span
                      className="inline-flex shrink-0 items-center gap-1.5 border px-2 py-0.5 font-tech text-xs font-bold tabular-nums"
                      style={{
                        borderColor: isOut
                          ? "var(--brand-scarlet)"
                          : isLow
                            ? "var(--brand-gold)"
                            : "var(--border-rule)",
                        color: isOut
                          ? "var(--brand-scarlet)"
                          : isLow
                            ? "var(--brand-gold-ink)"
                            : "var(--text-primary)",
                      }}
                    >
                      <span>{item.stock_quantity}</span>
                      {isLow && <span className="uppercase">Low</span>}
                    </span>
                  </div>

                  <dl className="grid grid-cols-3 gap-2 font-tech text-xs tabular-nums">
                    <div>
                      <dt style={{ color: "var(--text-muted)" }}>Price</dt>
                      <dd className="font-bold">
                        {formatPriceCents(item.price_cents)}
                        {item.hkn_price_cents !== null && (
                          <div
                            className="font-normal"
                            style={{ color: "var(--brand-ieee-blue)" }}
                          >
                            {formatPriceCents(item.hkn_price_cents)} IEEE-HKN
                          </div>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt style={{ color: "var(--text-muted)" }}>Cost</dt>
                      <dd>{formatPriceCents(item.unit_cost_cents)}</dd>
                    </div>
                    <div>
                      <dt style={{ color: "var(--text-muted)" }}>Sold</dt>
                      <dd>{item.total_sold}</dd>
                    </div>
                  </dl>

                  {item.barcodes.length > 0 && (
                    <div
                      className="truncate font-tech text-xs tabular-nums"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Barcodes: {item.barcodes.join(", ")}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => stageStockItem(item, 12)}
                      className="min-h-[44px] min-w-[44px] flex-1 border px-3 font-tech text-xs font-bold uppercase tabular-nums hover:bg-[var(--bg-surface)]"
                      style={{
                        borderColor: "var(--brand-ieee-blue)",
                        color: "var(--brand-ieee-blue)",
                      }}
                    >
                      +12
                    </button>
                    <button
                      type="button"
                      onClick={() => stageStockItem(item, 24)}
                      className="min-h-[44px] min-w-[44px] flex-1 border px-3 font-tech text-xs font-bold uppercase tabular-nums hover:bg-[var(--bg-surface)]"
                      style={{
                        borderColor: "var(--brand-gold)",
                        color: "var(--brand-gold-ink)",
                      }}
                    >
                      +24
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditItemModal(item)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 border px-3 font-tech text-xs uppercase hover:bg-[var(--bg-surface)]"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 3: LOG & REVENUE ANALYTICS                                     */}
      {/* ================================================================== */}
      {activeTab === "log" && (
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
              <div className="relative">
                <select
                  value={txTypeFilter}
                  onChange={(e) =>
                    setTxTypeFilter(
                      e.target.value as "all" | DbCafeTransactionType
                    )
                  }
                  aria-label="Filter activity type"
                  className="min-h-[44px] appearance-none border pl-3 pr-10 font-tech text-xs uppercase"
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
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>

              <button
                type="button"
                onClick={exportCsv}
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

          {/* Activity Ledger Table (Desktop) */}
          <div
            role="region"
            aria-label="dB Cafe activity ledger"
            tabIndex={0}
            className="hidden md:block overflow-x-auto border"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <table className="w-full text-left text-xs">
              <thead
                className="border-b font-tech text-xs uppercase tracking-wider"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-muted)",
                }}
              >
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
              <tbody
                className="divide-y"
                style={{ borderColor: "var(--border-rule)" }}
              >
                {visibleTransactions.length === 0 ? (
                  <tr>
                    <td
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
                      <tr
                        key={tx.id}
                        style={{ opacity: tx.voided_at ? 0.55 : 1 }}
                      >
                        <td className="px-3 py-2.5 whitespace-nowrap font-tech tabular-nums">
                          {formatTxTime(tx.created_at)}
                        </td>
                        <td className="px-3 py-2.5 font-tech uppercase font-bold">
                          {tx.transaction_type}
                        </td>
                        <td className="px-3 py-2.5 font-ui font-semibold">
                          {tx.item_name}
                        </td>
                        <td className="px-3 py-2.5 font-tech tabular-nums">
                          {tx.quantity > 0 ? `+${tx.quantity}` : tx.quantity}
                        </td>
                        <td className="px-3 py-2.5 font-tech font-bold tabular-nums">
                          {tx.total_cents !== 0
                            ? formatPriceCents(tx.total_cents)
                            : "—"}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {paymentDisplay}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="font-semibold">
                            {tx.recorded_by_name}
                          </span>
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
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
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
                                onClick={() => handleVoidTx(tx)}
                                className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-bold uppercase hover:bg-[var(--bg-surface)]"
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
            </table>
          </div>

          {/* Activity Ledger Stacked Rows (Mobile) */}
          <div
            className="md:hidden divide-y border"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {visibleTransactions.length === 0 ? (
              <div
                className="px-4 py-6 text-center text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                No transactions recorded for this timeframe.
              </div>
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
                  <div
                    key={tx.id}
                    className="p-4 space-y-2 text-xs"
                    style={{ opacity: tx.voided_at ? 0.55 : 1 }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-ui text-sm font-bold leading-snug">
                          {tx.item_name}
                        </div>
                        <div
                          className="font-tech uppercase tabular-nums"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {tx.transaction_type} · {formatTxTime(tx.created_at)}
                        </div>
                      </div>
                      <div className="text-right font-tech tabular-nums shrink-0">
                        <div className="font-bold">
                          {tx.total_cents !== 0
                            ? formatPriceCents(tx.total_cents)
                            : "—"}
                        </div>
                        <div style={{ color: "var(--text-muted)" }}>
                          Qty {tx.quantity > 0 ? `+${tx.quantity}` : tx.quantity}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex flex-wrap items-center justify-between gap-2"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <span>
                        <strong style={{ color: "var(--text-primary)" }}>
                          {tx.recorded_by_name}
                        </strong>
                        {paymentDisplay !== "—" ? ` · ${paymentDisplay}` : ""}
                      </span>
                      {tx.voided_at && (
                        <span
                          className="font-tech font-bold uppercase"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Voided
                        </span>
                      )}
                    </div>

                    {tx.note && (
                      <div style={{ color: "var(--text-secondary)" }}>
                        Note: {tx.note}
                      </div>
                    )}

                    {canVoid && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleVoidTx(tx)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 border px-3 font-tech text-xs font-bold uppercase hover:bg-[var(--bg-surface)]"
                        style={{
                          borderColor: "var(--brand-scarlet)",
                          color: "var(--brand-scarlet)",
                        }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Undo Transaction</span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* NEW / EDIT ITEM MODAL                                              */}
      {/* ================================================================== */}
      {modalOpen && canManage && (
        <div
          ref={itemModalRef}
          role="dialog"
          aria-modal="true"
          aria-label={editingItem ? "Edit dB Cafe Item" : "New dB Cafe Item"}
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto border p-6 space-y-5"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
              borderTop: "3px solid #FFC72C",
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl">
                {editingItem ? `Edit ${editingItem.name}` : "New Inventory Item"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="inline-flex h-11 w-11 items-center justify-center border"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveItemModal} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1 sm:col-span-2">
                  <label
                    htmlFor="pos-item-name"
                    className="block font-tech text-xs font-bold uppercase"
                  >
                    Item Name *
                  </label>
                  <input
                    id="pos-item-name"
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    className="min-h-[44px] w-full border px-3 text-sm"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="pos-item-category"
                    className="block font-tech text-xs font-bold uppercase"
                  >
                    Category
                  </label>
                  <div className="relative">
                    <select
                      id="pos-item-category"
                      value={itemCategory}
                      onChange={(e) => setItemCategory(e.target.value)}
                      className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                      style={{
                        borderColor: "var(--border-rule)",
                        backgroundColor: "var(--bg-surface)",
                      }}
                    >
                      {DB_CAFE_CATEGORIES.map((c) => (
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
                    htmlFor="pos-item-price"
                    className="block font-tech text-xs font-bold uppercase"
                  >
                    Regular Price ($) *
                  </label>
                  <input
                    id="pos-item-price"
                    type="number"
                    step="0.05"
                    min="0"
                    required
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    className="min-h-[44px] w-full border px-3 text-sm font-tech"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="pos-item-hkn-price"
                    className="block font-tech text-xs font-bold uppercase"
                  >
                    IEEE-HKN Member Price ($)
                  </label>
                  <input
                    id="pos-item-hkn-price"
                    type="number"
                    step="0.05"
                    min="0"
                    value={itemHknPrice}
                    onChange={(e) => setItemHknPrice(e.target.value)}
                    placeholder="Same as regular"
                    className="min-h-[44px] w-full border px-3 text-sm font-tech"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="pos-item-unit-cost"
                    className="block font-tech text-xs font-bold uppercase"
                  >
                    Unit Cost ($)
                  </label>
                  <input
                    id="pos-item-unit-cost"
                    type="number"
                    step="0.01"
                    min="0"
                    value={itemUnitCost}
                    onChange={(e) => setItemUnitCost(e.target.value)}
                    className="min-h-[44px] w-full border px-3 text-sm font-tech"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  />
                </div>

                {!editingItem && (
                  <div className="space-y-1 sm:col-span-2">
                    <label
                      htmlFor="pos-item-starting-stock"
                      className="block font-tech text-xs font-bold uppercase"
                    >
                      Starting Stock
                    </label>
                    <input
                      id="pos-item-starting-stock"
                      type="number"
                      min="0"
                      value={itemStartingStock}
                      onChange={(e) => setItemStartingStock(e.target.value)}
                      className="min-h-[44px] w-full border px-3 text-sm font-tech"
                      style={{
                        borderColor: "var(--border-rule)",
                        backgroundColor: "var(--bg-surface)",
                      }}
                    />
                  </div>
                )}

                <div className="space-y-1 sm:col-span-2">
                  <label
                    htmlFor="pos-item-barcodes"
                    className="block font-tech text-xs font-bold uppercase"
                  >
                    Barcodes (comma-separated)
                  </label>
                  <textarea
                    id="pos-item-barcodes"
                    rows={2}
                    value={itemBarcodes}
                    onChange={(e) => setItemBarcodes(e.target.value)}
                    placeholder="e.g., 012000001234, 049000042566"
                    className="w-full border p-2.5 font-tech text-xs"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label
                    htmlFor="pos-item-desc"
                    className="block font-tech text-xs font-bold uppercase"
                  >
                    Public Menu Description
                  </label>
                  <input
                    id="pos-item-desc"
                    type="text"
                    value={itemDesc}
                    onChange={(e) => setItemDesc(e.target.value)}
                    placeholder="Short description shown on /db-cafe"
                    className="min-h-[44px] w-full border px-3 text-sm"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  />
                </div>
              </div>

              <label
                htmlFor="pos-item-active"
                className="inline-flex min-h-[44px] items-center gap-2 text-xs font-ui font-semibold"
              >
                <input
                  id="pos-item-active"
                  type="checkbox"
                  checked={itemActive}
                  onChange={(e) => setItemActive(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Active (shown on public menu &amp; register)</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] border px-4 font-ui text-xs font-bold uppercase tracking-wider"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="min-h-[44px] bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                >
                  {isPending ? "Saving..." : "Save Item"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
