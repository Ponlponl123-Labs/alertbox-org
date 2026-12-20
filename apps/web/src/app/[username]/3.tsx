"use client";

import { cn } from "@/lib/utils";
import { useStore } from "zustand";
import { motion, Variants } from "motion/react";
import { coreStore } from "@/stores/core";
import { LayoutOptions } from "@/consts/domain/profile";
import {
  PROFILE_FADE_UP,
  PROFILE_STAGGER,
  ProfileAvatar,
  ProfileBadges,
  ProfileBanner,
  ProfileBannerImage,
  ProfileBannerOverlay,
  ProfileBannerParallax,
  ProfileBannerRemoveTrigger,
  ProfileBannerUploadTrigger,
  ProfileBio,
  ProfileHandle,
  ProfileName,
  ProfilePaymentBackTrigger,
  ProfilePaymentEmbed,
  ProfilePaymentList,
  ProfilePayments,
  ProfilePaymentStage,
  ProfilePaymentTerms,
  ProfilePaymentTitle,
  ProfilePaymentTrigger,
  ProfileSocials,
  usePublicProfile,
} from "./_components";

const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 300, damping: 24 },
  },
};

export default function ProfileLayout3() {
  const { activeMethods, profile } = usePublicProfile();
  const isFullWidth = ((profile.layoutOption ?? 0) & LayoutOptions.FULL_WIDTH) !== 0;
  const continueWith = useStore(
    coreStore,
    (s) => s.lang.data.app.profile.public_page.continue_with,
  );

  return (
    <div className={cn(
      "flex flex-col items-center w-full px-4 sm:px-6 py-8 md:py-12",
      isFullWidth && "p-1! md:p-2"
    )}>
      <motion.main
        initial="hidden"
        animate="show"
        variants={PROFILE_STAGGER}
        className={cn(
          "w-full flex flex-col items-center pb-20",
          isFullWidth ? "max-w-none" : "max-w-2xl",
        )}
      >
        <ProfileBanner variant="parallax" className={cn(
          "bg-transparent -mb-18 rounded-2xl mask-none z-0",
          isFullWidth ? "min-h-96" : "min-h-0 h-72"
        )}>
          <div className={cn(
            isFullWidth ? "min-h-96" : "min-h-0 max-h-[82dvh] h-72"
          )}>
            <ProfileBannerImage width={720} height={288} className={cn(
              isFullWidth ? "min-h-96" : "min-h-0 h-72"
            )} />
            <div className="backdrop-blur-md mask-t-from-0% inset-0 absolute" />
          </div>
          <ProfileBannerOverlay className="p-1 z-50">
            <ProfileBannerUploadTrigger className="inset-0 scale-110! opacity-0 hover:opacity-40" />
            <ProfileBannerRemoveTrigger className="right-2 top-2" />
          </ProfileBannerOverlay>
        </ProfileBanner>

        <ProfileAvatar className="mt-0 z-30 ring-4 ring-background shadow-md" />

        <ProfileName align="center" className="z-10 relative" />

        <ProfileHandle className="z-10" />

        <ProfileBadges className="justify-center z-10" />

        <ProfileBio align="center" />

        <ProfileSocials className="justify-center" />

        <motion.div
          variants={fadeInUp}
          className="md:col-span-5 max-w-sm flex flex-col justify-start mt-12"
        >
          <ProfilePayments>
            <ProfilePaymentStage>
              <ProfilePaymentBackTrigger className="bg-secondary/20 gap-3" />
              <ProfilePaymentTitle className="text-3xl font-medium" />
              <ProfilePaymentList className="gap-1">
                {(method) => (
                  <ProfilePaymentTrigger
                    method={method}
                    className="p-4 border-2 backdrop-blur-xl bg-transparent hover:bg-accent hover:text-accent-foreground hover:border-border group-first:rounded-t-xl group-last:rounded-b-xl rounded-sm"
                  />
                )}
              </ProfilePaymentList>
              <ProfilePaymentEmbed className="rounded-sm data-[method=kofi]:w-96" />
            </ProfilePaymentStage>
            <ProfilePaymentTerms />
          </ProfilePayments>
        </motion.div>
      </motion.main>
    </div>
  );
}

export function SkeletonPreview({
  selected = false,
  accentColor = "#6366f1",
}: {
  selected?: boolean;
  accentColor?: string;
}) {
  const accentStyle = selected ? { backgroundColor: accentColor } : undefined;

  return (
    <div className="relative w-full aspect-16/10 rounded-lg border border-border/60 bg-background overflow-hidden flex flex-col items-center p-2 gap-1.5">
      <div
        className={cn(
          "w-32 h-7 rounded-md shrink-0 transition-colors",
          selected ? "opacity-30" : "bg-muted-foreground/15",
        )}
        style={accentStyle}
      />
      <div className="-mt-4.5 size-6 rounded-full border-2 border-background bg-muted-foreground/25 shrink-0" />
      <div className="w-16 h-1.5 -mt-0.5 rounded-full bg-foreground/25" />
      <div className="w-24 h-1 -mt-0.5 rounded-full bg-muted-foreground/20" />
      <div className="flex gap-1">
        <div className="size-2.5 rounded-full bg-muted-foreground/20" />
        <div className="size-2.5 rounded-full bg-muted-foreground/20" />
        <div className="size-2.5 rounded-full bg-muted-foreground/20" />
      </div>
      <div className="col-span-5 mt-2 flex flex-col gap-1 h-max">
        <div className="w-6 h-1 rounded-full bg-muted-foreground/25" />
        <div className="flex flex-col gap-1">
          <div className="h-3 rounded-xs bg-muted-foreground/15" />
          <div className="h-3 rounded-xs bg-muted-foreground/15" />
        </div>
        <div className="w-12 h-1 mx-auto rounded-full bg-muted-foreground/25" />
      </div>
    </div>
  );
}
