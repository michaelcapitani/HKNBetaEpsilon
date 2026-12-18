import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyCronAuth } from "./auth";

function makeRequest(authorization?: string): Request {
  const headers = new Headers();
  if (authorization !== undefined) {
    headers.set("authorization", authorization);
  }
  return new Request("https://hkn.eecs.umich.edu/api/cron/keepalive", {
    headers,
  });
}

describe("verifyCronAuth", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows requests with the exact matching Bearer secret", () => {
    vi.stubEnv("CRON_SECRET", "super-secret-token");
    expect(verifyCronAuth(makeRequest("Bearer super-secret-token"))).toEqual({
      ok: true,
    });
  });

  it("rejects wrong secrets, different-length secrets, and missing headers with 401", () => {
    vi.stubEnv("CRON_SECRET", "super-secret-token");
    expect(verifyCronAuth(makeRequest("Bearer wrong-secret-token"))).toEqual({
      ok: false,
      status: 401,
      error: "Unauthorized.",
    });
    expect(verifyCronAuth(makeRequest("Bearer short"))).toEqual({
      ok: false,
      status: 401,
      error: "Unauthorized.",
    });
    expect(verifyCronAuth(makeRequest("super-secret-token"))).toEqual({
      ok: false,
      status: 401,
      error: "Unauthorized.",
    });
    expect(verifyCronAuth(makeRequest())).toEqual({
      ok: false,
      status: 401,
      error: "Unauthorized.",
    });
  });

  it("fails closed with 503 in production when CRON_SECRET is unset", () => {
    vi.stubEnv("CRON_SECRET", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(verifyCronAuth(makeRequest())).toEqual({
      ok: false,
      status: 503,
      error: "CRON_SECRET is not configured.",
    });
  });

  it("allows requests outside production when CRON_SECRET is unset", () => {
    vi.stubEnv("CRON_SECRET", "");
    vi.stubEnv("NODE_ENV", "test");
    expect(verifyCronAuth(makeRequest())).toEqual({ ok: true });
  });
});
