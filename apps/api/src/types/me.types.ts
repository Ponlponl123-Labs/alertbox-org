import type { Selectable } from "kysely";
import type { OrgRole, OrgType, Streamer, UserType, WidgetType } from "@/db";
import type { basicUserSelect } from "@/consts/session";

export interface MeOptions {
  cache?: boolean;
}

export interface SessionMetadata {
  method: string;
  userAgent: string;
  ipAddress: string;
}

export interface PureUser {
  id: bigint;
  type: UserType;
  email: string;
  name: string | null;
  displayName: string | null;
  avatar: string | null;
  createWith: string;
  createdAt: Date | string;
  violationLevel: number;
  disabledAt: Date | string | null;
  deletedAt: Date | string | null;
}

export interface UserStreamerWidget {
  id: string;
  streamerId: string;
  type: WidgetType;
  token: string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface UserStreamerIntegration {
  id: string;
  orgId: string;
  streamerId: string;
  stripe: boolean;
  bmac: boolean;
  kofi: boolean;
  xendit: boolean;
  ffp: boolean;
  streamlabs: boolean;
  kofiUsername: string | null;
  bmacUsername: string | null;
}

export type UserStreamer = Omit<Selectable<Streamer>, "id" | "orgId"> & {
  id: string;
  orgId: string;
  widgets: UserStreamerWidget[];
  permissions: number;
  isAssigned: boolean;
  integration: UserStreamerIntegration | null;
};

export interface UserOrganization {
  id: string;
  type: OrgType;
  name: string;
  slug: string;
  avatar: string | null;
  banner: string | null;
  ownerId: string;
  memberCount: number;
  createdAt: Date | string;
  streamers: UserStreamer[];
}

export interface UserMembership {
  id: string;
  orgId: string;
  userId: string;
  role: OrgRole;
  permissions: bigint | number;
  createdAt: Date | string;
  organization: UserOrganization;
}

export interface FullUserData extends PureUser {
  memberships: UserMembership[];
}

export type UserSelect = {
  readonly [K in keyof FullUserData]?: K extends "memberships"
    ? boolean | { readonly [key: string]: unknown }
    : boolean;
};

export type SelectedUserData<S extends UserSelect = typeof basicUserSelect> =
  Pick<FullUserData, "id"> & {
    [K in keyof S & keyof FullUserData as S[K] extends false | undefined
      ? never
      : K]: FullUserData[K];
  };
