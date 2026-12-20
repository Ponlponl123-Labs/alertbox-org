"use client";

import * as React from "react";
import { useStore } from "zustand";
import { motion, type Variants } from "motion/react";

import { coreStore } from "@/stores/core";
import { cn } from "@/lib/utils";
import { SocialLinks } from "@/components/shared";
import { PencilEdit02 } from "@/components/animate-ui/icons/hugeicons/pencil-edit-02";
import { usePublicProfile } from "./context";
import { PROFILE_FADE_UP } from "./motion";
import { renderSlot } from "./slot";

export interface ProfileSocialsEditTriggerProps
  extends Omit<React.ComponentProps<"button">, "children"> {
  render?: React.ReactElement;
  children?: React.ReactNode;
}

export function ProfileSocialsEditTrigger({
  className,
  render,
  children,
  onClick,
  ...props
}: ProfileSocialsEditTriggerProps) {
  const { canEdit, openSocialsModal } = usePublicProfile();
  const socialsTitle = useStore(
    coreStore,
    (s) => s.lang.data.app.profile.socials.title,
  );
  if (!canEdit) return null;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onClick?.(e);
    if (!e.defaultPrevented) openSocialsModal();
  };

  if (render) {
    return renderSlot(render, {
      "data-slot": "profile-socials-edit-trigger",
      onClick: handleClick,
      "aria-label": "Edit creator social links",
      className,
      ...props,
    });
  }

  return (
    <button
      type="button"
      data-slot="profile-socials-edit-trigger"
      onClick={handleClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground/75 hover:text-foreground group-hover:text-foreground transition-colors cursor-pointer",
        className,
      )}
      aria-label="Edit creator social links"
      {...props}
    >
      {children ?? (
        <>
          <PencilEdit02 size={13} animateOnHover />
          <span>{socialsTitle}</span>
        </>
      )}
    </button>
  );
}

export interface ProfileSocialsProps {
  className?: string;
  iconSize?: number;
  editable?: boolean;
  variants?: Variants;
  children?: React.ReactNode;
}

export function ProfileSocials({
  className,
  iconSize = 20,
  editable = true,
  variants = PROFILE_FADE_UP,
  children,
}: ProfileSocialsProps) {
  const { socialsData, canEdit, openSocialsModal } = usePublicProfile();
  const canInlineClick = canEdit && editable;

  return (
    <motion.div
      data-slot="profile-socials"
      data-editable={canInlineClick || undefined}
      variants={variants}
      className={cn(
        "flex items-center gap-2 mt-3 select-none",
        canInlineClick &&
          "p-1 hover:bg-foreground/10 rounded-xl transition-interactive cursor-pointer group",
        className,
      )}
      onClick={() => canInlineClick && openSocialsModal()}
      onKeyDown={(e) => {
        if (canInlineClick && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          openSocialsModal();
        }
      }}
      role={canInlineClick ? "button" : undefined}
      tabIndex={canInlineClick ? 0 : undefined}
      aria-label={canInlineClick ? "Edit creator social links" : undefined}
    >
      <SocialLinks
        socials={socialsData}
        iconSize={iconSize}
        colored
        className={canInlineClick ? "pointer-events-none" : undefined}
      />
      {children !== undefined ? (
        children
      ) : canInlineClick ? (
        <ProfileSocialsEditTrigger />
      ) : null}
    </motion.div>
  );
}
