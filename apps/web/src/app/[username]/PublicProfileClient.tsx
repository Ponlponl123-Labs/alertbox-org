"use client";

import type { ComponentType } from "react";
import type { PublicProfileData } from "@/types/profile.types";
import ProfileLayout0 from "./0";
import ProfileLayout1 from "./1";

export type { PublicProfileData } from "@/types/profile.types";

export interface PublicProfileClientProps {
  username: string;
  initialData: PublicProfileData | null;
  isMock?: boolean;
  layoutId?: number;
}

const PROFILE_LAYOUTS: Record<
  number,
  ComponentType<Omit<PublicProfileClientProps, "layoutId">>
> = {
  0: ProfileLayout0,
  1: ProfileLayout1,
};

export default function PublicProfileClient({
  username,
  initialData,
  isMock = false,
  layoutId,
}: PublicProfileClientProps) {
  const resolvedLayoutId = layoutId ?? initialData?.layoutId ?? 0;
  const Layout = PROFILE_LAYOUTS[resolvedLayoutId] ?? ProfileLayout0;
  return <Layout username={username} initialData={initialData} isMock={isMock} />;
}
