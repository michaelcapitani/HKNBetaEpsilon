"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canManageDbCafe } from "@/lib/auth/policy";
import { getDbCafePosAccess, parseBarcodes } from "@/lib/cms/db-cafe";

export interface PosActionResult {
  ok: boolean;
  message: string;
}

function revalidateCafe() {
  revalidatePath("/db-cafe");
  revalidatePath("/db-cafe/pos");
  revalidatePath("/admin/db-cafe");
}

export async function recordDbCafeOrderAction(payload: {
  items: Array<{
    menu_item_id: string;
    quantity: number;
    unit_price_cents: number;
  }>;
  payment_method: "cash" | "venmo";
  is_return: boolean;
  is_hkn_price: boolean;
  note: string;
}): Promise<PosActionResult> {
  const profile = await getCurrentProfile();
  const access = await getDbCafePosAccess(profile);
  if (!profile || !access.canUseRegister) {
    return {
      ok: false,
      message:
        "Register access requires an active/upcoming dB Cafe shift signup or dB Cafe Manager permission.",
    };
  }

  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    return { ok: false, message: "Add at least one item to the order." };
  }

  if (payload.payment_method !== "cash" && payload.payment_method !== "venmo") {
    return { ok: false, message: "Invalid payment method." };
  }

  for (const item of payload.items) {
    if (typeof item?.menu_item_id !== "string" || !item.menu_item_id.trim()) {
      return { ok: false, message: "Invalid menu item ID in order." };
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
      return { ok: false, message: "Item quantity must be an integer between 1 and 99." };
    }
    if (!Number.isInteger(item.unit_price_cents) || item.unit_price_cents < 0) {
      return { ok: false, message: "Item unit price must be a non-negative integer." };
    }
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase not configured." };

  const { error } = await supabase.rpc("record_db_cafe_order", {
    p_items: payload.items,
    p_payment_method: payload.payment_method,
    p_is_return: payload.is_return,
    p_is_hkn_price: payload.is_hkn_price,
    p_note: payload.note.trim(),
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidateCafe();
  return {
    ok: true,
    message: payload.is_return
      ? "Return recorded and inventory updated."
      : "Sale recorded and inventory updated.",
  };
}

export async function adjustDbCafeStockAction(payload: {
  adjustments: Array<{ menu_item_id: string; quantity: number }>;
  mode: "add" | "set";
  note: string;
}): Promise<PosActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !canManageDbCafe(profile)) {
    return {
      ok: false,
      message: "Officer, Admin, or dB Cafe Manager permission required to edit stock.",
    };
  }

  if (!payload.adjustments || payload.adjustments.length === 0) {
    return { ok: false, message: "Stage at least one item to update." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase not configured." };

  const { error } = await supabase.rpc("adjust_db_cafe_stock", {
    p_adjustments: payload.adjustments,
    p_mode: payload.mode,
    p_note: payload.note.trim(),
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidateCafe();
  return {
    ok: true,
    message:
      payload.mode === "add"
        ? "Restock saved and logged."
        : "Inventory counts updated and logged.",
  };
}

export async function voidDbCafeTransactionAction(
  transactionId: string,
  reason = ""
): Promise<PosActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !canManageDbCafe(profile)) {
    return {
      ok: false,
      message: "Officer, Admin, or dB Cafe Manager permission required to void transactions.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase not configured." };

  const { error } = await supabase.rpc("void_db_cafe_transaction", {
    p_transaction_id: transactionId,
    p_reason: reason.trim(),
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidateCafe();
  return { ok: true, message: "Transaction voided and inventory reversed." };
}

export async function savePosMenuItemAction(payload: {
  id?: string;
  name: string;
  category: string;
  price_dollars: string;
  hkn_price_dollars: string;
  unit_cost_dollars: string;
  starting_stock?: string;
  barcodes_raw: string;
  description: string;
  is_active: boolean;
}): Promise<PosActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !canManageDbCafe(profile)) {
    return {
      ok: false,
      message: "Officer, Admin, or dB Cafe Manager permission required.",
    };
  }

  const name = payload.name.trim();
  if (!name) return { ok: false, message: "Item name is required." };

  const priceNum = Number(payload.price_dollars);
  if (!Number.isFinite(priceNum) || priceNum < 0) {
    return { ok: false, message: "Enter a valid non-negative price." };
  }
  const price_cents = Math.round(priceNum * 100);

  let hkn_price_cents: number | null = null;
  if (payload.hkn_price_dollars.trim() !== "") {
    const hknNum = Number(payload.hkn_price_dollars);
    if (!Number.isFinite(hknNum) || hknNum < 0) {
      return { ok: false, message: "Enter a valid non-negative HKN price." };
    }
    hkn_price_cents = Math.round(hknNum * 100);
  }

  const costNum =
    payload.unit_cost_dollars.trim() === "" ? 0 : Number(payload.unit_cost_dollars);
  if (!Number.isFinite(costNum) || costNum < 0) {
    return { ok: false, message: "Enter a valid non-negative unit cost." };
  }
  const unit_cost_cents = Math.round(costNum * 100);

  const barcodes = parseBarcodes(payload.barcodes_raw);

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase not configured." };

  if (payload.id) {
    const { error } = await supabase
      .from("db_cafe_menu_items")
      .update({
        name,
        category: payload.category.trim() || "Snacks",
        price_cents,
        hkn_price_cents,
        unit_cost_cents,
        barcodes,
        description: payload.description.trim(),
        is_active: payload.is_active,
        updated_at: new Date().toISOString(),
      })
      .eq("id", payload.id);

    if (error) return { ok: false, message: error.message };
    revalidateCafe();
    return { ok: true, message: `Updated ${name}.` };
  }

  const startingStock = Math.max(
    0,
    Math.floor(Number(payload.starting_stock ?? "0") || 0)
  );

  const { error } = await supabase.from("db_cafe_menu_items").insert({
    name,
    category: payload.category.trim() || "Snacks",
    price_cents,
    hkn_price_cents,
    unit_cost_cents,
    stock_quantity: startingStock,
    in_stock: startingStock > 0,
    barcodes,
    description: payload.description.trim(),
    is_active: payload.is_active,
    sort_order: 20,
  });

  if (error) return { ok: false, message: error.message };
  revalidateCafe();
  return { ok: true, message: `Added ${name} to dB Cafe inventory.` };
}
