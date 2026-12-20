"use client";

import * as React from "react";
import Image from "next/image";

import { cn } from "@/lib/utils";
import { usePublicProfile } from "./context";
import { renderSlot } from "./slot";

export interface ProfileBackdropUploadTriggerProps
  extends Omit<React.ComponentProps<"button">, "children"> {
  render?: React.ReactElement;
  children?: React.ReactNode;
}

export function ProfileBackdropUploadTrigger({
  className,
  render,
  children,
  onClick,
  ...props
}: ProfileBackdropUploadTriggerProps) {
  const { canEdit } = usePublicProfile();
  if (!canEdit) return null;

  if (render) {
    return renderSlot(render, {
      "data-slot": "profile-backdrop-upload-trigger",
      onClick,
      className,
      ...props,
    });
  }

  return (
    <button
      type="button"
      data-slot="profile-backdrop-upload-trigger"
      onClick={onClick}
      className={cn(className)}
      {...props}
    >
      {children}
    </button>
  );
}

export interface ProfileBackdropRemoveTriggerProps
  extends Omit<React.ComponentProps<"button">, "children"> {
  render?: React.ReactElement;
  children?: React.ReactNode;
}

export function ProfileBackdropRemoveTrigger({
  className,
  render,
  children,
  onClick,
  ...props
}: ProfileBackdropRemoveTriggerProps) {
  const { profile, canEdit } = usePublicProfile();
  if (!canEdit || !profile.backdrop) return null;

  if (render) {
    return renderSlot(render, {
      "data-slot": "profile-backdrop-remove-trigger",
      onClick,
      className,
      ...props,
    });
  }

  return (
    <button
      type="button"
      data-slot="profile-backdrop-remove-trigger"
      onClick={onClick}
      className={cn(className)}
      {...props}
    >
      {children}
    </button>
  );
}

export interface ProfileBackdropOverlayProps
  extends React.ComponentProps<"div"> {}

export function ProfileBackdropOverlay({
  className,
  children,
  ...props
}: ProfileBackdropOverlayProps) {
  return (
    <div
      data-slot="profile-backdrop-overlay"
      className={cn(className)}
      {...props}
    >
      {children ?? (
        <>
          <ProfileBackdropUploadTrigger />
          <ProfileBackdropRemoveTrigger />
        </>
      )}
    </div>
  );
}

export interface ProfileBackdropFallbackProps
  extends React.ComponentProps<"div"> {}

export function ProfileBackdropFallback({
  className,
  ...props
}: ProfileBackdropFallbackProps) {
  const { profile } = usePublicProfile();
  if (profile.backdrop) return null;

  return (
    <div
      data-slot="profile-backdrop-fallback"
      className={cn(className)}
      {...props}
    />
  );
}

export interface ProfileBackdropImageProps
  extends Omit<React.ComponentProps<typeof Image>, "src" | "alt"> {
  src?: string;
  alt?: string;
}

export function ProfileBackdropImage({
  className,
  src,
  alt = "Backdrop",
  fill,
  width,
  height,
  priority = true,
  unoptimized = true,
  ...props
}: ProfileBackdropImageProps) {
  const { profile } = usePublicProfile();
  const backdropUrl = src ?? profile.backdrop;
  if (!backdropUrl) return null;

  const isFill = fill ?? (width === undefined && height === undefined);

  return (
    <Image
      data-slot="profile-backdrop-image"
      src={backdropUrl}
      alt={alt}
      fill={isFill || undefined}
      width={isFill ? undefined : width}
      height={isFill ? undefined : height}
      priority={priority}
      unoptimized={unoptimized}
      className={cn(className)}
      {...props}
    />
  );
}

export interface ProfileBackdropProps extends React.ComponentProps<"div"> {}

export function ProfileBackdrop({
  className,
  children,
  ...props
}: ProfileBackdropProps) {
  return (
    <div data-slot="profile-backdrop" className={cn(className)} {...props}>
      {children ?? (
        <>
          <ProfileBackdropImage />
          <ProfileBackdropFallback />
          <ProfileBackdropOverlay />
        </>
      )}
    </div>
  );
}
