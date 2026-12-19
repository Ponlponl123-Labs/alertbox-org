/**
 * @file Instance & Deployment Identity Verification (`apps/api/src/utils/infra/instance.ts`)
 *
 * Strictly verifies whether the running backend is the official AlertBox.org production
 * deployment or a community self-hosted instance using parsed URL host/protocol validation.
 *
 * This module prevents environment spoofing (such as query/path/userinfo injection or
 * lookalike hostnames) and ensures clear separation between official AlertBox.org Foundation
 * infrastructure and independent community deployments.
 */

import { isDev } from "@/config/env";

const DEFAULT_DEV_CDN = "http://127.0.0.1:3001/public/uploads";

const OFFICIAL_CDN_HOSTS = new Set(["static.ponlponl123.com"]);
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

function parseSafeUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.username || parsed.password) return null;
    return parsed;
  } catch {
    return null;
  }
}

function normalizeHost(url: URL): string {
  return url.hostname.toLowerCase().replace(/\.$/, "");
}

function isLoopbackUrl(url: URL): boolean {
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  return LOOPBACK_HOSTS.has(normalizeHost(url));
}

function isOfficialCdnUrl(url: URL): boolean {
  if (url.protocol !== "https:") return false;
  if (url.port && url.port !== "443") return false;
  return OFFICIAL_CDN_HOSTS.has(normalizeHost(url));
}

/**
 * Determines whether this runtime is the official AlertBox.org production deployment.
 *
 * Open-Source & Brand Integrity Notice:
 * This software is open-source under the Ponlponl123 Labs License (MIT). Anyone is free
 * to clone, inspect, modify, and self-host this project in accordance with community
 * guidelines, good-faith etiquette, and social responsibility.
 *
 * This guard exists strictly to protect against unauthorized cloning or modification that
 * impersonates Ponlponl123 Labs or the AlertBox.org Foundation. Official production identity
 * is verified via strict HTTPS URL hostname matching; `ACT_AS` overrides are permitted only
 * in local development against loopback hosts. Community self-hosted instances automatically
 * run with tenant quotas unlocked and distinct instance identity.
 */
export const isAlertboxProduction = (): boolean => {
  const rawCdn = process.env.CDN_BASE_URL || DEFAULT_DEV_CDN;
  const parsed = parseSafeUrl(rawCdn);
  if (!parsed) return false;

  if (isDev && isLoopbackUrl(parsed)) {
    const actAs = (process.env.ACT_AS || "").toLowerCase().trim();
    if (actAs === "self") return false;
    if (actAs === "prod") return true;
  }

  return isOfficialCdnUrl(parsed);
};

export const isSelfHosted = (): boolean => !isAlertboxProduction();
