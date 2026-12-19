import type { ReactNode } from "react";

export type CropType = "avatar" | "banner";
export type TransferStep = 1 | 2;

export interface InviteRoleOption {
  value: string;
  label: string;
  desc: string;
  badgeStyle: string;
}

export interface OrgPermItem {
  bit: bigint;
  key: string;
  name: string;
  desc: string;
}

export interface OrgPermDefinition {
  category: string;
  icon: ReactNode;
  color: string;
  perms: OrgPermItem[];
}

export interface StreamerPermDefinition {
  key: string;
  bit: number;
  name: string;
  desc: string;
}
