"use client";

import * as React from "react";
import Image from "next/image";
import { useStore } from "zustand";
import {
  AnimatePresence,
  motion,
  useIsomorphicLayoutEffect,
  useScroll,
  useTransform,
  type Variants,
} from "motion/react";
import { TrashIcon } from "@phosphor-icons/react/dist/ssr";

import { coreStore } from "@/stores/core";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { usePublicProfile } from "./context";
import { PROFILE_FADE_UP } from "./motion";
import { renderSlot } from "./slot";

export interface ProfileBannerUploadTriggerProps
  extends Omit<React.ComponentProps<"button">, "children"> {
  render?: React.ReactElement;
  children?: React.ReactNode;
}

export function ProfileBannerUploadTrigger({
  className,
  render,
  children,
  onClick,
  ...props
}: ProfileBannerUploadTriggerProps) {
  const { profile, canEdit, triggerBannerUpload } = usePublicProfile();
  const pp = useStore(coreStore, (s) => s.lang.data.app.profile.public_page);
  if (!canEdit) return null;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (!e.defaultPrevented) triggerBannerUpload();
  };

  if (render) {
    return renderSlot(render, {
      "data-slot": "profile-banner-upload-trigger",
      onClick: handleClick,
      className,
      ...props,
    });
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      data-slot="profile-banner-upload-trigger"
      onClick={handleClick}
      className={cn(
        "w-full h-full opacity-0 hover:opacity-50 rounded-none text-xs font-semibold gap-1.5",
        className,
      )}
      {...props}
    >
      {children ?? (
        <span>{profile.banner ? pp.change_banner : pp.upload_banner}</span>
      )}
    </Button>
  );
}

export interface ProfileBannerRemoveTriggerProps
  extends Omit<React.ComponentProps<"button">, "children"> {
  render?: React.ReactElement;
  children?: React.ReactNode;
}

export function ProfileBannerRemoveTrigger({
  className,
  render,
  children,
  onClick,
  ...props
}: ProfileBannerRemoveTriggerProps) {
  const { profile, canEdit, requestRemoveMedia } = usePublicProfile();
  const pp = useStore(coreStore, (s) => s.lang.data.app.profile.public_page);
  if (!canEdit || !profile.banner) return null;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (!e.defaultPrevented) requestRemoveMedia("banner");
  };

  if (render) {
    return renderSlot(render, {
      "data-slot": "profile-banner-remove-trigger",
      onClick: handleClick,
      className,
      ...props,
    });
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="destructive"
      data-slot="profile-banner-remove-trigger"
      onClick={handleClick}
      className={cn(
        "p-2 gap-0 hover:gap-1.5 justify-start group overflow-hidden h-max rounded-xl absolute right-2.5 top-2.5 text-xs font-semibold z-10 backdrop-blur-lg transition-[gap,background-color,color,transform] duration-300 ease-out",
        className,
      )}
      {...props}
    >
      {children ?? (
        <>
          <TrashIcon size={14} weight="bold" className="shrink-0" />
          <span className="max-w-0 group-hover:max-w-40 overflow-hidden whitespace-nowrap opacity-0 group-hover:opacity-100 transition-[max-width,opacity] duration-300 ease-out">
            {pp.remove_banner}
          </span>
        </>
      )}
    </Button>
  );
}

export interface ProfileBannerOverlayProps
  extends React.ComponentProps<"div"> {}

export function ProfileBannerOverlay({
  className,
  children,
  ...props
}: ProfileBannerOverlayProps) {
  return (
    <div
      data-slot="profile-banner-overlay"
      className={cn("absolute inset-0 z-20", className)}
      {...props}
    >
      {children ?? (
        <>
          <ProfileBannerUploadTrigger />
          <ProfileBannerRemoveTrigger />
        </>
      )}
    </div>
  );
}

export interface ProfileBannerFallbackProps
  extends React.ComponentProps<"div"> {}

export function ProfileBannerFallback({
  className,
  ...props
}: ProfileBannerFallbackProps) {
  const { profile } = usePublicProfile();
  if (profile.banner) return null;

  return (
    <div
      data-slot="profile-banner-fallback"
      className={cn(
        "absolute inset-0 bg-linear-to-br from-primary/35 via-primary/15 to-transparent",
        className,
      )}
      {...props}
    />
  );
}

export interface ProfileBannerImageProps
  extends Omit<React.ComponentProps<typeof Image>, "src" | "alt"> {
  src?: string;
  alt?: string;
  variant?: "parallax" | "card";
}

