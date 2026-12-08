export interface DbCafeHourRow {
  id: string;
  day_label: string;
  hours_text: string;
  notes: string;
  sort_order: number;
  is_active: boolean;
}

export interface DbCafeMenuItemRow {
  id: string;
  name: string;
  category: string;
  price_cents: number;
  hkn_price_cents: number | null;
  unit_cost_cents: number;
  stock_quantity: number;
  total_sold: number;
  barcodes: string[];
  description: string;
  in_stock: boolean;
  is_active: boolean;
  sort_order: number;
}

export type DbCafeTransactionType =
  | "sale"
  | "return"
  | "restock"
  | "adjustment"
  | "void";

export type DbCafePaymentMethod = "cash" | "venmo" | "none";

export type DbCafePriceTier = "standard" | "hkn" | "custom" | "none";

export interface DbCafeTransactionRow {
  id: string;
  order_group_id: string | null;
  transaction_type: DbCafeTransactionType;
  menu_item_id: string | null;
  item_name: string;
  quantity: number;
  unit_price_cents: number;
  unit_cost_cents: number;
  total_cents: number;
  payment_method: DbCafePaymentMethod;
  price_tier: DbCafePriceTier;
  note: string;
  recorded_by: string | null;
  recorded_by_name: string;
  voided_at: string | null;
  voided_by: string | null;
  void_of_transaction_id: string | null;
  created_at: string;
}

export const DB_CAFE_VENMO_HANDLE = "@HKN-BE";

export const DB_CAFE_CATEGORIES: readonly string[] = [
  "Drinks",
  "Hot Food",
  "Snacks",
  "Coffee & Tea",
  "Cold Drinks",
  "Meals",
  "Other",
];

export function formatPriceCents(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.round(cents) : 0;
  const sign = safe < 0 ? "-" : "";
  return `${sign}$${(Math.abs(safe) / 100).toFixed(2)}`;
}

export function parseBarcodes(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,;\n]+/)) {
    const cleaned = part.trim();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
  }
  return result;
}
