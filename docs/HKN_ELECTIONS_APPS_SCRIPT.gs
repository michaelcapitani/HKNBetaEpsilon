/**
 * IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter
 * Swappable Mailer Webhook — Google Apps Script (Deploy as Web App)
 *
 * Setup (2 minutes, once per shared HKN Google account):
 * 1. Go to https://script.google.com while signed into the shared HKN Google account.
 * 2. Create a new project ("HKN Beta Epsilon Mailer") and paste this file.
 * 3. In Project Settings -> Script Properties, add:
 *      MAILER_SECRET = <generate a long random string>
 * 4. Deploy -> New deployment -> Web app:
 *      - Execute as: Me (shared HKN account)
 *      - Who has access: Anyone
 * 5. Copy the Web App URL into Vercel / .env.local as:
 *      HKN_MAILER_WEBHOOK_URL=<Web App URL>
 *      HKN_MAILER_WEBHOOK_SECRET=<same MAILER_SECRET>
 */

function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const expectedSecret = props.getProperty("MAILER_SECRET");
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");

    if (!expectedSecret || body.secret !== expectedSecret) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: "Unauthorized" })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    if (!body.to || !body.subject) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: "Missing to or subject" })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    MailApp.sendEmail({
      to: body.to,
      subject: body.subject,
      body: body.text || "",
      htmlBody: body.html || undefined,
      name: "IEEE-HKN Beta Epsilon Elections",
    });

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
