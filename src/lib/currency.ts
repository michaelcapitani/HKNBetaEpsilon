const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/**
 * Formats integer cents as a USD currency string (e.g. 1250 -> "$12.50").
 */
export function formatCents(cents: number | null | undefined): string {
  if (typeof cents !== "number" || !Number.isFinite(cents)) return "$0.00";
  return usdFormatter.format(cents / 100);
}

/**
 * Parses a user-entered dollar string (e.g. "12.50", "$1,234.56") into integer cents.
 * Returns null if the input is empty or invalid.
 */
export function parseDollarsToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/[$,\s]/g, "");
  if (!cleaned) return null;
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return Math.round(num * 100);
}
