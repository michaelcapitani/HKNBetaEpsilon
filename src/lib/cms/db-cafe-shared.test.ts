import { describe, expect, it } from "vitest";
import {
  computeDbCafeLiveStatus,
  formatPriceCents,
  parseBarcodes,
  type DbCafeHourRow,
} from "./db-cafe-shared";

function makeHourRow(overrides: Partial<DbCafeHourRow> = {}): DbCafeHourRow {
  return {
    id: "hour-1",
    day_label: "Mon - Fri",
    hours_text: "9:00 AM - 5:00 PM",
    notes: "",
    sort_order: 1,
    is_active: true,
    ...overrides,
  };
}

describe("db-cafe-shared helpers", () => {
  describe("formatPriceCents", () => {
    it("formats positive, zero, negative, and non-finite values", () => {
      expect(formatPriceCents(250)).toBe("$2.50");
      expect(formatPriceCents(0)).toBe("$0.00");
      expect(formatPriceCents(-125)).toBe("-$1.25");
      expect(formatPriceCents(Number.NaN)).toBe("$0.00");
    });
  });

  describe("parseBarcodes", () => {
    it("splits, trims, ignores blanks, and deduplicates barcodes", () => {
      expect(parseBarcodes("01234, 56789;\n01234\n  , 99999")).toEqual([
        "01234",
        "56789",
        "99999",
      ]);
      expect(parseBarcodes("   ")).toEqual([]);
    });
  });

  describe("computeDbCafeLiveStatus", () => {
    it("returns null when no hour rows exist", () => {
      expect(computeDbCafeLiveStatus([], new Date("2026-01-12T15:00:00Z"))).toBeNull();
    });

    it("reports Open Now during normal weekday hours (EST = UTC-5)", () => {
      const hours = [makeHourRow({ day_label: "Mon - Fri", hours_text: "9:00 AM - 5:00 PM" })];
      // 2026-01-12T15:00:00Z is Mon 10:00 AM EST
      const status = computeDbCafeLiveStatus(hours, new Date("2026-01-12T15:00:00Z"));
      expect(status).toEqual({
        isOpen: true,
        label: "Open Now",
        detail: "Today: 9:00 AM - 5:00 PM ET",
      });
    });

    it("reports Opens at before opening time", () => {
      const hours = [makeHourRow({ day_label: "Mon - Fri", hours_text: "9:00 AM - 5:00 PM" })];
      // 2026-01-12T13:30:00Z is Mon 8:30 AM EST
      const status = computeDbCafeLiveStatus(hours, new Date("2026-01-12T13:30:00Z"));
      expect(status).toEqual({
        isOpen: false,
        label: "Opens at 9:00 AM",
        detail: "Today: 9:00 AM - 5:00 PM ET",
      });
    });

    it("reports Closed for Today after closing time", () => {
      const hours = [makeHourRow({ day_label: "Mon - Fri", hours_text: "9:00 AM - 5:00 PM" })];
      // 2026-01-12T22:00:00Z is Mon 5:00 PM EST (end boundary is exclusive)
      const status = computeDbCafeLiveStatus(hours, new Date("2026-01-12T22:00:00Z"));
      expect(status).toEqual({
        isOpen: false,
        label: "Closed for Today",
        detail: "Today: 9:00 AM - 5:00 PM ET",
      });
    });

    it("handles explicit closed days and unmatched days", () => {
      const hours = [
        makeHourRow({ id: "h1", day_label: "Mon - Fri", hours_text: "9:00 AM - 5:00 PM" }),
        makeHourRow({ id: "h2", day_label: "Sun", hours_text: "Closed" }),
      ];

      // 2026-01-18T17:00:00Z is Sun 12:00 PM EST
      expect(computeDbCafeLiveStatus(hours, new Date("2026-01-18T17:00:00Z"))).toEqual({
        isOpen: false,
        label: "Closed Today",
        detail: "Sun: Closed",
      });

      // 2026-01-17T17:00:00Z is Sat 12:00 PM EST (no row)
      expect(computeDbCafeLiveStatus(hours, new Date("2026-01-17T17:00:00Z"))).toEqual({
        isOpen: false,
        label: "Currently Closed",
        detail: "Check posted EECS Building hours below",
      });
    });

    it("ignores inactive hour rows", () => {
      const hours = [
        makeHourRow({ is_active: false, day_label: "Mon - Fri", hours_text: "9:00 AM - 5:00 PM" }),
      ];
      const status = computeDbCafeLiveStatus(hours, new Date("2026-01-12T15:00:00Z"));
      expect(status?.isOpen).toBe(false);
      expect(status?.label).toBe("Currently Closed");
    });

    it("handles overnight hours such as 10pm - 2am", () => {
      const hours = [
        makeHourRow({ day_label: "Mon - Tue", hours_text: "10pm - 2am" }),
      ];

      // Mon 11:30 PM EST -> 2026-01-13T04:30:00Z (open late at night)
      expect(computeDbCafeLiveStatus(hours, new Date("2026-01-13T04:30:00Z"))).toEqual({
        isOpen: true,
        label: "Open Now",
        detail: "Today: 10pm - 2am ET",
      });

      // Tue 1:00 AM EST -> 2026-01-13T06:00:00Z (open after midnight)
      expect(computeDbCafeLiveStatus(hours, new Date("2026-01-13T06:00:00Z"))).toEqual({
        isOpen: true,
        label: "Open Now",
        detail: "Today: 10pm - 2am ET",
      });

      // Tue 2:30 AM EST -> 2026-01-13T07:30:00Z (closed before next 10pm opening)
      expect(computeDbCafeLiveStatus(hours, new Date("2026-01-13T07:30:00Z"))).toEqual({
        isOpen: false,
        label: "Opens at 10pm",
        detail: "Today: 10pm - 2am ET",
      });
    });
  });
});
