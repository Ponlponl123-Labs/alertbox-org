"use client";

import * as React from "react";
import { useStore } from "zustand";
import { motion, type Variants } from "motion/react";
import { CameraIcon } from "@phosphor-icons/react/dist/ssr";

import { coreStore } from "@/stores/core";
import { cn, getFallbackInitial } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { usePublicProfile } from "./context";
import { PROFILE_FADE_UP } from "./motion";
import { renderSlot } from "./slot";

export interface ProfileAvatarImageProps
  extends React.ComponentProps<typeof AvatarImage> {}

export function ProfileAvatarImage({
  className,
  src,
  ...props
}: ProfileAvatarImageProps) {
  const { profile } = usePublicProfile();
  const resolvedSrc = src ?? profile.avatar;
  if (!resolvedSrc) return null;

  return (
    <AvatarImage
      data-slot="profile-avatar-image"
      src={resolvedSrc}
      className={className}
      {...props}
    />
  );
}

export interface ProfileAvatarFallbackProps
  extends React.ComponentProps<typeof AvatarFallback> {}

export function ProfileAvatarFallback({
  className,
  children,
  ...props
}: ProfileAvatarFallbackProps) {
  const { profile } = usePublicProfile();

  return (
    <AvatarFallback
      data-slot="profile-avatar-fallback"
      className={cn(
        "text-3xl font-bold bg-muted text-foreground/50",
        className,
      )}
      {...props}
    >
      {children ?? getFallbackInitial(profile.displayName || "?")}
    </AvatarFallback>
  );
}

export interface ProfileAvatarEditTriggerProps
  extends Omit<React.ComponentProps<"button">, "children"> {
  render?: React.ReactElement;
  children?: React.ReactNode;
}

export function ProfileAvatarEditTrigger({
  className,
  render,
  children,
  onClick,
  ...props
}: ProfileAvatarEditTriggerProps) {
  const { canEdit, triggerAvatarUpload } = usePublicProfile();
  const lang = useStore(coreStore, (s) => s.lang);
  if (!canEdit) return null;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (!e.defaultPrevented) triggerAvatarUpload();
  };

  if (render) {
    return renderSlot(render, {
      "data-slot": "profile-avatar-edit-trigger",
      onClick: handleClick,
      title: lang.data.app.profile.public_page.change_avatar,
      className,
      ...props,
    });
  }

  return (
    <Button
      type="button"
      variant="ghost"
      data-slot="profile-avatar-edit-trigger"
      onClick={handleClick}
      className={cn(
        "absolute inset-0 z-10 size-full rounded-full bg-black/50 group-hover/avatar:backdrop-blur-[2px] opacity-0 group-hover/avatar:opacity-100 flex flex-col items-center justify-center text-white",
        className,
      )}
      title={lang.data.app.profile.public_page.change_avatar}
      {...props}
    >
      {children ?? (
        <>
          <CameraIcon size={18} weight="bold" />
          <span className="text-[10px] font-semibold mt-0.5">
            {lang.data.common.edit}
          </span>
        </>
      )}
    </Button>
  );
}

export interface ProfileAvatarProps
  extends React.ComponentProps<typeof Avatar> {
  variants?: Variants;
}

export function ProfileAvatar({
  className,
  variants = PROFILE_FADE_UP,
  children,
  ...props
}: ProfileAvatarProps) {
  const { canEdit } = usePublicProfile();

  return (
    <motion.div variants={variants} className="contents">
      <Avatar
        data-slot="profile-avatar"
        data-editable={canEdit || undefined}
        className={cn("size-28 sm:size-32 shadow-inner", className)}
        {...props}
      >
        {children ?? (
          <>
            <ProfileAvatarImage />
            <ProfileAvatarFallback />
            <ProfileAvatarEditTrigger />
          </>
        )}
      </Avatar>
    </motion.div>
  );
}
