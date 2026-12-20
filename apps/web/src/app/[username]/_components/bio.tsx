"use client";

import * as React from "react";
import { useStore } from "zustand";
import { motion, type Variants } from "motion/react";

import { coreStore } from "@/stores/core";
import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { PencilEdit02 } from "@/components/animate-ui/icons/hugeicons/pencil-edit-02";
import { usePublicProfile } from "./context";
import { PROFILE_FADE_UP } from "./motion";
import { renderSlot } from "./slot";

export interface ProfileBioEditTriggerProps
  extends Omit<React.ComponentProps<"button">, "children"> {
  render?: React.ReactElement;
  children?: React.ReactNode;
}

export function ProfileBioEditTrigger({
  className,
  render,
  children,
  onClick,
  ...props
}: ProfileBioEditTriggerProps) {
  const { canEdit, isEditingBio, setIsEditingBio } = usePublicProfile();
  if (!canEdit || isEditingBio) return null;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onClick?.(e);
    if (!e.defaultPrevented) setIsEditingBio(true);
  };

  if (render) {
    return renderSlot(render, {
      "data-slot": "profile-bio-edit-trigger",
      onClick: handleClick,
      "aria-label": "Edit bio",
      className,
      ...props,
    });
  }

  return (
    <button
      type="button"
      data-slot="profile-bio-edit-trigger"
      onClick={handleClick}
      className={cn(
        "inline-flex items-center justify-center text-foreground/40 hover:text-foreground transition-colors cursor-pointer",
        className,
      )}
      aria-label="Edit bio"
      {...props}
    >
      {children ?? <PencilEdit02 size={14} />}
    </button>
  );
}

export interface ProfileBioInputProps
  extends Omit<
    React.ComponentProps<typeof Textarea>,
    "value" | "onChange" | "onKeyDown"
  > {
  align?: "left" | "center";
  onKeyDown?: React.ComponentProps<typeof Textarea>["onKeyDown"];
}

export function ProfileBioInput({
  className,
  align = "left",
  onKeyDown,
  ...props
}: ProfileBioInputProps) {
  const { profile, isEditingBio, bio, setBio, saveBasic, cancelBioEdit } =
    usePublicProfile();
  const pp = useStore(coreStore, (s) => s.lang.data.app.profile.public_page);
  if (!isEditingBio) return null;

  return (
    <Textarea
      data-slot="profile-bio-input"
      autoFocus
      placeholder={profile.bio || pp.bio_placeholder}
      value={bio}
      onChange={(e) => setBio(e.target.value)}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented) return;
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          saveBasic();
        } else if (e.key === "Escape") {
          cancelBioEdit();
        }
      }}
      maxLength={1000}
      className={cn(
        "text-sm! mt-4 rounded-xl p-2.5 bg-background/60 backdrop-blur-md border border-foreground/20 leading-relaxed font-sans max-w-lg w-full",
        align === "center" && "text-center",
        className,
      )}
      {...props}
    />
  );
}

export interface ProfileBioValueProps extends React.ComponentProps<"p"> {
  align?: "left" | "center";
  editable?: boolean;
  showEditIcon?: boolean;
}

export function ProfileBioValue({
  className,
  align = "left",
  editable = true,
  showEditIcon = true,
  onClick,
  children,
  ...props
}: ProfileBioValueProps) {
  const { profile, canEdit, isEditingBio, setIsEditingBio } =
    usePublicProfile();
  const noBioLabel = useStore(
    coreStore,
    (s) => s.lang.data.app.profile.preview.no_bio,
  );
  if (isEditingBio) return null;

  const canInlineClick = canEdit && editable;

  return (
    <p
      data-slot="profile-bio-value"
      data-editable={canInlineClick || undefined}
      className={cn(
        "w-full min-w-0 text-sm font-sans text-muted-foreground mt-4 leading-relaxed whitespace-pre-wrap max-w-lg wrap-anywhere select-none",
        align === "center" && "text-center",
        canInlineClick &&
          (align === "center"
            ? "px-2 py-1 hover:bg-foreground/10 rounded-lg transition-interactive cursor-pointer group inline-flex items-center justify-center gap-1.5"
            : "p-1 -m-1 hover:bg-foreground/10 rounded-sm transition-interactive cursor-pointer group flex items-start gap-1.5"),
        className,
      )}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented && canInlineClick) setIsEditingBio(true);
      }}
      {...props}
    >
      <span className="min-w-0">{profile.bio || noBioLabel}</span>
      {canInlineClick && showEditIcon && (
        <PencilEdit02
          size={14}
          className={cn(
            "text-foreground/40 group-hover:text-foreground shrink-0 opacity-0 group-hover:opacity-100 transition-opacity",
            align === "left" && "mt-0.5",
          )}
        />
      )}
      {children}
    </p>
  );
}

export interface ProfileBioProps {
  className?: string;
  align?: "left" | "center";
  editable?: boolean;
  showEditIcon?: boolean;
  variants?: Variants;
  children?: React.ReactNode;
}

export function ProfileBio({
  className,
  align = "left",
  editable = true,
  showEditIcon = true,
  variants = PROFILE_FADE_UP,
  children,
}: ProfileBioProps) {
  const { isEditingBio } = usePublicProfile();

  return (
    <motion.div
      data-slot="profile-bio"
      data-editing={isEditingBio || undefined}
      variants={variants}
      className={cn(
        "w-full min-w-0 flex flex-col",
        align === "center" ? "items-center" : "items-start",
        className,
      )}
    >
      {children ?? (
        <>
          <ProfileBioValue
            align={align}
            editable={editable}
            showEditIcon={showEditIcon}
          />
          <ProfileBioInput align={align} />
        </>
      )}
    </motion.div>
  );
}
