import { describe, expect, it } from "vitest";
import { serializeJsonLd } from "./json-ld";

describe("serializeJsonLd", () => {
  it("escapes <, >, &, and </script> to prevent script tag breakout", () => {
    const payload = {
      name: "IEEE-HKN & Friends",
      description: "</script><script>alert('xss')</script>",
    };
    const serialized = serializeJsonLd(payload);

    expect(serialized).not.toContain("<");
    expect(serialized).not.toContain(">");
    expect(serialized).not.toContain("&");
    expect(serialized).not.toContain("</script>");
    expect(serialized).toContain("\\u003c/script\\u003e");
    expect(serialized).toContain("\\u0026");

    // Remains valid JSON matching the original object
    expect(JSON.parse(serialized)).toEqual(payload);
  });

  it("escapes Unicode line separators U+2028 and U+2029", () => {
    const serialized = serializeJsonLd({ text: "a\u2028b\u2029c" });
    expect(serialized).toContain("\\u2028");
    expect(serialized).toContain("\\u2029");
    expect(JSON.parse(serialized)).toEqual({ text: "a\u2028b\u2029c" });
  });
});
