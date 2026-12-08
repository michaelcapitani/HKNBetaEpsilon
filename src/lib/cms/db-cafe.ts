import { createServerSupabaseClient } from "@/lib/supabase/server";
import { canManageDbCafe, type UserProfile } from "@/lib/auth/policy";
import {
  DB_CAFE_CATEGORIES,
  DB_CAFE_VENMO_HANDLE,
  formatPriceCents,
  parseBarcodes,
  type DbCafeHourRow,
  type DbCafeMenuItemRow,
  type DbCafeTransactionRow,
} from "./db-cafe-shared";

export {
  DB_CAFE_CATEGORIES,
  DB_CAFE_VENMO_HANDLE,
  formatPriceCents,
  parseBarcodes,
  type DbCafeHourRow,
  type DbCafeMenuItemRow,
  type DbCafeTransactionRow,
};

export interface DbCafePosAccess {
  canUseRegister: boolean;
  canManage: boolean;
  hasActiveShift: boolean;
  activeShiftSummary: string | null;
}

export async function getDbCafePosAccess(
  profile: UserProfile | null
): Promise<DbCafePosAccess> {
  if (!profile) {
    return {
      canUseRegister: false,
      canManage: false,
      hasActiveShift: false,
      activeShiftSummary: null,
    };
  }

  const canManage = canManageDbCafe(profile);
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      canUseRegister: canManage,
      canManage,
      hasActiveShift: false,
      activeShiftSummary: null,
    };
  }

  // Check if the signed-in HKN member is registered for an active or upcoming dB Cafe shift
  const fourHoursAgo = new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString();
  const { data: regs } = await supabase
    .from("event_registrations")
    .select(
      "id, shift:event_shifts!inner(id, label, start_time, end_time, event:events!inner(id, title, event_type, is_published))"
    )
    .eq("profile_id", profile.id)
    .eq("rsvp_status", "registered");

  let activeShiftSummary: string | null = null;
  if (Array.isArray(regs)) {
    for (const row of regs) {
      const shiftRaw = Array.isArray(row.shift) ? row.shift[0] : row.shift;
      if (!shiftRaw) continue;
      const evtRaw = Array.isArray(shiftRaw.event)
        ? shiftRaw.event[0]
        : shiftRaw.event;
      if (!evtRaw || !evtRaw.is_published) continue;
      const titleLower = String(evtRaw.title ?? "").toLowerCase();
      const isDbCafeEvent =
        evtRaw.event_type === "db_cafe" ||
        titleLower.includes("db cafe") ||
        titleLower.includes("db café");
      if (!isDbCafeEvent) continue;
      if (String(shiftRaw.end_time ?? "") >= fourHoursAgo) {
        activeShiftSummary = `${evtRaw.title}${shiftRaw.label ? ` · ${shiftRaw.label}` : ""}`;
        break;
      }
    }
  }

  const hasActiveShift = Boolean(activeShiftSummary);
  return {
    canUseRegister: canManage || hasActiveShift,
    canManage,
    hasActiveShift,
    activeShiftSummary,
  };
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
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });
    if (!includeInactive) {
      query = query.eq("is_active", true);
    }

    const { data, error } = await query;
    if (error || !data) return [];
    return (data as Record<string, unknown>[]).map((row) => ({
      id: String(row.id),
      name: String(row.name ?? ""),
      category: String(row.category ?? "Snacks"),
      price_cents: Number(row.price_cents ?? 0),
      hkn_price_cents:
        row.hkn_price_cents === null || row.hkn_price_cents === undefined
          ? null
          : Number(row.hkn_price_cents),
      unit_cost_cents: Number(row.unit_cost_cents ?? 0),
      stock_quantity: Number(row.stock_quantity ?? 0),
      total_sold: Number(row.total_sold ?? 0),
      barcodes: Array.isArray(row.barcodes)
        ? row.barcodes.map((b) => String(b)).filter(Boolean)
        : [],
      description: String(row.description ?? ""),
      in_stock: Boolean(row.in_stock),
      is_active: Boolean(row.is_active),
      sort_order: Number(row.sort_order ?? 0),
    }));
  } catch {
    return [];
  }
}

export async function getDbCafeTransactions(
  limit = 250
): Promise<DbCafeTransactionRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) return [];

    const { data, error } = await supabase
      .from("db_cafe_transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error || !data) return [];
    return data as DbCafeTransactionRow[];
  } catch {
    return [];
  }
}
