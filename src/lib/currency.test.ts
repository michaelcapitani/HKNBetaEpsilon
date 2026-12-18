import { describe, expect, it } from "vitest";
import { formatCents, parseDollarsToCents } from "./currency";

describe("currency helpers", () => {
  describe("formatCents", () => {
    it("formats positive, zero, and negative cent values as USD", () => {
      expect(formatCents(1250)).toBe("$12.50");
      expect(formatCents(0)).toBe("$0.00");
      expect(formatCents(-375)).toBe("-$3.75");
      expect(formatCents(123456)).toBe("$1,234.56");
    });

    it("falls back to $0.00 for null, undefined, NaN, and Infinity", () => {
      expect(formatCents(null)).toBe("$0.00");
      expect(formatCents(undefined)).toBe("$0.00");
      expect(formatCents(Number.NaN)).toBe("$0.00");
      expect(formatCents(Number.POSITIVE_INFINITY)).toBe("$0.00");
    });
  });

  describe("parseDollarsToCents", () => {
    it("parses valid dollar strings with optional $, commas, whitespace, and decimals", () => {
      expect(parseDollarsToCents("12.50")).toBe(1250);
      expect(parseDollarsToCents("$1,234.56")).toBe(123456);
      expect(parseDollarsToCents("  7  ")).toBe(700);
      expect(parseDollarsToCents("4.5")).toBe(450);
      expect(parseDollarsToCents("0")).toBe(0);
      expect(parseDollarsToCents("0.00")).toBe(0);
      expect(parseDollarsToCents("-19.99")).toBe(-1999);
    });

    it("returns null for empty or invalid inputs", () => {
      expect(parseDollarsToCents("")).toBeNull();
      expect(parseDollarsToCents("   $ , ")).toBeNull();
      expect(parseDollarsToCents("abc")).toBeNull();
      expect(parseDollarsToCents("12.345")).toBeNull();
      expect(parseDollarsToCents("12.3.4")).toBeNull();
      expect(parseDollarsToCents(".50")).toBeNull();
    });
  });
});
