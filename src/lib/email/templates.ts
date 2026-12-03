export interface BrandedEmailContent {
  subject: string;
  text: string;
  html: string;
}

export function escapeEmailHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function getPortalBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    "https://hkn.eecs.umich.edu"
  );
}

export function chunkRecipients(
  emails: readonly string[],
  batchSize = 40
): string[][] {
  const unique = Array.from(
    new Set(
      emails.map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@"))
    )
  );
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += batchSize) {
    chunks.push(unique.slice(i, i + batchSize));
  }
  return chunks;
}

export function renderHknEmailLayout(options: {
  eyebrow: string;
  heading: string;
  bodyParagraphs: string[];
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const safeEyebrow = escapeEmailHtml(options.eyebrow);
  const safeHeading = escapeEmailHtml(options.heading);
  const paragraphsHtml = options.bodyParagraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#1E293B;">${escapeEmailHtml(
          p
        ).replace(/\n/g, "<br/>")}</p>`
    )
    .join("");

  const ctaHtml =
    options.ctaLabel && options.ctaUrl
      ? `<div style="margin:24px 0 8px 0;">
          <a href="${escapeEmailHtml(
            options.ctaUrl
          )}" style="display:inline-block;background-color:#002855;color:#FFFFFF;text-decoration:none;font-family:Arial,sans-serif;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;padding:12px 22px;border-bottom:3px solid #FFC72C;">
            ${escapeEmailHtml(options.ctaLabel)}
          </a>
        </div>`
      : "";

  const footerNote = options.footerNote
    ? `<p style="margin:0 0 8px 0;font-size:12px;color:#475569;">${escapeEmailHtml(
        options.footerNote
      )}</p>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8FAFC;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #CBD5E1;">
          <tr>
            <td style="background-color:#002855;padding:24px 28px;border-bottom:4px solid #FFC72C;">
              <div style="font-family:monospace;font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#FFC72C;margin-bottom:6px;">
                IEEE-Eta Kappa Nu · Beta Epsilon Chapter
              </div>
              <div style="font-size:22px;font-weight:600;color:#FFFFFF;line-height:1.3;">
                ${safeHeading}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <div style="font-family:monospace;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#00629B;margin-bottom:14px;">
                ${safeEyebrow}
              </div>
              ${paragraphsHtml}
              ${ctaHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background-color:#F1F5F9;border-top:1px solid #CBD5E1;">
              ${footerNote}
              <p style="margin:0;font-size:11px;color:#64748B;">
                IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter · A Voluntary Student Organization at the University of Michigan · EECS Building, Ann Arbor, MI
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildAnnouncementEmail(params: {
  subject: string;
  body: string;
  audienceLabel: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): BrandedEmailContent {
  const paragraphs = params.body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return {
    subject: params.subject,
    text: `${params.body}\n\n${
      params.ctaUrl ? `${params.ctaLabel || "Open Portal"}: ${params.ctaUrl}\n\n` : ""
    }— IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter`,
    html: renderHknEmailLayout({
      eyebrow: `Chapter Announcement · ${params.audienceLabel}`,
      heading: params.subject,
      bodyParagraphs: paragraphs.length > 0 ? paragraphs : [params.body],
      ctaLabel: params.ctaLabel,
      ctaUrl: params.ctaUrl,
    }),
  };
}

export function buildRsvpConfirmationEmail(params: {
  memberName: string;
  eventTitle: string;
  shiftLabel: string;
  timeRange: string;
  location: string;
  status: "registered" | "waitlisted";
  eventId: string;
}): BrandedEmailContent {
  const baseUrl = getPortalBaseUrl();
  const eventUrl = `${baseUrl}/events/${params.eventId}`;
  const isWaitlist = params.status === "waitlisted";
  const subject = isWaitlist
    ? `Waitlisted: ${params.eventTitle} (${params.shiftLabel})`
    : `RSVP Confirmed: ${params.eventTitle} (${params.shiftLabel})`;

  const paragraphs = [
    `Hi ${params.memberName || "there"},`,
    isWaitlist
      ? `You are currently on the waitlist for ${params.eventTitle} — ${params.shiftLabel}. If a seat opens up, you will be automatically promoted and notified by email.`
      : `Your RSVP is confirmed for ${params.eventTitle} — ${params.shiftLabel}.`,
    `When: ${params.timeRange}\nWhere: ${params.location || "See event details"}`,
  ];

  return {
    subject,
    text: `${paragraphs.join("\n\n")}\n\nView event & calendar sync: ${eventUrl}\n\n— IEEE-HKN Beta Epsilon Chapter`,
    html: renderHknEmailLayout({
      eyebrow: isWaitlist ? "Event Waitlist" : "RSVP Confirmation",
      heading: params.eventTitle,
      bodyParagraphs: paragraphs,
      ctaLabel: "View Event & Add to Calendar",
      ctaUrl: eventUrl,
    }),
  };
}

export function buildWaitlistPromotionEmail(params: {
  memberName: string;
  eventTitle: string;
  shiftLabel: string;
  timeRange: string;
  location: string;
  eventId: string;
}): BrandedEmailContent {
  const baseUrl = getPortalBaseUrl();
  const eventUrl = `${baseUrl}/events/${params.eventId}`;
  const subject = `Spot Opened! You're Registered for ${params.eventTitle}`;
  const paragraphs = [
    `Hi ${params.memberName || "there"},`,
    `Great news — a spot opened up and you have been automatically promoted from the waitlist to Registered for ${params.eventTitle} (${params.shiftLabel}).`,
    `When: ${params.timeRange}\nWhere: ${params.location || "See event details"}`,
    `If you can no longer attend, please cancel your RSVP on the portal so the next member can take the spot.`,
  ];

  return {
    subject,
    text: `${paragraphs.join("\n\n")}\n\nEvent details: ${eventUrl}\n\n— IEEE-HKN Beta Epsilon Chapter`,
    html: renderHknEmailLayout({
      eyebrow: "Waitlist Promoted",
      heading: `You're In: ${params.eventTitle}`,
      bodyParagraphs: paragraphs,
      ctaLabel: "View Event Details",
      ctaUrl: eventUrl,
    }),
  };
}

export function buildNominationAlertEmail(params: {
  nomineeName: string;
  positionTitle: string;
}): BrandedEmailContent {
  const baseUrl = getPortalBaseUrl();
  const electionsUrl = `${baseUrl}/elections`;
  const subject = `IEEE-HKN Beta Epsilon: You were nominated for ${params.positionTitle}`;
  const paragraphs = [
    `Hi ${params.nomineeName || "there"},`,
    `You have been nominated for ${params.positionTitle} in the IEEE-Eta Kappa Nu Beta Epsilon Chapter officer elections.`,
    `Sign in to the chapter portal to accept (with an optional short candidate statement) or decline your nomination.`,
  ];

  return {
    subject,
    text: `${paragraphs.join("\n\n")}\n\nRespond to your nomination: ${electionsUrl}\n\n— IEEE-HKN Beta Epsilon Chapter`,
    html: renderHknEmailLayout({
      eyebrow: "Officer Elections · Nomination Alert",
      heading: `Nominated for ${params.positionTitle}`,
      bodyParagraphs: paragraphs,
      ctaLabel: "Accept or Decline Nomination",
      ctaUrl: electionsUrl,
    }),
  };
}

export function buildElecteeApprovedEmail(params: {
  memberName: string;
}): BrandedEmailContent {
  const baseUrl = getPortalBaseUrl();
  const onboardingUrl = `${baseUrl}/onboarding`;
  const subject = "IEEE-HKN Beta Epsilon — Electee Status Approved!";
  const paragraphs = [
    `Hi ${params.memberName || "there"},`,
    `Welcome to IEEE-Eta Kappa Nu (Beta Epsilon Chapter)! Your Electee status has been approved by the membership officers.`,
    `Complete your quick Electee Onboarding profile so you can RSVP for events, track your semester requirements, and connect with fellow members in the directory.`,
  ];

  return {
    subject,
    text: `${paragraphs.join("\n\n")}\n\nStart Electee Onboarding: ${onboardingUrl}\n\n— IEEE-HKN Beta Epsilon Chapter`,
    html: renderHknEmailLayout({
      eyebrow: "Electee Onboarding",
      heading: "Welcome to Beta Epsilon!",
      bodyParagraphs: paragraphs,
      ctaLabel: "Complete Electee Onboarding",
      ctaUrl: onboardingUrl,
    }),
  };
}
