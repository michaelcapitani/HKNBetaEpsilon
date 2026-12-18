import { timingSafeEqual } from "crypto";

export type CronAuthResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

function safeBearerMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Verifies Authorization: Bearer <CRON_SECRET> using constant-time comparison.
 * Fails closed (503) in production if CRON_SECRET is not configured.
 */
export function verifyCronAuth(request: Request): CronAuthResult {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      return { ok: false, status: 503, error: "CRON_SECRET is not configured." };
    }
    return { ok: true };
  }

  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!safeBearerMatch(header, expected)) {
    return { ok: false, status: 401, error: "Unauthorized." };
  }

  return { ok: true };
}
