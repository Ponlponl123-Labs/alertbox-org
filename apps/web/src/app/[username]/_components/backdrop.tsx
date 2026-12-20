"use client";

import * as React from "react";
import Image from "next/image";
import { useStore } from "zustand";
import { AnimatePresence, motion } from "motion/react";
import { ImageIcon, TrashIcon } from "@phosphor-icons/react/dist/ssr";

import { coreStore } from "@/stores/core";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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
  const { profile, canEdit, triggerBackdropUpload } = usePublicProfile();
  const pp = useStore(coreStore, (s) => s.lang.data.app.profile.public_page);
  if (!canEdit) return null;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (!e.defaultPrevented) triggerBackdropUpload();
  };

  if (render) {
    return renderSlot(render, {
      "data-slot": "profile-backdrop-upload-trigger",
      onClick: handleClick,
      className,
      ...props,
    });
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      data-slot="profile-backdrop-upload-trigger"
      onClick={handleClick}
      className={cn(
        "p-2 gap-0 hover:gap-1.5 justify-start group overflow-hidden h-max rounded-xl text-xs font-semibold backdrop-blur-lg border border-border/60 transition-all ease-out",
        className,
      )}
      {...props}
    >
      {children ?? (
        <>
          <ImageIcon size={14} weight="bold" className="shrink-0" />
          <span className="max-w-0 group-hover:max-w-40 overflow-hidden whitespace-nowrap opacity-0 group-hover:opacity-100 transition-[max-width,opacity] duration-360 ease-out">
            {profile.backdrop ? pp.change_backdrop : pp.upload_backdrop}
          </span>
        </>
      )}
    </Button>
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
  const { profile, canEdit, requestRemoveMedia } = usePublicProfile();
  const pp = useStore(coreStore, (s) => s.lang.data.app.profile.public_page);
  if (!canEdit || !profile.backdrop) return null;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (!e.defaultPrevented) requestRemoveMedia("backdrop");
  };

  if (render) {
    return renderSlot(render, {
      "data-slot": "profile-backdrop-remove-trigger",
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
      data-slot="profile-backdrop-remove-trigger"
      onClick={handleClick}
      className={cn(
        "p-2 gap-0 hover:gap-1.5 justify-start group overflow-hidden h-max rounded-xl text-xs font-semibold backdrop-blur-lg transition-all ease-out",
        className,
      )}
      {...props}
    >
      {children ?? (
        <>
          <TrashIcon size={14} weight="bold" className="shrink-0" />
          <span className="max-w-0 group-hover:max-w-40 overflow-hidden whitespace-nowrap opacity-0 group-hover:opacity-100 transition-[max-width,opacity] duration-360 ease-out">
            {pp.remove_backdrop}
          </span>
        </>
      )}
    </Button>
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
      className={cn(
        "absolute top-3 right-3 z-30 flex items-center gap-1.5 pointer-events-none *:pointer-events-auto",
        className,
      )}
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
  repeat?: boolean;
}

export function ProfileBackdropImage({
  className,
  src,
  alt = "Backdrop",
  repeat = false,
  fill,
  width,
  height,
  onLoad,
  priority = true,
  unoptimized = true,
  ...props
}: ProfileBackdropImageProps) {
  const { profile, isBackdropLoaded, markBackdropLoaded } = usePublicProfile();
  const backdropUrl = src ?? profile.backdrop;
  const [localLoadedUrl, setLocalLoadedUrl] = React.useState<string | null>(null);

  const isLoaded =
    !backdropUrl ||
    (src ? localLoadedUrl === src : isBackdropLoaded || localLoadedUrl === backdropUrl);

  const markLoaded = React.useCallback(
    (url: string) => {
      setLocalLoadedUrl(url);
      if (!src) markBackdropLoaded(url);
    },
    [src, markBackdropLoaded],
  );

  const imgRef = React.useCallback(
    (node: HTMLImageElement | null) => {
      if (node && backdropUrl && node.complete && node.naturalWidth > 0) {
        markLoaded(backdropUrl);
      }
    },
    [backdropUrl, markLoaded],
  );

  if (!backdropUrl) return null;

  const isFill = fill ?? (width === undefined && height === undefined);

  return (
    <>
      <AnimatePresence>
        {!isLoaded && (
          <motion.div
            key="backdrop-skeleton"
            data-slot="profile-backdrop-skeleton"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-0 z-1 overflow-hidden bg-muted/50"
          >
            <motion.div
              aria-hidden
              initial={{ x: "-100%", y: "-100%" }}
              animate={{ x: "100%", y: "100%" }}
              transition={{
                duration: 1.8,
                repeat: Infinity,
                ease: [0.4, 0, 0.2, 1],
              }}
              className="absolute -inset-full bg-[linear-gradient(135deg,transparent_35%,rgba(255,255,255,0.16)_50%,transparent_65%)]"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        key={backdropUrl}
        initial={{
          opacity: 0,
          x: -24,
          y: -24,
          scale: 1.05,
          filter: "blur(16px)",
        }}
        animate={
          isLoaded
            ? {
                opacity: 1,
                x: 0,
                y: 0,
                scale: 1,
                filter: "blur(0px)",
              }
            : {
                opacity: 0,
                x: -24,
                y: -24,
                scale: 1.05,
                filter: "blur(16px)",
              }
        }
        transition={{
          duration: 0.95,
          ease: [0.22, 1, 0.36, 1],
        }}
        className={cn(
          "absolute inset-0 will-change-[transform,opacity,filter]",
          repeat && "bg-repeat bg-top",
          className,
        )}
        style={
          repeat
            ? { backgroundImage: `url(${JSON.stringify(backdropUrl)})` }
            : undefined
        }
      >
        <Image
          ref={imgRef}
          data-slot="profile-backdrop-image"
          src={backdropUrl}
          alt={alt}
          fill={isFill || undefined}
          width={isFill ? undefined : width}
          height={isFill ? undefined : height}
          priority={priority}
          unoptimized={unoptimized}
          onLoad={(e) => {
            markLoaded(backdropUrl);
            onLoad?.(e);
          }}
          className={cn(
            repeat ? "hidden" : "object-cover",
            !repeat && isFill ? "size-full" : undefined,
            className,
          )}
          {...props}
        />
      </motion.div>

      <AnimatePresence>
        {isLoaded && (
          <motion.div
            key={`backdrop-shimmer-${backdropUrl}`}
            aria-hidden
            initial={{ x: "-100%", y: "-100%", opacity: 0.9 }}
            animate={{ x: "100%", y: "100%", opacity: 0 }}
            transition={{
              duration: 1.15,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="pointer-events-none absolute -inset-full z-2 bg-[linear-gradient(135deg,transparent_38%,rgba(255,255,255,0.28)_50%,transparent_62%)]"
          />
        )}
      </AnimatePresence>
    </>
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
