"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canEditSiteContent, canManageDbCafe } from "@/lib/auth/policy";

export interface DbCafeActionResult {
  ok: boolean;
  message: string;
}

async function assertContentEditor() {
  const profile = await getCurrentProfile();
  if (!profile || (!canEditSiteContent(profile) && !canManageDbCafe(profile))) {
    return {
      supabase: null,
      profile: null,
      error: "Admin, Officer, Content Editor, or dB Cafe Manager permission required.",
    };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { supabase: null, profile: null, error: "Supabase is not configured." };
  }
  return { supabase, profile, error: null };
}

function revalidateCafe() {
  revalidatePath("/db-cafe");
  revalidatePath("/db-cafe/pos");
  revalidatePath("/admin/db-cafe");
}

export async function upsertDbCafeHourAction(input: {
  id?: string;
  day_label: string;
  hours_text: string;
  notes: string;
  sort_order: number;
  is_active: boolean;
}): Promise<DbCafeActionResult> {
  const check = await assertContentEditor();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const day_label = input.day_label.trim();
  const hours_text = input.hours_text.trim();
  if (!day_label || !hours_text) {
    return { ok: false, message: "Day label and hours are required." };
  }

  const payload = {
    day_label,
    hours_text,
    notes: input.notes.trim(),
    sort_order: Number.isFinite(input.sort_order) ? input.sort_order : 0,
    is_active: Boolean(input.is_active),
    updated_at: new Date().toISOString(),
  };

  const query = input.id
    ? check.supabase.from("db_cafe_hours").update(payload).eq("id", input.id)
    : check.supabase.from("db_cafe_hours").insert(payload);

  const { error } = await query;
  if (error) {
    return { ok: false, message: `Could not save hours: ${error.message}` };
  }

  revalidateCafe();
  return { ok: true, message: `Saved hours for "${day_label}".` };
}

export async function deleteDbCafeHourAction(
  id: string
): Promise<DbCafeActionResult> {
  const check = await assertContentEditor();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const { error } = await check.supabase
    .from("db_cafe_hours")
    .delete()
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Delete failed: ${error.message}` };
  }

  revalidateCafe();
  return { ok: true, message: "Hours row removed." };
}

export async function upsertDbCafeMenuItemAction(input: {
  id?: string;
  name: string;
  category: string;
  price_dollars: string;
  description: string;
  in_stock: boolean;
  is_active: boolean;
  sort_order: number;
}): Promise<DbCafeActionResult> {
  const check = await assertContentEditor();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const name = input.name.trim();
  const category = input.category.trim() || "Snacks";
  const parsedPrice = Number.parseFloat(input.price_dollars.replace(/[^0-9.]/g, ""));
  if (!name) {
    return { ok: false, message: "Item name is required." };
  }
  if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    return { ok: false, message: "Enter a valid non-negative price (e.g., 1.50)." };
  }

  const price_cents = Math.round(parsedPrice * 100);
  const payload = {
    name,
    category,
    price_cents,
    description: input.description.trim(),
    in_stock: Boolean(input.in_stock),
    is_active: Boolean(input.is_active),
    sort_order: Number.isFinite(input.sort_order) ? input.sort_order : 0,
    updated_at: new Date().toISOString(),
  };

  const query = input.id
    ? check.supabase.from("db_cafe_menu_items").update(payload).eq("id", input.id)
    : check.supabase.from("db_cafe_menu_items").insert(payload);

  const { error } = await query;
  if (error) {
    return { ok: false, message: `Could not save menu item: ${error.message}` };
  }

  revalidateCafe();
  return { ok: true, message: `Saved "${name}".` };
}

export async function toggleMenuItemStockAction(
  id: string,
  inStock: boolean
): Promise<DbCafeActionResult> {
  const check = await assertContentEditor();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const { error } = await check.supabase
    .from("db_cafe_menu_items")
    .update({ in_stock: inStock, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Update failed: ${error.message}` };
  }

  revalidateCafe();
  return {
    ok: true,
    message: inStock ? "Marked item as in stock." : "Marked item as out of stock.",
  };
}

export async function deleteDbCafeMenuItemAction(
  id: string
): Promise<DbCafeActionResult> {
  const check = await assertContentEditor();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const { error } = await check.supabase
    .from("db_cafe_menu_items")
    .delete()
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Delete failed: ${error.message}` };
  }

  revalidateCafe();
  return { ok: true, message: "Menu item deleted." };
}

export async function updateDbCafeRestockSettingsAction(input: {
  itemId: string;
  parLevel: number;
  unitCostCents: number | null;
}): Promise<DbCafeActionResult> {
  const check = await assertContentEditor();
  if (check.error || !check.supabase) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const itemId = input.itemId.trim();
  if (!itemId) {
    return { ok: false, message: "Menu item ID is required." };
  }
  if (!Number.isFinite(input.parLevel) || input.parLevel < 0) {
    return { ok: false, message: "Par level must be a non-negative integer." };
  }
  const par_level = Math.round(input.parLevel);

  let unit_cost_cents: number | null = null;
  if (input.unitCostCents !== null && input.unitCostCents !== undefined) {
    if (!Number.isFinite(input.unitCostCents) || input.unitCostCents < 0) {
      return { ok: false, message: "Unit cost must be non-negative." };
    }
    unit_cost_cents = Math.round(input.unitCostCents);
  }

  const { error } = await check.supabase
    .from("db_cafe_menu_items")
    .update({
      par_level,
      unit_cost_cents,
      updated_at: new Date().toISOString(),
    })
    .eq("id", itemId);

  if (error) {
    return {
      ok: false,
      message: `Could not update restock settings: ${error.message}`,
    };
  }

  revalidateCafe();
  return { ok: true, message: "Updated par level and unit cost." };
}

export async function logDbCafeRestockToFinanceAction(input: {
  description: string;
  amountCents: number;
  status: "projected" | "confirmed";
}): Promise<DbCafeActionResult> {
  const check = await assertContentEditor();
  if (check.error || !check.supabase || !check.profile) {
    return { ok: false, message: check.error ?? "Unauthorized." };
  }

  const description = input.description.trim();
  if (!description) {
    return { ok: false, message: "Restock description is required." };
  }
  if (!Number.isFinite(input.amountCents) || input.amountCents <= 0) {
    return {
      ok: false,
      message: "Enter a positive estimated restock cost before logging to Treasury.",
    };
  }
  const status: "projected" | "confirmed" =
    input.status === "confirmed" ? "confirmed" : "projected";

  const { data: activeSem } = await check.supabase
    .from("semesters")
    .select("id")
    .eq("is_active", true)
    .order("starts_on", { ascending: false })
    .limit(1)
    .maybeSingle();

  const now = new Date().toISOString();
  const occurredOn = now.slice(0, 10);

  const { error } = await check.supabase.from("finance_transactions").insert({
    semester_id: activeSem?.id ?? null,
    tx_type: "expense",
    status,
    category: "dB Cafe & Inventory",
    description,
    amount_cents: Math.round(input.amountCents),
    occurred_on: occurredOn,
    source: "db_cafe",
    created_by: check.profile.id,
    confirmed_by: status === "confirmed" ? check.profile.id : null,
    confirmed_at: status === "confirmed" ? now : null,
  });

  if (error) {
    return {
      ok: false,
      message: `Could not log restock expense: ${error.message}`,
    };
  }

  revalidatePath("/admin/finance");
  revalidatePath("/admin/db-cafe");
  return {
    ok: true,
    message: `Logged ${status} dB Cafe restock expense to Treasury (/admin/finance).`,
  };
}
