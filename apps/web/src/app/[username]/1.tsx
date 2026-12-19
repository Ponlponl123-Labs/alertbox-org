"use client";

import type { PublicProfileData } from "@/types/profile.types";

export interface ProfileLayoutProps {
  username: string;
  initialData: PublicProfileData | null;
  isMock?: boolean;
}

export default function ProfileLayout1({
  username,
  initialData,
  isMock = false,
}: ProfileLayoutProps) {
  void username;
  void initialData;
  void isMock;
  return null;
}
