import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fetchAppsScriptQuota,
  getMailerConfig,
  isMailerConfigured,
  sendEmail,
} from "./mailer";

const ENV_KEYS = [
  "HKN_MAILER_WEBHOOK_URL",
  "HKN_MAILER_WEBHOOK_SECRET",
  "RESEND_API_KEY",
  "RESEND_FROM_EMAIL",
  "HKN_MAILER_PROVIDER",
] as const;

describe("chapter mailer multi-provider transport", () => {
  const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> =
    {};

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    vi.restoreAllMocks();
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = savedEnv[key];
      }
    }
  });

  it("reports unconfigured when no provider env vars are set", async () => {
    expect(isMailerConfigured()).toBe(false);
    expect(getMailerConfig().activeProvider).toBe("none");

    const res = await sendEmail({
      to: "member@umich.edu",
      subject: "Hello",
      text: "Body",
    });
    expect(res.sent).toBe(false);
    expect(res.provider).toBe("none");
  });

  it("defaults to Google Apps Script when only webhook vars are set", async () => {
    process.env.HKN_MAILER_WEBHOOK_URL = "https://script.google.com/macros/s/test/exec";
    process.env.HKN_MAILER_WEBHOOK_SECRET = "secret-123";

    const cfg = getMailerConfig();
    expect(cfg.configured).toBe(true);
    expect(cfg.activeProvider).toBe("apps_script");
    expect(cfg.fallbackEnabled).toBe(false);
    expect(cfg.batchSize).toBe(40);

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, remainingDailyQuota: 1450 }), {
        status: 200,
      })
    );

    const res = await sendEmail({
      to: "member@umich.edu",
      subject: "Test",
      text: "Hello",
    });

    expect(res).toEqual({
      sent: true,
      provider: "apps_script",
      remainingDailyQuota: 1450,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://script.google.com/macros/s/test/exec"
    );
  });

  it("prefers Resend in auto mode when configured and formats from header", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.RESEND_FROM_EMAIL = "noreply@hkn.eecs.umich.edu";

    const cfg = getMailerConfig();
    expect(cfg.activeProvider).toBe("resend");
    expect(cfg.batchSize).toBe(45);

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "email_123" }), { status: 200 })
    );

    const res = await sendEmail({
      to: "member@umich.edu",
      bcc: ["a@umich.edu", "b@umich.edu"],
      subject: "Announcement",
      text: "Plain body",
      html: "<p>HTML body</p>",
    });

    expect(res).toEqual({ sent: true, provider: "resend" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    expect((init?.headers as Record<string, string>).Authorization).toBe(
      "Bearer re_test_key"
    );
    const parsedBody = JSON.parse(String(init?.body));
    expect(parsedBody.from).toBe(
      "IEEE-HKN Beta Epsilon <noreply@hkn.eecs.umich.edu>"
    );
    expect(parsedBody.to).toEqual(["member@umich.edu"]);
    expect(parsedBody.bcc).toEqual(["a@umich.edu", "b@umich.edu"]);
  });

  it("automatically falls back to Resend when Apps Script hits daily quota", async () => {
    process.env.HKN_MAILER_PROVIDER = "apps_script";
    process.env.HKN_MAILER_WEBHOOK_URL = "https://script.google.com/macros/s/test/exec";
    process.env.HKN_MAILER_WEBHOOK_SECRET = "secret-123";
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.RESEND_FROM_EMAIL = "IEEE-HKN <noreply@hkn.eecs.umich.edu>";

    const cfg = getMailerConfig();
    expect(cfg.activeProvider).toBe("apps_script");
    expect(cfg.fallbackEnabled).toBe(true);

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: false,
            error: "Service invoked too many times for one day: email.",
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "email_overflow" }), { status: 200 })
      );

    const res = await sendEmail({
      to: "member@umich.edu",
      subject: "Big Blast",
      text: "Hello",
    });

    expect(res).toEqual({ sent: true, provider: "resend" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://script.google.com/macros/s/test/exec"
    );
    expect(fetchMock.mock.calls[1]?.[0]).toBe("https://api.resend.com/emails");
  });

  it("fetches live Apps Script remaining quota gracefully", async () => {
    process.env.HKN_MAILER_WEBHOOK_URL = "https://script.google.com/macros/s/test/exec";

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, remainingDailyQuota: 1234 }), {
        status: 200,
      })
    );

    expect(await fetchAppsScriptQuota()).toBe(1234);
  });
});
