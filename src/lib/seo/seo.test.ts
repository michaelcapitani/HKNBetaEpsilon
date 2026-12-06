import { afterEach, describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import {
  buildOrganizationJsonLd,
  DISALLOWED_CRAWL_PATHS,
  getSiteUrl,
  PUBLIC_SITEMAP_ROUTES,
} from "./site-url";

const ORIGINAL_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (ORIGINAL_SITE_URL === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  } else {
    process.env.NEXT_PUBLIC_SITE_URL = ORIGINAL_SITE_URL;
  }
});

describe("SEO site-url, robots, sitemap, and JSON-LD", () => {
  it("normalizes NEXT_PUBLIC_SITE_URL and falls back to hkn.eecs.umich.edu", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(getSiteUrl()).toBe("https://hkn.eecs.umich.edu");

    process.env.NEXT_PUBLIC_SITE_URL = "https://hkn-beta-epsilon.vercel.app///";
    expect(getSiteUrl()).toBe("https://hkn-beta-epsilon.vercel.app");

    process.env.NEXT_PUBLIC_SITE_URL = "not-a-valid-url";
    expect(getSiteUrl()).toBe("https://hkn.eecs.umich.edu");
  });

  it("disallows all private/member/admin/recruiter routes in robots.txt", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://hkn-beta-epsilon.vercel.app";
    const config = robots();

    expect(config.sitemap).toBe(
      "https://hkn-beta-epsilon.vercel.app/sitemap.xml"
    );
    const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;
    expect(rules.allow).toBe("/");

    const disallow = Array.isArray(rules.disallow)
      ? rules.disallow
      : [rules.disallow];
    for (const privatePath of [
      "/admin",
      "/api",
      "/auth",
      "/members",
      "/profile",
      "/onboarding",
      "/progress",
      "/elections",
      "/recruiter",
      "/login",
      "/dev",
    ]) {
      expect(disallow).toContain(privatePath);
    }
    expect(disallow).toEqual(DISALLOWED_CRAWL_PATHS);
  });

  it("emits all public routes in sitemap.xml and excludes private routes", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://hkn-beta-epsilon.vercel.app";
    const entries = await sitemap();

    expect(entries.length).toBeGreaterThanOrEqual(PUBLIC_SITEMAP_ROUTES.length);
    const urls = entries.map((e) => e.url);

    expect(urls).toContain("https://hkn-beta-epsilon.vercel.app");
    expect(urls).toContain("https://hkn-beta-epsilon.vercel.app/services");
    expect(urls).toContain("https://hkn-beta-epsilon.vercel.app/requirements");
    expect(urls).toContain(
      "https://hkn-beta-epsilon.vercel.app/requirements/invitation"
    );
    expect(urls).toContain(
      "https://hkn-beta-epsilon.vercel.app/requirements/electing"
    );
    expect(urls).toContain(
      "https://hkn-beta-epsilon.vercel.app/requirements/active-member"
    );
    expect(urls).toContain("https://hkn-beta-epsilon.vercel.app/events");
    expect(urls).toContain("https://hkn-beta-epsilon.vercel.app/leadership");
    expect(urls).toContain("https://hkn-beta-epsilon.vercel.app/companies");

    for (const url of urls) {
      expect(url).not.toContain("/admin");
      expect(url).not.toContain("/recruiter");
      expect(url).not.toContain("/members");
      expect(url).not.toContain("/profile");
    }
  });

  it("builds valid EducationalOrganization JSON-LD with IEEE-HKN identity", () => {
    const ld = buildOrganizationJsonLd("https://hkn.eecs.umich.edu");
    expect(ld["@context"]).toBe("https://schema.org");
    expect(ld["@type"]).toBe("EducationalOrganization");
    expect(ld.name).toContain("IEEE-Eta Kappa Nu (IEEE-HKN)");
    expect(ld.url).toBe("https://hkn.eecs.umich.edu");
    expect(ld.address.addressLocality).toBe("Ann Arbor");
  });
});
