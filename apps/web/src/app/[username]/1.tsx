"use client";

import { cn } from "@/lib/utils";
import { motion, type Variants } from "motion/react";
import { LayoutOptions } from "@/consts/domain/profile";
import {
  usePublicProfile,
  ProfileAvatar,
  ProfileAvatarEditTrigger,
  ProfileAvatarFallback,
  ProfileAvatarImage,
  ProfileBadge,
  ProfileBadges,
  ProfileBanner,
  ProfileBannerImage,
  ProfileBannerOverlay,
  ProfileBannerParallax,
  ProfileBannerRemoveTrigger,
  ProfileBannerUploadTrigger,
  ProfileBio,
  ProfileBioInput,
  ProfileBioValue,
  ProfileHandle,
  ProfileName,
  ProfileNameEdit,
  ProfileNameInput,
  ProfileNameValue,
  ProfilePaymentBackTrigger,
  ProfilePaymentEmbed,
  ProfilePaymentList,
  ProfilePayments,
  ProfilePaymentStage,
  ProfilePaymentTerms,
  ProfilePaymentTitle,
  ProfilePaymentTrigger,
  ProfileSocials,
  ProfileSocialsEditTrigger,
  ProfileVerifiedBadge,
} from "./_components";

const stagger: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { delayChildren: 0.1 } },
};

const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 300, damping: 24 },
  },
};

export default function ProfileLayout0() {
  const { profile } = usePublicProfile();
  const isFullWidth = ((profile.layoutOption ?? 0) & LayoutOptions.FULL_WIDTH) !== 0;

  return (
    <>
      <ProfileBanner variant="parallax" className="bg-transparent">
        <ProfileBannerParallax className="w-2/3 ml-auto max-h-[82dvh]">
          <ProfileBannerImage width={720} height={288} className="w-full min-h-96 mask-b-from-25% mask-l-from-25%" />
          <div className="backdrop-blur-md mask-t-from-0% inset-0 absolute" />
        </ProfileBannerParallax>
        <ProfileBannerOverlay className="p-1 z-50">
          <ProfileBannerUploadTrigger className="inset-0 scale-110! opacity-0 hover:opacity-40" />
          <ProfileBannerRemoveTrigger className="right-2 top-2" />
        </ProfileBannerOverlay>
      </ProfileBanner>

      <motion.main
        initial="hidden"
        animate="show"
        variants={stagger}
        className={cn(
          "mx-auto px-4 md:px-8 pb-24 w-full -mt-16 md:-mt-24 relative flex flex-col md:grid md:grid-cols-12 gap-8 md:gap-12 flex-1",
          isFullWidth ? "max-w-none" : "max-w-6xl",
        )}
      >
        <div className="md:col-span-7 flex flex-col justify-start">
          <div className="flex flex-col items-start">
            <ProfileAvatar className="size-32 md:size-42 lg:size-48 bg-primary border border-foreground/10 shadow-2xl">
              <ProfileAvatarImage />
              <ProfileAvatarFallback className="text-3xl md:text-5xl" />
              <ProfileAvatarEditTrigger />
            </ProfileAvatar>

            <ProfileName>
              <ProfileNameValue className="text-3xl md:text-5xl p-1 -m-1 mt-6 rounded-sm">
                <ProfileVerifiedBadge className="size-7 md:size-9" />
              </ProfileNameValue>
              <ProfileNameEdit className="-mb-3">
                <ProfileNameInput className="text-3xl md:text-5xl mt-2 mb-1 px-2! bg-background/50" />
                <ProfileVerifiedBadge className="size-7 md:size-9" />
              </ProfileNameEdit>
            </ProfileName>

            <ProfileHandle
              variants={fadeInUp}
              className="text-sm md:text-base text-foreground/40"
            />

            <ProfileBadges variants={fadeInUp} className="gap-1 mt-4">
              {(badge) => (
                <ProfileBadge
                  badge={badge}
                  className="py-1 rounded-sm"
                  iconClassName="size-4"
                />
              )}
            </ProfileBadges>

            <ProfileBio variants={fadeInUp}>
              <ProfileBioValue className="mt-8 max-w-xl" />
              <ProfileBioInput className="mt-8 max-w-xl bg-background/50" />
            </ProfileBio>

            <ProfileSocials
              variants={fadeInUp}
              iconSize={22}
              className="-m-1 mt-3"
            >
              <ProfileSocialsEditTrigger className="mx-1 border-none" />
            </ProfileSocials>
          </div>
        </div>

        <motion.div
          variants={fadeInUp}
          className="md:col-span-5 flex flex-col justify-start md:mt-48"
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
    </>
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
    <div className="relative w-full aspect-16/10 rounded-lg border border-border/60 bg-background overflow-hidden flex flex-col">
      <div
        className={cn(
          "w-2/3 h-18 ml-auto shrink-0 transition-colors mask-l-from-25% mask-b-from-25% opacity-30 bg-muted-foreground"
        )}
        style={accentStyle}
      />
      <div className="flex-1 grid grid-cols-12 gap-2 px-6 -mt-10 pb-2">
        <div className="col-span-7 flex flex-col gap-1">
          <div className="-mt-3.5 size-8 rounded-full border-2 border-background bg-muted-foreground/25 shrink-0" />
          <div className="w-16 h-1.5 rounded-full bg-foreground/25 mt-0.5" />
          <div className="w-20 h-1 rounded-full bg-muted-foreground/20" />
          <div className="w-14 h-1 rounded-full bg-muted-foreground/15" />
          <div className="flex gap-1 pt-1">
            <div className="size-2.5 rounded-full bg-muted-foreground/20" />
            <div className="size-2.5 rounded-full bg-muted-foreground/20" />
            <div className="size-2.5 rounded-full bg-muted-foreground/20" />
          </div>
        </div>
        <div className="col-span-5 mt-4 flex flex-col gap-1 h-max">
          <div className="w-6 h-1 rounded-full bg-muted-foreground/25" />
          <div className="flex flex-col gap-1">
            <div className="h-3 rounded-xs bg-muted-foreground/15" />
            <div className="h-3 rounded-xs bg-muted-foreground/15" />
          </div>
          <div className="w-12 h-1 mx-auto rounded-full bg-muted-foreground/25" />
        </div>
      </div>
    </div>
  );
}
