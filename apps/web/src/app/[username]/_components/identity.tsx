"use client";

import * as React from "react";
import { useStore } from "zustand";
import { motion, type Variants } from "motion/react";
import { SealCheckIcon } from "@phosphor-icons/react";

import { coreStore } from "@/stores/core";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input as ShadcnInput } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PencilEdit02 } from "@/components/animate-ui/icons/hugeicons/pencil-edit-02";
import {
  usePublicProfile,
  type PublicProfileContextValue,
} from "./context";
import { PROFILE_FADE_UP } from "./motion";
import { renderSlot } from "./slot";

export function ProfileVerifiedBadge({ className }: { className?: string }) {
  const { isVerified } = usePublicProfile();
  const officialLabel = useStore(
    coreStore,
    (s) => s.lang.data.app.profile.preview.official_account,
  );
  if (!isVerified) return null;

  return (
    <Tooltip>
      <TooltipTrigger>
        <SealCheckIcon
          data-slot="profile-verified-badge"
          className={cn(
            "size-6 sm:size-7 text-primary shrink-0 select-none cursor-pointer",
            className,
          )}
          weight="fill"
        />
      </TooltipTrigger>
      <TooltipContent className="rounded-2xl">
        <p className="font-sans">{officialLabel}</p>
      </TooltipContent>
    </Tooltip>
  );
}

export interface ProfileNameEditTriggerProps
  extends Omit<React.ComponentProps<"button">, "children"> {
  render?: React.ReactElement;
  children?: React.ReactNode;
}

export function ProfileNameEditTrigger({
  className,
  render,
  children,
  onClick,
  ...props
}: ProfileNameEditTriggerProps) {
  const { canEdit, isEditingName, setIsEditingName } = usePublicProfile();
  if (!canEdit || isEditingName) return null;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (!e.defaultPrevented) setIsEditingName(true);
  };

  if (render) {
    return renderSlot(render, {
      "data-slot": "profile-name-edit-trigger",
      onClick: handleClick,
      "aria-label": "Edit display name",
      className,
      ...props,
    });
  }

  return (
    <button
      type="button"
      data-slot="profile-name-edit-trigger"
      onClick={handleClick}
      className={cn(
        "inline-flex items-center justify-center text-foreground/40 hover:text-foreground transition-colors cursor-pointer",
        className,
      )}
      aria-label="Edit display name"
      {...props}
    >
      {children ?? <PencilEdit02 size={16} />}
    </button>
  );
}

export interface ProfileNameInputProps
  extends Omit<
    React.ComponentProps<typeof ShadcnInput>,
    "value" | "onChange" | "onKeyDown"
  > {
  align?: "left" | "center";
  onKeyDown?: React.ComponentProps<typeof ShadcnInput>["onKeyDown"];
}

export function ProfileNameInput({
  className,
  align = "left",
  onKeyDown,
  ...props
}: ProfileNameInputProps) {
  const {
    profile,
    isEditingName,
    displayName,
    setDisplayName,
    saveBasic,
    cancelNameEdit,
  } = usePublicProfile();
  const pp = useStore(coreStore, (s) => s.lang.data.app.profile.public_page);
  if (!isEditingName) return null;

  return (
    <ShadcnInput
      data-slot="profile-name-input"
      type="text"
      autoFocus
      placeholder={profile.displayName || pp.display_name_placeholder}
      value={displayName}
      onChange={(e) => setDisplayName(e.target.value)}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented) return;
        if (e.key === "Enter") {
          e.preventDefault();
          saveBasic();
        } else if (e.key === "Escape") {
          cancelNameEdit();
        }
      }}
      maxLength={64}
      className={cn(
        "text-2xl sm:text-4xl font-extrabold tracking-tight rounded-lg font-heading h-auto! py-0.5! px-2! border-foreground/20 bg-background/50 backdrop-blur-md w-full",
        align === "center" && "text-center",
        className,
      )}
      {...props}
    />
  );
}

export interface ProfileNameEditProps extends React.ComponentProps<"div"> {
  align?: "left" | "center";
}

export function ProfileNameEdit({
  className,
  align = "left",
  children,
  ...props
}: ProfileNameEditProps) {
  const { isEditingName } = usePublicProfile();
  if (!isEditingName) return null;

  return (
    <div
      data-slot="profile-name-edit"
      className={cn(
        "flex items-center gap-2 mt-4 w-full",
        align === "center" ? "justify-center max-w-md" : "max-w-xl",
        className,
      )}
      {...props}
    >
      {children ?? <ProfileNameInput align={align} />}
    </div>
  );
}

