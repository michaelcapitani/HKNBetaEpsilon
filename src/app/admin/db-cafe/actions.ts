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
      error: "Admin, Officer, Content Editor, or dB Cafe Manager permission required.",
    };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { supabase: null, error: "Supabase is not configured." };
  }
  return { supabase, error: null };
}

function revalidateCafe() {
  revalidatePath("/db-cafe");
  revalidatePath("/db-cafe/pos");
  revalidatePath("/admin/db-cafe");
  revalidatePath("/services");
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
