import { describe, expect, it } from "vitest";
import { buildCsv, escapeCsvCell } from "./csv";

describe("csv helpers", () => {
  describe("escapeCsvCell", () => {
    it("handles null, undefined, and plain scalar values", () => {
      expect(escapeCsvCell(null)).toBe("");
      expect(escapeCsvCell(undefined)).toBe("");
      expect(escapeCsvCell("Alice")).toBe("Alice");
      expect(escapeCsvCell(42)).toBe("42");
      expect(escapeCsvCell(true)).toBe("true");
    });

    it("quotes cells containing commas, double quotes, or newlines per RFC 4180", () => {
      expect(escapeCsvCell("Smith, Alice")).toBe('"Smith, Alice"');
      expect(escapeCsvCell('Said "hi"')).toBe('"Said ""hi"""');
      expect(escapeCsvCell("line 1\nline 2")).toBe('"line 1\nline 2"');
      expect(escapeCsvCell("line 1\r\nline 2")).toBe('"line 1\r\nline 2"');
    });

    it("prefixes formula-injection triggers (=, +, -, @, \\t, \\r)", () => {
      expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
      expect(escapeCsvCell("+1234")).toBe("'+1234");
      expect(escapeCsvCell("-42")).toBe("'-42");
      expect(escapeCsvCell("@evil")).toBe("'@evil");
      expect(escapeCsvCell("\tcmd")).toBe("'\tcmd");
      expect(escapeCsvCell("\rcmd")).toBe('"\'\rcmd"');
    });

    it("applies both formula guard and RFC 4180 quoting when both are needed", () => {
      expect(escapeCsvCell('=HYPERLINK("https://evil.example","click")')).toBe(
        '"\'=HYPERLINK(""https://evil.example"",""click"")"'
      );
    });
  });

  describe("buildCsv", () => {
    it("joins header and rows with CRLF and escapes every cell", () => {
      const csv = buildCsv(
        ["Name", "Note", "Formula"],
        [
          ["Alice", "EECS, 280", "=1+1"],
          ["Bob", 'Prefers "dark"', null],
        ]
      );
      expect(csv).toBe(
        [
          "Name,Note,Formula",
          'Alice,"EECS, 280",\'=1+1',
          'Bob,"Prefers ""dark""",',
        ].join("\r\n")
      );
    });

    it("returns just the header line when rows are empty", () => {
      expect(buildCsv(["A", "B"], [])).toBe("A,B");
    });
  });
});
