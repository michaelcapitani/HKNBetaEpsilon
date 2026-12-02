/**
 * IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter
 * General-Purpose Chapter Mailer Webhook — Google Apps Script (Deploy as Web App)
 *
 * Used across the portal for:
 *   - Election nomination alerts (Phase 5B)
 *   - Electee approval & onboarding welcome emails (Phase 2)
 *   - Event announcements, waitlist promotions & admin test emails
 *
 * Setup (2 minutes, once under the shared HKN Google account):
 * 1. Go to https://script.google.com while signed into the shared HKN Google account
 *    (or your own @umich.edu account for initial testing).
 * 2. Click "New project", name it "HKN Beta Epsilon Mailer", and paste this entire file.
 * 3. Click Project Settings (gear icon) -> Script Properties -> "Add script property":
 *      Property: MAILER_SECRET
 *      Value:    <paste a long random string, e.g. from `openssl rand -hex 24`>
 * 4. Click Deploy -> New deployment -> Select type: "Web app":
 *      - Description: HKN Beta Epsilon Mailer v1
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 5. Authorize Gmail/MailApp when prompted (click Advanced -> Go to HKN Beta Epsilon Mailer).
 * 6. Copy the Web App URL (ends in `/exec`) and add both env vars to `.env.local` AND Vercel:
 *      HKN_MAILER_WEBHOOK_URL=https://script.google.com/macros/s/.../exec
 *      HKN_MAILER_WEBHOOK_SECRET=<the exact same MAILER_SECRET>
 */

function doGet() {
  return ContentService.createTextOutput(
    JSON.stringify({
      ok: true,
      service: "IEEE-HKN Beta Epsilon Chapter Mailer",
      remainingDailyQuota: MailApp.getRemainingDailyQuota(),
    })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const expectedSecret = props.getProperty("MAILER_SECRET");
    const raw = (e && e.postData && e.postData.contents) || "{}";
    const body = JSON.parse(raw);

    if (!expectedSecret || body.secret !== expectedSecret) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: "Unauthorized: MAILER_SECRET mismatch" })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    if (!body.to || !body.subject) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: "Missing required 'to' or 'subject'" })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    const mailOptions = {
      to: Array.isArray(body.to) ? body.to.join(",") : String(body.to),
      subject: String(body.subject),
      body: String(body.text || ""),
      name: String(body.senderName || "IEEE-HKN Beta Epsilon"),
    };

    if (body.html) mailOptions.htmlBody = String(body.html);
    if (body.replyTo) mailOptions.replyTo = String(body.replyTo);
    if (body.cc) {
      mailOptions.cc = Array.isArray(body.cc) ? body.cc.join(",") : String(body.cc);
    }
    if (body.bcc) {
      mailOptions.bcc = Array.isArray(body.bcc) ? body.bcc.join(",") : String(body.bcc);
    }

    MailApp.sendEmail(mailOptions);

    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        remainingDailyQuota: MailApp.getRemainingDailyQuota(),
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
