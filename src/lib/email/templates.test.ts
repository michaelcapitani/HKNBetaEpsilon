import { describe, expect, it } from "vitest";
import {
  buildAnnouncementEmail,
  buildWaitlistPromotionEmail,
  chunkRecipients,
} from "./templates";

describe("email templates & BCC batching", () => {
  it("escapes HTML in announcement subjects and bodies safely", () => {
    const email = buildAnnouncementEmail({
      subject: "EECS <script>alert(1)</script> Mixer",
      body: "Join us at EECS 2901!\n\nBring <b>friends</b>.",
      audienceLabel: "All Electees",
    });

    expect(email.html).toContain("#002855");
    expect(email.html).toContain("#FFC72C");
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(email.html).toContain("&lt;b&gt;friends&lt;/b&gt;");
  });

  it("builds waitlist promotion email with event link", () => {
    const email = buildWaitlistPromotionEmail({
      memberName: "Jordan",
      eventTitle: "Peer Tutoring",
      shiftLabel: "Shift 1",
      timeRange: "Thu, Oct 15 · 2:00 PM – 3:30 PM ET",
      location: "EECS 2901",
      eventId: "evt-42",
    });

    expect(email.subject).toContain("Peer Tutoring");
    expect(email.html).toContain("/events/evt-42");
  });

  it("deduplicates and chunks recipients into quota-friendly BCC batches", () => {
    const emails = [
      "a@umich.edu",
      "A@UMICH.EDU ",
      "b@umich.edu",
      "c@umich.edu",
      "invalid",
    ];
    const chunks = chunkRecipients(emails, 2);
    expect(chunks).toEqual([
      ["a@umich.edu", "b@umich.edu"],
      ["c@umich.edu"],
    ]);
  });
});
