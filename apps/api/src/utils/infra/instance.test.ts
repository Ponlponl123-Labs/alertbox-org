import { afterEach, describe, expect, it } from "bun:test";
import { isAlertboxProduction, isSelfHosted } from "./instance";

describe("isAlertboxProduction (URL-parsed host validation)", () => {
  const origCdn = process.env.CDN_BASE_URL;
  const origActAs = process.env.ACT_AS;

  afterEach(() => {
    if (origCdn === undefined) delete process.env.CDN_BASE_URL;
    else process.env.CDN_BASE_URL = origCdn;
    if (origActAs === undefined) delete process.env.ACT_AS;
    else process.env.ACT_AS = origActAs;
  });

  it("accepts exact official HTTPS CDN host", () => {
    process.env.CDN_BASE_URL = "https://static.ponlponl123.com/uploads";
    expect(isAlertboxProduction()).toBe(true);
    expect(isSelfHosted()).toBe(false);
  });

  it("normalizes uppercase and trailing DNS dot on official HTTPS CDN", () => {
    process.env.CDN_BASE_URL = "HTTPS://STATIC.PONLPONL123.COM./uploads";
    expect(isAlertboxProduction()).toBe(true);
  });

  it("rejects query, path, userinfo, subdomain suffix, HTTP, and non-443 port spoofing", () => {
    const spoofed = [
      "https://evil.com/?q=static.ponlponl123.com",
      "https://evil.com/static.ponlponl123.com/uploads",
      "https://static.ponlponl123.com@evil.com/uploads",
      "https://static.ponlponl123.com.evil.com/uploads",
      "https://fake-static.ponlponl123.com/uploads",
      "http://static.ponlponl123.com/uploads",
      "https://static.ponlponl123.com:8443/uploads",
      "javascript:static.ponlponl123.com",
      "not-a-valid-url-static.ponlponl123.com",
    ];

    for (const url of spoofed) {
      process.env.CDN_BASE_URL = url;
      expect(isAlertboxProduction()).toBe(false);
    }
  });

  it("blocks ACT_AS override when CDN is non-loopback or spoofed with 127.0.0.1 in query", () => {
    process.env.ACT_AS = "prod";
    process.env.CDN_BASE_URL = "https://evil.com/?host=127.0.0.1";
    expect(isAlertboxProduction()).toBe(false);
  });
});
