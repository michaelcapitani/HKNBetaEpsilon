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

const DAY_INDEX_MAP: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

function parseDaySet(label: string): Set<number> {
  const days = new Set<number>();
  const normalized = label.toLowerCase();
  const rangeRe =
    /\b(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\s*(?:-|–|—|to)\s*(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\b/g;

  let m: RegExpExecArray | null;
  while ((m = rangeRe.exec(normalized)) !== null) {
    const start = DAY_INDEX_MAP[m[1]];
    const end = DAY_INDEX_MAP[m[2]];
    if (start !== undefined && end !== undefined) {
      let cur = start;
      for (let guard = 0; guard < 7; guard += 1) {
        days.add(cur);
        if (cur === end) break;
        cur = (cur + 1) % 7;
      }
    }
  }

  const singleRe =
    /\b(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\b/g;
  while ((m = singleRe.exec(normalized)) !== null) {
    const idx = DAY_INDEX_MAP[m[1]];
    if (idx !== undefined) days.add(idx);
  }

  return days;
}

function parseTimeToMinutes(raw: string): number | null {
  const m = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
  if (!m) return null;
  let hour = Number.parseInt(m[1], 10);
  const min = m[2] ? Number.parseInt(m[2], 10) : 0;
  const mer = m[3].toLowerCase();
  if (hour === 12) hour = 0;
  if (mer === "pm") hour += 12;
  return hour * 60 + min;
}

export function computeDbCafeLiveStatus(
  hours: readonly DbCafeHourRow[],
  now: Date = new Date()
): { isOpen: boolean; label: string; detail: string } | null {
  if (hours.length === 0) return null;

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Detroit",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(now);

  const weekdayStr =
    parts.find((p) => p.type === "weekday")?.value.toLowerCase() ?? "";
  const hourNum = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minNum = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const todayIdx = DAY_INDEX_MAP[weekdayStr];
  if (todayIdx === undefined) return null;

  const currentMins = (hourNum % 24) * 60 + minNum;

  for (const row of hours) {
    if (!row.is_active) continue;
    const days = parseDaySet(row.day_label);
    if (!days.has(todayIdx)) continue;
    if (/closed/i.test(row.hours_text)) {
      return {
        isOpen: false,
        label: "Closed Today",
        detail: `${row.day_label}: ${row.hours_text}`,
      };
    }

    const timeMatch = row.hours_text.match(
      /(\d{1,2}(?::\d{2})?\s*(?:am|pm))\s*(?:-|–|—|to)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm))/i
    );
    if (!timeMatch) continue;
    const startMins = parseTimeToMinutes(timeMatch[1]);
    const endMins = parseTimeToMinutes(timeMatch[2]);
    if (startMins === null || endMins === null) continue;

    // Handle overnight ranges (e.g., "10:00 PM - 2:00 AM" where startMins > endMins)
    const isOvernight = startMins > endMins;
    const isOpenNow = isOvernight
      ? currentMins >= startMins || currentMins < endMins
      : currentMins >= startMins && currentMins < endMins;

    if (isOpenNow) {
      return {
        isOpen: true,
        label: "Open Now",
        detail: `Today: ${row.hours_text} ET`,
      };
    }
    if (currentMins < startMins) {
      return {
        isOpen: false,
        label: `Opens at ${timeMatch[1].trim()}`,
        detail: `Today: ${row.hours_text} ET`,
      };
    }
    return {
      isOpen: false,
      label: "Closed for Today",
      detail: `Today: ${row.hours_text} ET`,
    };
  }

  return {
    isOpen: false,
    label: "Currently Closed",
    detail: "Check posted EECS Building hours below",
  };
}
