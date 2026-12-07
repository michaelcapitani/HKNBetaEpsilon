import { createServerSupabaseClient } from "@/lib/supabase/server";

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

export async function getDbCafeHours(
  includeInactive = false
): Promise<DbCafeHourRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) return [];

    let query = supabase
      .from("db_cafe_hours")
      .select("*")
      .order("sort_order", { ascending: true });
    if (!includeInactive) {
      query = query.eq("is_active", true);
    }

    const { data, error } = await query;
    if (error || !data) return [];
    return data as DbCafeHourRow[];
  } catch {
    return [];
  }
}

export async function getDbCafeMenuItems(
  includeInactive = false
): Promise<DbCafeMenuItemRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) return [];

    let query = supabase
      .from("db_cafe_menu_items")
      .select("*")
      .order("category", { ascending: true })
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });
    if (!includeInactive) {
      query = query.eq("is_active", true);
    }

    const { data, error } = await query;
    if (error || !data) return [];
    return data as DbCafeMenuItemRow[];
  } catch {
    return [];
  }
}
