import { describe, expect, it } from "vitest";
import {
  buildShiftCheckinUrl,
  generateQrDataUrl,
  generateQrSvg,
} from "./qr";

describe("QR check-in utilities", () => {
  it("builds a canonical shift check-in URL", () => {
    const url = buildShiftCheckinUrl(
      "https://hkn.eecs.umich.edu/",
      "evt-1",
      "shift-2",
      "ab12cd34"
    );
    expect(url).toBe(
      "https://hkn.eecs.umich.edu/events/evt-1?shift=shift-2&checkin=AB12CD34"
    );
  });

  it("generates a scannable PNG data URL and SVG with quiet zone", async () => {
    const url = buildShiftCheckinUrl(
      "https://hkn.eecs.umich.edu",
      "evt-1",
      "shift-2",
      "AB12CD34"
    );
    const dataUrl = await generateQrDataUrl(url, 240);
    expect(dataUrl.startsWith("data:image/png;base64,")).toBe(true);

    const svg = await generateQrSvg(url);
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
  });
});
