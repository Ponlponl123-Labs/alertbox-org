import { allowed_social } from "@/consts/regex";
import {
  MAX_SOCIAL_LABEL_LENGTH,
  MAX_SOCIAL_VALUE_LENGTH,
  SOCIAL_PLATFORM_ALIASES,
  SOCIAL_PLATFORM_NAMES,
  SocialPlatform,
  type SocialPlatformValue,
} from "@/consts/social";

const DISCORD_SLUG_RE = /^[a-zA-Z0-9_-]{2,64}$/;
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;
const PRIVATE_HOST_RE = /^(localhost$|127\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|169\.254\.|0\.0\.0\.0$|\[::1\]$|::1$)/i;

export function resolveSocialPlatform(input: number | string): SocialPlatformValue | null {
  if (typeof input === "number") {
    return Object.prototype.hasOwnProperty.call(SOCIAL_PLATFORM_NAMES, input)
      ? (input as SocialPlatformValue)
      : null;
  }
  const clean = input.trim().toLowerCase();
  if (/^\d+$/.test(clean)) {
    const n = Number(clean);
    return Object.prototype.hasOwnProperty.call(SOCIAL_PLATFORM_NAMES, n)
      ? (n as SocialPlatformValue)
      : null;
  }
  return SOCIAL_PLATFORM_ALIASES[clean] ?? null;
}

export function isValidHttpsUrl(raw: string): boolean {
  if (!raw.startsWith("https://") || raw.length > MAX_SOCIAL_VALUE_LENGTH || CONTROL_CHAR_RE.test(raw)) {
    return false;
  }
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    if (u.username || u.password) return false;
    const host = u.hostname.toLowerCase();
    if (!host || !host.includes(".") || PRIVATE_HOST_RE.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}

export function validateSocialValue(platform: SocialPlatformValue, rawValue: string): string | null {
  const value = rawValue.trim();
  if (!value || value.length > MAX_SOCIAL_VALUE_LENGTH || CONTROL_CHAR_RE.test(value)) {
    return null;
  }

  if (platform === SocialPlatform.CUSTOM) {
    return isValidHttpsUrl(value) ? value : null;
  }

  if (value.includes("://")) {
    return isValidHttpsUrl(value) ? value : null;
  }

  if (platform === SocialPlatform.DISCORD) {
    return DISCORD_SLUG_RE.test(value) ? value : null;
  }

  return allowed_social.test(value) ? value : null;
}

export function sanitizeSocialLabel(raw?: string | null): string | null {
  if (raw == null) return null;
  const trimmed = raw.trim().replace(CONTROL_CHAR_RE, "");
  return trimmed ? trimmed.slice(0, MAX_SOCIAL_LABEL_LENGTH) : null;
}

export interface SerializedSocialLink {
  id: string;
  platform: SocialPlatformValue;
  platformName: string;
  label: string | null;
  value: string;
  sortOrder: number;
  disabledAt?: string | null;
}

export function serializeSocialLink(
  row: {
    id: bigint | number;
    platform: number;
    label: string | null;
    value: string;
    sortOrder: number;
    disabledAt?: Date | string | null;
  },
  includeDisabledAt = false,
): SerializedSocialLink {
  const platform = (
    Object.prototype.hasOwnProperty.call(SOCIAL_PLATFORM_NAMES, row.platform)
      ? row.platform
      : SocialPlatform.CUSTOM
  ) as SocialPlatformValue;

  const base: SerializedSocialLink = {
    id: String(row.id),
    platform,
    platformName: SOCIAL_PLATFORM_NAMES[platform],
    label: row.label ?? null,
    value: row.value,
    sortOrder: Number(row.sortOrder ?? 0),
  };

  if (includeDisabledAt) {
    base.disabledAt = row.disabledAt
      ? row.disabledAt instanceof Date
        ? row.disabledAt.toISOString()
        : String(row.disabledAt)
      : null;
  }

  return base;
}

export function extractLegacySocialFields(links: SerializedSocialLink[]) {
  const pick = (p: SocialPlatformValue) =>
    links.find((l) => l.platform === p && !l.disabledAt)?.value ?? null;
  return {
    twitch: pick(SocialPlatform.TWITCH),
    youtube: pick(SocialPlatform.YOUTUBE),
    twitter: pick(SocialPlatform.TWITTER),
    facebook: pick(SocialPlatform.FACEBOOK),
    reddit: pick(SocialPlatform.REDDIT),
    discord: pick(SocialPlatform.DISCORD),
  };
}
