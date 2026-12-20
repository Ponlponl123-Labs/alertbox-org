"use client";

import type { ComponentType } from "react";
import type { PublicProfileData } from "@/types/profile.types";
import { PublicProfileShell } from "./_components";
import ProfileLayout0, { SkeletonPreview as SkeletonPreview0 } from "./0";
import ProfileLayout1, { SkeletonPreview as SkeletonPreview1 } from "./1";
import ProfileLayout2, { SkeletonPreview as SkeletonPreview2 } from "./2";

export type { PublicProfileData } from "@/types/profile.types";

export interface PublicProfileClientProps {
  username: string;
  initialData: PublicProfileData | null;
  isMock?: boolean;
  layoutId?: number;
}

export interface LayoutSkeletonPreviewProps {
  layoutId: number;
  selected?: boolean;
  accentColor?: string;
}

const PROFILE_LAYOUTS: Record<number, ComponentType> = {
  0: ProfileLayout0,
  1: ProfileLayout1,
  2: ProfileLayout2,
};

const PROFILE_SKELETONS: Record<
  number,
  ComponentType<Omit<LayoutSkeletonPreviewProps, "layoutId">>
> = {
  0: SkeletonPreview0,
  1: SkeletonPreview1,
  2: SkeletonPreview2,
};

export function LayoutSkeletonPreview({
  layoutId,
  selected = false,
  accentColor = "#6366f1",
}: LayoutSkeletonPreviewProps) {
  const Preview = PROFILE_SKELETONS[layoutId] ?? SkeletonPreview0;
  return <Preview selected={selected} accentColor={accentColor} />;
}

export default function PublicProfileClient({
  username,
  initialData,
  isMock = false,
  layoutId,
}: PublicProfileClientProps) {
  const resolvedLayoutId = layoutId ?? initialData?.layoutId ?? 0;
  const Layout = PROFILE_LAYOUTS[resolvedLayoutId] ?? ProfileLayout0;

  return (
    <PublicProfileShell
      username={username}
      initialData={initialData}
      isMock={isMock}
    >
      <Layout />
    </PublicProfileShell>
  );
}
