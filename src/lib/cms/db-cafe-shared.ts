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
  description: string;
  in_stock: boolean;
  is_active: boolean;
  sort_order: number;
}

export const DB_CAFE_CATEGORIES: readonly string[] = [
  "Coffee & Tea",
  "Cold Drinks",
  "Snacks",
  "Meals",
  "Other",
];

export function formatPriceCents(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.max(0, Math.round(cents)) : 0;
  return `$${(safe / 100).toFixed(2)}`;
}
