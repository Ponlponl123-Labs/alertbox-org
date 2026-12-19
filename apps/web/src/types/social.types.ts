import type { SOCIAL_PLATFORMS } from "@/consts/domain/social";
import type { SocialLinkRecord } from "./api";

export type SocialPlatformKey = (typeof SOCIAL_PLATFORMS)[number]["key"];

export interface SocialItem {
  id?: string;
  key: SocialPlatformKey;
  label: string;
  value: string;
  url: string;
  icon: (typeof SOCIAL_PLATFORMS)[number]["icon"];
  hoverClass: string;
}

export type SocialsInput =
  | SocialLinkRecord[]
  | ({ [key in SocialPlatformKey]?: string | null | undefined } & {
      socials?: SocialLinkRecord[] | null;
    })
  | {
      socials?: SocialLinkRecord[] | null;
      [key: string]: unknown;
    }
  | null
  | undefined;

export interface SocialLinksProps {
  socials?: SocialsInput;
  className?: string;
  buttonClassName?: string;
  iconSize?: number;
  colored?: boolean;
}