export interface ProfileNameValueProps extends React.ComponentProps<"h1"> {
  align?: "left" | "center";
  editable?: boolean;
}

export function ProfileNameValue({
  className,
  align = "left",
  editable = true,
  onClick,
  children,
  ...props
}: ProfileNameValueProps) {
  const { profile, canEdit, isEditingName, setIsEditingName } =
    usePublicProfile();
  const pp = useStore(coreStore, (s) => s.lang.data.app.profile.public_page);
  if (isEditingName) return null;

  const canInlineClick = canEdit && editable;

  return (
    <h1
      data-slot="profile-name-value"
      data-editable={canInlineClick || undefined}
      className={cn(
        "text-2xl sm:text-4xl font-extrabold tracking-tight mt-4 text-foreground font-heading flex items-center gap-2 select-none",
        align === "center" && "justify-center text-center",
        canInlineClick &&
          "px-2 py-0.5 hover:bg-foreground/10 rounded-lg transition-interactive cursor-pointer group",
        className,
      )}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented && canInlineClick) setIsEditingName(true);
      }}
      {...props}
    >
      <span>{profile.displayName || pp.display_name_placeholder}</span>
      {children}
    </h1>
  );
}

export interface ProfileNameProps {
  className?: string;
  align?: "left" | "center";
  editable?: boolean;
  showVerified?: boolean;
  variants?: Variants;
  children?: React.ReactNode;
}

export function ProfileName({
  className,
  align = "left",
  editable = true,
  showVerified = true,
  variants = PROFILE_FADE_UP,
  children,
}: ProfileNameProps) {
  const { isEditingName } = usePublicProfile();

  return (
    <motion.div
      data-slot="profile-name"
      data-editing={isEditingName || undefined}
      variants={variants}
      className={cn(
        "w-full flex flex-col",
        align === "center" ? "items-center" : "items-start",
        className,
      )}
    >
      {children ?? (
        <>
          <ProfileNameValue align={align} editable={editable}>
            {showVerified && <ProfileVerifiedBadge />}
          </ProfileNameValue>
          <ProfileNameEdit align={align}>
            <ProfileNameInput align={align} />
            {showVerified && <ProfileVerifiedBadge />}
          </ProfileNameEdit>
        </>
      )}
    </motion.div>
  );
}

export interface ProfileHandleProps {
  className?: string;
  prefix?: string;
  variants?: Variants;
}

export function ProfileHandle({
  className,
  prefix = "@",
  variants = PROFILE_FADE_UP,
}: ProfileHandleProps) {
  const { profile } = usePublicProfile();
  return (
    <motion.span
      data-slot="profile-handle"
      variants={variants}
      className={cn(
        "text-xs sm:text-sm text-foreground/45 font-medium mt-1 select-none",
        className,
      )}
    >
      {prefix}
      {profile.name || "username"}
    </motion.span>
  );
}

export type ProfileBadgeItem = PublicProfileContextValue["badges"][number];

export interface ProfileBadgeProps extends React.ComponentProps<typeof Badge> {
  badge: ProfileBadgeItem;
  iconClassName?: string;
}

export function ProfileBadge({
  badge,
  className,
  iconClassName,
  children,
  ...props
}: ProfileBadgeProps) {
  const Icon = badge.icon;
  return (
    <Badge
      data-slot="profile-badge"
      variant="default"
      className={cn(
        "text-xs px-2 py-0.5 h-auto gap-1 rounded-md border-0 font-semibold select-none",
        badge.className,
        "bg-primary/10 hover:bg-primary/15 text-primary",
        className,
      )}
      {...props}
    >
      {children ?? (
        <>
          <Icon
            className={cn("size-3.5 shrink-0", iconClassName)}
            weight="fill"
          />
          {badge.label}
        </>
      )}
    </Badge>
  );
}

export interface ProfileBadgesProps {
  className?: string;
  variants?: Variants;
  children?: (badge: ProfileBadgeItem) => React.ReactNode;
}

export function ProfileBadges({
  className,
  variants = PROFILE_FADE_UP,
  children,
}: ProfileBadgesProps) {
  const { badges } = usePublicProfile();
  if (badges.length === 0) return null;

  return (
    <motion.div
      data-slot="profile-badges"
      variants={variants}
      className={cn("flex flex-wrap gap-1.5 mt-3", className)}
    >
      {badges.map((badge) =>
        children ? (
          <React.Fragment key={badge.name}>{children(badge)}</React.Fragment>
        ) : (
          <ProfileBadge key={badge.name} badge={badge} />
        ),
      )}
    </motion.div>
  );
}
