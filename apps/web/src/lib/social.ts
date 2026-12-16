import { SOCIAL_PLATFORMS } from "@/consts/social";
import type { SocialItem, SocialLinkRecord, SocialsInput } from "@/types/social.types";
import { getSocialUrl } from "@/lib/utils";

const PLATFORM_BY_KEY = new Map(SOCIAL_PLATFORMS.map((p) => [p.key as string, p]));
const PLATFORM_BY_CODE = new Map(SOCIAL_PLATFORMS.map((p) => [p.code as number, p]));

export function getActiveSocials(socials?: SocialsInput): SocialItem[] {
  if (!socials) return [];

  const recordList: SocialLinkRecord[] | null = Array.isArray(socials)
    ? socials
    : Array.isArray(socials.socials)
      ? socials.socials
      : null;

  if (recordList) {
    const items: SocialItem[] = [];
    for (const row of recordList) {
      if (row.disabledAt) continue;
      const meta =
        PLATFORM_BY_KEY.get(row.platformName?.toLowerCase() ?? "") ??
        PLATFORM_BY_CODE.get(row.platform);
      if (!meta) continue;
      const url = getSocialUrl(meta.key, row.value);
      if (!url) continue;
      items.push({
        id: row.id,
        key: meta.key,
        label: row.label?.trim() || meta.label,
        value: row.value,
        url,
        icon: meta.icon,
        hoverClass: meta.hoverClass,
      });
    }
    return items;
  }

  const items: SocialItem[] = [];
  for (const platform of SOCIAL_PLATFORMS) {
    const rawVal = (socials as Record<string, unknown>)[platform.key];
    if (!rawVal || typeof rawVal !== "string" || !rawVal.trim()) continue;
    const url = getSocialUrl(platform.key, rawVal);
    if (!url) continue;

    items.push({
      key: platform.key,
      label: platform.label,
      value: rawVal,
      url,
      icon: platform.icon,
      hoverClass: platform.hoverClass,
    });
  }

  return items;
}
