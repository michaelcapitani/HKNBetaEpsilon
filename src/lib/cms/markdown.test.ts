import { describe, expect, it } from "vitest";
import { parseInlineMarkdown, parseMarkdown, sanitizeHref } from "./markdown";

describe("CMS Markdown parser", () => {
  it("sanitizes unsafe URL protocols", () => {
    expect(sanitizeHref("https://hkn.eecs.umich.edu")).toBe(
      "https://hkn.eecs.umich.edu"
    );
    expect(sanitizeHref("/services")).toBe("/services");
    expect(sanitizeHref("mailto:hkn-officers@umich.edu")).toBe(
      "mailto:hkn-officers@umich.edu"
    );
    expect(sanitizeHref("javascript:alert(1)")).toBeNull();
    expect(sanitizeHref("//evil.example")).toBeNull();
  });

  it("parses inline bold, code, italic, and safe links", () => {
    const tokens = parseInlineMarkdown(
      "Visit **IEEE-HKN** at `/services` or [Contact](mailto:hkn-officers@umich.edu) and [Bad](javascript:void(0))."
    );
    expect(tokens.some((t) => t.type === "bold" && t.value === "IEEE-HKN")).toBe(
      true
    );
    expect(tokens.some((t) => t.type === "code" && t.value === "/services")).toBe(
      true
    );
    expect(
      tokens.some(
        (t) => t.type === "link" && t.href === "mailto:hkn-officers@umich.edu"
      )
    ).toBe(true);
    expect(
      tokens.some((t) => t.type === "link" && t.label === "Bad")
    ).toBe(false);
  });

  it("parses headings, lists, blockquotes, and paragraphs", () => {
    const blocks = parseMarkdown(
      "### Section\n\nParagraph text.\n\n- Item A\n- Item B\n\n> Quoted note"
    );
    expect(blocks.map((b) => b.type)).toEqual([
      "heading",
      "paragraph",
      "ul",
      "blockquote",
    ]);
  });
});
