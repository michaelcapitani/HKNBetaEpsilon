import { describe, expect, it } from "vitest";
import { buildZipArchive } from "./zip";

describe("buildZipArchive", () => {
  it("produces a valid PKZIP archive with local headers, central directory, and EOCD", () => {
    const encoder = new TextEncoder();
    const zip = buildZipArchive([
      { name: "Alice_Chen_Resume.pdf", data: encoder.encode("%PDF-1.4 Alice") },
      { name: "Alice_Chen_Resume.pdf", data: encoder.encode("%PDF-1.4 Dup") },
    ]);

    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    // Local file header magic PK\x03\x04
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    // EOCD magic PK\x05\x06 at end - 22
    expect(view.getUint32(zip.length - 22, true)).toBe(0x06054b50);
    // Total entries count = 2
    expect(view.getUint16(zip.length - 12, true)).toBe(2);

    const decoded = new TextDecoder().decode(zip);
    expect(decoded).toContain("Alice_Chen_Resume.pdf");
    expect(decoded).toContain("Alice_Chen_Resume_2.pdf");
  });
});
