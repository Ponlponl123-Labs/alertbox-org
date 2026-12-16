export const SocialOwnerType = {
  STREAMER: 1,
  ORG: 2,
  USER: 3,
} as const;

export type SocialOwnerTypeValue = (typeof SocialOwnerType)[keyof typeof SocialOwnerType];

export const SocialPlatform = {
  CUSTOM: 0,
  TWITCH: 1,
  YOUTUBE: 2,
  TWITTER: 3,
  FACEBOOK: 4,
  INSTAGRAM: 5,
  TIKTOK: 6,
  DISCORD: 7,
  REDDIT: 8,
  GITHUB: 9,
} as const;

export type SocialPlatformValue = (typeof SocialPlatform)[keyof typeof SocialPlatform];

export const SOCIAL_PLATFORM_NAMES: Record<SocialPlatformValue, string> = {
  [SocialPlatform.CUSTOM]: "custom",
  [SocialPlatform.TWITCH]: "twitch",
  [SocialPlatform.YOUTUBE]: "youtube",
  [SocialPlatform.TWITTER]: "twitter",
  [SocialPlatform.FACEBOOK]: "facebook",
  [SocialPlatform.INSTAGRAM]: "instagram",
  [SocialPlatform.TIKTOK]: "tiktok",
  [SocialPlatform.DISCORD]: "discord",
  [SocialPlatform.REDDIT]: "reddit",
  [SocialPlatform.GITHUB]: "github",
};

export const SOCIAL_PLATFORM_ALIASES: Record<string, SocialPlatformValue> = {
  custom: SocialPlatform.CUSTOM,
  link: SocialPlatform.CUSTOM,
  website: SocialPlatform.CUSTOM,
  twitch: SocialPlatform.TWITCH,
  twitchtv: SocialPlatform.TWITCH,
  youtube: SocialPlatform.YOUTUBE,
  yt: SocialPlatform.YOUTUBE,
  twitter: SocialPlatform.TWITTER,
  x: SocialPlatform.TWITTER,
  facebook: SocialPlatform.FACEBOOK,
  fb: SocialPlatform.FACEBOOK,
  instagram: SocialPlatform.INSTAGRAM,
  ig: SocialPlatform.INSTAGRAM,
  tiktok: SocialPlatform.TIKTOK,
  discord: SocialPlatform.DISCORD,
  reddit: SocialPlatform.REDDIT,
  github: SocialPlatform.GITHUB,
};

export const MAX_SOCIAL_LINKS_PER_OWNER = 12;
export const MAX_SOCIAL_VALUE_LENGTH = 320;
export const MAX_SOCIAL_LABEL_LENGTH = 64;
