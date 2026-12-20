import type { SocialLinkRecord } from "./api";

export interface Organization {
  id: string;
  type?: "COMMUNITY" | "ENTERPRISE";
  name: string;
  slug: string;
  avatar: string | null;
  banner?: string | null;
  role?: "OWNER" | "ADMIN" | "MANAGER" | "EDITOR" | "VIEWER" | "MEMBER";
  permissions?: string;
  memberCount?: number;
  streamers: Streamer[];
  joinedAt?: string;
}

export interface OrganizationMember {
  id: string;
  userId: string;
  orgId: string;
  role: "OWNER" | "ADMIN" | "MANAGER" | "EDITOR" | "VIEWER" | "MEMBER";
  permissions: string;
  organization: Organization;
}

export interface Streamer extends Profile {
  orgId?: string;
  widgets?: Widget[];
  permissions?: number;
  isAssigned?: boolean;
}

export interface User {
  id: string;
  type?: "REGULAR" | "SUPPORTER" | "OPERATOR";
  email: string;
  name?: string | null;
  displayName?: string | null;
  avatar?: string | null;
  createWith: string;
  createdAt: string;
  updatedAt: string;
  disabledAt: string | null;
  deletedAt: string | null;
  memberships?: OrganizationMember[];
}

export interface Profile {
  id: string;
  name: string;
  displayName: string;
  bio: string | null;
  avatar: string | null;
  banner: string | null;
  backdrop?: string | null;
  options: number;
  badges: number;
  accentColor: number;
  layoutId?: number;
  layoutOption?: number;
  uri: string | null;
  uriCooldownEnd: string | null;
  publishedAt: string | null;
  twitch: string | null;
  youtube: string | null;
  twitter: string | null;
  facebook: string | null;
  reddit: string | null;
  discord: string | null;
  socials?: SocialLinkRecord[] | null;
  defaultDonorName: string;
  defaultDonorAmount: number;
  defaultDonorAvatar: string | null;
  currency: number | null;
  minTipAmount: number;
  maxTipAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface LiveProfileData {
  displayName?: string;
  bio?: string | null;
  avatar?: string | null;
  banner?: string | null;
  twitch?: string | null;
  youtube?: string | null;
  twitter?: string | null;
  facebook?: string | null;
  reddit?: string | null;
  discord?: string | null;
  accentColor?: number;
}

export interface Widget {
  id: string;
  type: "ALERTBOX" | "TIPJAR" | "GOALBAR";
  token: string;
  alertbox?: AlertboxSetting | null;
  createdAt: string;
  updatedAt: string;
}

export interface AlertboxSetting {
  id: string;
  globalVolume: number;
  events: AlertboxEvent[];
}

export interface AlertboxEvent {
  id: string;
  eventType: "TIP" | "MEMBERSHIP" | "MERCH" | "FOLLOW";
  isEnabled: string | null;
  disabledAt: string | null;
  minTip: number;
  isAlwaysShow: string | null;
  deletedAt: string | null;
  prefix: string | null;
  subfix: string | null;
  messageLayout: string | null;
  minVisibleDuration: number;
  animIn: string | null;
  animOut: string | null;
  animInDuration: number;
  animOutDuration: number;
  image: string | null;
  sound: string | null;
  soundVolume: number;
  fontFamily: string | null;
  fontSize: number;
  fontWeight: number;
  textColor: number;
  accentColor: number;
  subfixColor: number;
  textShadowColor: number;
  textShadowSize: number;
  outlineColor: number;
  outlineSize: number;
  ttsEnabled: boolean;
  ttsMinTip: number;
  ttsVoice: string | null;
  ttsVolume: number;
  ttsSpeed: number;
  ttsPitch: number;
  ttsDelay: number;
  ttsOptions: number;
  updatedAt: string;
}

export interface Connections {
  stripe: string | null;
  bmac: { username: string; secret: string } | null;
  kofi: { username: string; secret: string } | null;
  xendit: string | null;
  ffp: string | null;
  youtube: string | null;
  facebook: string | null;
  twitch: string | null;
  patreon: string | null;
  streamlabs: boolean;
  discord?: boolean | null;
  disabled?: Record<string, boolean>;
}

export interface Device {
  id: string;
  createdAt: string;
  disabledAt: string | null;
  expiresAt: string;
  ipAddress: string;
  userAgent: string;
  platform: string | null;
  platformMajor: string | null;
  platformVersion: string | null;
  platformType: string | null;
  cpuArchitecture: string | null;
  deviceModel: string | null;
  deviceType: string | null;
  deviceVendor: string | null;
  asn: string | null;
  city: string | null;
  continentCode: string | null;
  country: string | null;
  countryCode: string | null;
  countryCodeIso3: string | null;
  isp: string | null;
  latitude: number | null;
  longitude: number | null;
  postal: string | null;
  region: string | null;
  regionCode: string | null;
  os: string | null;
  osVersion: string | null;
  lastUsed: string | null;
  isThisDevice: boolean;
  isRevoked?: boolean;
}
