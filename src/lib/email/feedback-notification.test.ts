import { describe, it, expect } from "vitest";
import {
  buildInstantFeedbackEmail,
  formatFeedbackCategoryLabel,
} from "./feedback-notification";

describe("feedback-notification", () => {
  it("formats category labels cleanly", () => {
    expect(formatFeedbackCategoryLabel("bug")).toBe("Bug Report");
    expect(formatFeedbackCategoryLabel("feature")).toBe("Feature Request");
    expect(formatFeedbackCategoryLabel("feedback")).toBe("Website Feedback");
  });

  it("builds subject, text, escaped HTML, and replyTo for bug reports", () => {
    const email = buildInstantFeedbackEmail({
      id: "fb-1",
      category: "bug",
      message: "Avatar upload fails with <script>alert(1)</script> error",
      pageUrl: "/profile",
      submitterName: "Brian Ferguson",
      submitterEmail: "bfergu@umich.edu",
      createdAt: "2026-12-20T19:50:21.000Z",
    });

    expect(email.subject).toBe("[IEEE-HKN] New Bug Report (/profile)");
    expect(email.replyTo).toBe("bfergu@umich.edu");
    expect(email.text).toContain("From: Brian Ferguson · bfergu@umich.edu");
    expect(email.text).toContain("Page: /profile");
    expect(email.text).toContain("/admin/feedback");
    expect(email.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(email.html).not.toContain("<script>");
  });

  it("handles anonymous feedback without pageUrl or replyTo", () => {
    const email = buildInstantFeedbackEmail({
      category: "feedback",
      message: "Love the new site!",
      pageUrl: null,
      submitterName: null,
      submitterEmail: null,
      createdAt: "2026-12-20T19:50:21.000Z",
    });

    expect(email.subject).toBe("[IEEE-HKN] New Website Feedback");
    expect(email.replyTo).toBeUndefined();
    expect(email.text).toContain("From: Anonymous");
    expect(email.text).not.toContain("Page:");
  });
});
