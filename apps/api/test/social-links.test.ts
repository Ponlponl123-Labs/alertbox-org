import { describe, expect, it } from "bun:test";
import Elysia from "elysia";
import { SocialPlatform } from "@/consts/social";
import { auth, UnauthorizedError, BadRequestError } from "@/core/auth";
import { endpoint as socialsEndpoint } from "@/routes/v1/org/streamers/socials";
import {
  extractLegacySocialFields,
  isValidHttpsUrl,
  resolveSocialPlatform,
  sanitizeSocialLabel,
  serializeSocialLink,
  validateSocialValue,
} from "@/utils/data/social";

describe("Flexible SocialLink Validation & Serialization", () => {
  it("resolves compact numeric platform IDs and string aliases", () => {
    expect(resolveSocialPlatform(0)).toBe(SocialPlatform.CUSTOM);
    expect(resolveSocialPlatform(1)).toBe(SocialPlatform.TWITCH);
    expect(resolveSocialPlatform("twitchtv")).toBe(SocialPlatform.TWITCH);
    expect(resolveSocialPlatform("x")).toBe(SocialPlatform.TWITTER);
    expect(resolveSocialPlatform("ig")).toBe(SocialPlatform.INSTAGRAM);
    expect(resolveSocialPlatform("website")).toBe(SocialPlatform.CUSTOM);
    expect(resolveSocialPlatform("2")).toBe(SocialPlatform.YOUTUBE);
    expect(resolveSocialPlatform(99)).toBeNull();
    expect(resolveSocialPlatform("unknown_platform")).toBeNull();
  });

  it("enforces strict https:// URLs on custom links and rejects unsafe schemes or local hosts", () => {
    expect(isValidHttpsUrl("https://alertbox.org/creator")).toBe(true);
    expect(validateSocialValue(SocialPlatform.CUSTOM, "https://shop.example.com/merch?ref=1")).toBe(
      "https://shop.example.com/merch?ref=1",
    );

    expect(validateSocialValue(SocialPlatform.CUSTOM, "http://example.com")).toBeNull();
    expect(validateSocialValue(SocialPlatform.CUSTOM, "javascript:alert(1)")).toBeNull();
    expect(validateSocialValue(SocialPlatform.CUSTOM, "data:text/html,hi")).toBeNull();
    expect(validateSocialValue(SocialPlatform.CUSTOM, "https://localhost/admin")).toBeNull();
    expect(validateSocialValue(SocialPlatform.CUSTOM, "https://127.0.0.1/secret")).toBeNull();
    expect(validateSocialValue(SocialPlatform.CUSTOM, "https://user:pass@example.com")).toBeNull();
    expect(validateSocialValue(SocialPlatform.CUSTOM, "plain_username")).toBeNull();
  });

  it("accepts both handles and strict https:// URLs on named platforms", () => {
    expect(validateSocialValue(SocialPlatform.TWITCH, "creator_one")).toBe("creator_one");
    expect(validateSocialValue(SocialPlatform.YOUTUBE, "@creator_two")).toBe("@creator_two");
    expect(validateSocialValue(SocialPlatform.YOUTUBE, "https://youtube.com/@creator_two")).toBe(
      "https://youtube.com/@creator_two",
    );
    expect(validateSocialValue(SocialPlatform.YOUTUBE, "http://youtube.com/@creator_two")).toBeNull();
    expect(validateSocialValue(SocialPlatform.DISCORD, "abcDEF-123")).toBe("abcDEF-123");
    expect(validateSocialValue(SocialPlatform.DISCORD, "https://discord.gg/abcDEF")).toBe(
      "https://discord.gg/abcDEF",
    );
    expect(validateSocialValue(SocialPlatform.TWITCH, "bad handle with spaces")).toBeNull();
  });

  it("sanitizes labels and projects legacy fields while supporting multi-links per platform", () => {
    expect(sanitizeSocialLabel("  Main Channel  ")).toBe("Main Channel");
    expect(sanitizeSocialLabel("   ")).toBeNull();

    const links = [
      serializeSocialLink(
        { id: 1, platform: SocialPlatform.YOUTUBE, label: "Disabled", value: "@old", sortOrder: 0, disabledAt: new Date() },
        true,
      ),
      serializeSocialLink(
        { id: 2, platform: SocialPlatform.YOUTUBE, label: "Main", value: "@main_yt", sortOrder: 1, disabledAt: null },
        true,
      ),
      serializeSocialLink(
        { id: 3, platform: SocialPlatform.YOUTUBE, label: "VODs", value: "@vods_yt", sortOrder: 2, disabledAt: null },
        true,
      ),
      serializeSocialLink(
        { id: 4, platform: SocialPlatform.CUSTOM, label: "Merch", value: "https://shop.example.com", sortOrder: 3, disabledAt: null },
        true,
      ),
    ];

    expect(links.length).toBe(4);
    expect(links[1].platformName).toBe("youtube");
    expect(links[3].platformName).toBe("custom");
    const legacy = extractLegacySocialFields(links);
    expect(legacy.youtube).toBe("@main_yt");
    expect(legacy.twitch).toBeNull();
  });

  it("enforces authentication guards on all creator social endpoints", async () => {
    const app = new Elysia()
      .onError(({ error, set }) => {
        if (error instanceof UnauthorizedError) {
          set.status = 401;
          return error.message;
        }
        if (error instanceof BadRequestError) {
          set.status = 400;
          return error.message;
        }
        set.status = 500;
        return "Internal Server Error";
      })
      .use(auth)
      .use(socialsEndpoint);

    const cases = [
      { method: "GET", path: "/1/streamers/2/socials" },
      { method: "POST", path: "/1/streamers/2/socials", body: JSON.stringify({ platform: "twitch", value: "creator_one" }) },
      { method: "PUT", path: "/1/streamers/2/socials", body: JSON.stringify({ socials: [{ platform: 0, value: "https://alertbox.org" }] }) },
      { method: "PATCH", path: "/1/streamers/2/socials/10", body: JSON.stringify({ disabled: true }) },
      { method: "DELETE", path: "/1/streamers/2/socials/10" },
    ];

    for (const c of cases) {
      const res = await app.handle(
        new Request(`http://localhost${c.path}`, {
          method: c.method,
          headers: c.body ? { "Content-Type": "application/json" } : {},
          body: c.body,
        }),
      );
      expect([400, 401]).toContain(res.status);
    }
  });
});