export function ProfileBannerImage({
  className,
  src,
  alt,
  variant,
  fill,
  width,
  height,
  onLoad,
  priority = true,
  unoptimized = true,
  ...props
}: ProfileBannerImageProps) {
  const { profile, isBannerLoaded, markBannerLoaded } = usePublicProfile();
  const bannerLabel = useStore(coreStore, (s) => s.lang.data.common.banner);
  const bannerUrl = src ?? profile.banner;
  if (!bannerUrl) return null;

  const isFill = fill ?? (variant === "parallax" ? false : width === undefined && height === undefined);
  const isCardStyle = variant === "card" || (variant === undefined && isFill);

  return (
    <Image
      data-slot="profile-banner-image"
      src={bannerUrl}
      alt={alt ?? bannerLabel}
      fill={isFill || undefined}
      width={isFill ? undefined : (width ?? 720)}
      height={isFill ? undefined : (height ?? 288)}
      priority={priority}
      unoptimized={unoptimized}
      onLoad={(e) => {
        markBannerLoaded(bannerUrl);
        onLoad?.(e);
      }}
      className={cn(
        "object-cover select-none",
        isCardStyle
          ? cn(
              "transition-all duration-700",
              isBannerLoaded ? "opacity-100 scale-100" : "opacity-0 scale-105",
            )
          : "w-full min-h-96",
        className,
      )}
      {...props}
    />
  );
}

export interface ProfileBannerParallaxProps {
  className?: string;
  offsetY?: [number, number];
  scaleRange?: [number, number, number];
  opacityRange?: [number, number];
  children?: React.ReactNode;
}

export function ProfileBannerParallax({
  className,
  offsetY = [0, 95],
  scaleRange = [1.12, 1, 1.05],
  opacityRange = [1, 0.35],
  children,
}: ProfileBannerParallaxProps) {
  const { profile, isBannerLoaded } = usePublicProfile();
  const bannerUrl = profile.banner;

  const anchorRef = React.useRef<HTMLDivElement>(null);
  const scrollContainerRef = React.useRef<HTMLElement | null>(null);
  const [hasScrollContainer, setHasScrollContainer] = React.useState(false);

  useIsomorphicLayoutEffect(() => {
    if (!anchorRef.current) return;
    const container = anchorRef.current.closest<HTMLElement>(
      '[data-slot="scroll-area-viewport"]',
    );
    scrollContainerRef.current = container;
    setHasScrollContainer(Boolean(container));
  }, []);

  const { scrollY } = useScroll({
    container: hasScrollContainer ? scrollContainerRef : undefined,
  });
  const bannerY = useTransform(scrollY, [0, 300], offsetY);
  const bannerScale = useTransform(scrollY, [-120, 0, 300], scaleRange);
  const bannerOpacity = useTransform(scrollY, [0, 260], opacityRange);

  return (
    <div ref={anchorRef} className="contents">
      <motion.div
        data-slot="profile-banner-parallax"
        style={{ y: bannerY, scale: bannerScale, opacity: bannerOpacity }}
        className={cn("w-full origin-top min-h-96 pointer-events-none", className)}
      >
        <motion.div
          initial={{ scale: 1.14 }}
          animate={{ scale: !bannerUrl || isBannerLoaded ? 1 : 1.14 }}
          exit={{ scale: 1.08 }}
          transition={{
            type: "spring",
            stiffness: 95,
            damping: 22,
            mass: 1.15,
          }}
          className="will-change-transform"
        >
          {children ?? <ProfileBannerImage variant="parallax" />}
        </motion.div>
      </motion.div>
    </div>
  );
}

export interface ProfileBannerProps {
  variant?: "parallax" | "card";
  className?: string;
  variants?: Variants;
  children?: React.ReactNode;
}

export function ProfileBanner({
  variant = "card",
  className,
  variants = PROFILE_FADE_UP,
  children,
}: ProfileBannerProps) {
  const { profile, isBannerLoaded } = usePublicProfile();
  const bannerUrl = profile.banner;

  if (variant === "parallax") {
    return (
      <AnimatePresence mode="popLayout">
        <motion.div
          key={bannerUrl ?? "empty"}
          data-slot="profile-banner"
          data-variant="parallax"
          initial={{ opacity: 0, filter: "blur(6px)" }}
          animate={{
            opacity: !bannerUrl || isBannerLoaded ? 1 : 0,
            filter: !bannerUrl || isBannerLoaded ? "blur(0px)" : "blur(6px)",
          }}
          exit={{ opacity: 0, filter: "blur(6px)" }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            "w-full bg-primary top-0 left-0 z-0 mask-b-from-0% overflow-hidden -mb-48 relative",
            className,
          )}
        >
          {children ?? (
            <>
              <ProfileBannerParallax />
              <ProfileBannerOverlay className="p-1 z-50">
                <ProfileBannerUploadTrigger className="inset-0 scale-110! opacity-0 hover:opacity-40" />
                <ProfileBannerRemoveTrigger className="right-2 top-2" />
              </ProfileBannerOverlay>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    );
  }

  return (
    <motion.div
      data-slot="profile-banner"
      data-variant="card"
      variants={variants}
      className={cn(
        "relative w-full h-44 sm:h-52 md:h-56 rounded-3xl overflow-hidden bg-primary/20 border border-border/60 shadow-xs",
        className,
      )}
    >
      {children ?? (
        <>
          <ProfileBannerImage variant="card" />
          <ProfileBannerFallback />
          <ProfileBannerOverlay />
        </>
      )}
    </motion.div>
  );
}
