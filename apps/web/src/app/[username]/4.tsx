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
  ProfileBackdrop,
  ProfileBackdropFallback,
  ProfileBackdropImage,
  ProfileBackdropOverlay,
  ProfileBackdropRemoveTrigger,
  ProfileBackdropUploadTrigger,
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

export default function ProfileLayout4() {
  const { profile } = usePublicProfile();
  const isFullWidth = ((profile.layoutOption ?? 0) & LayoutOptions.FULL_WIDTH) !== 0;
  const isBackdropRepeat =
    ((profile.layoutOption ?? 0) & LayoutOptions.BACKDROP_REPEAT) !== 0;

  return (
    <div className="p-3 pb-61.5 relative flex-1">
      <ProfileBackdrop className="absolute inset-0 z-0 isolate overflow-hidden bg-linear-0 from-0% to-background">
        <ProfileBackdropImage
          repeat={isBackdropRepeat}
          className={cn(
            "size-full mask-b-from-80%",
            !isBackdropRepeat && "object-cover",
          )}
        />
        <div className="backdrop-blur-md mask-t-from-0% inset-0 absolute" />
        <ProfileBackdropFallback />
      </ProfileBackdrop>
      <ProfileBackdropOverlay>
        <ProfileBackdropUploadTrigger />
        <ProfileBackdropRemoveTrigger />
      </ProfileBackdropOverlay>

      <motion.main
        initial="hidden"
        animate="show"
        variants={stagger}
        className={cn(
          "mx-auto rounded-sm bg-card border w-full relative flex flex-col flex-1",
          isFullWidth ? "max-w-none" : "max-w-3xl",
        )}
      >
        <div className="relative">
          <ProfileBanner variant="parallax" className="bg-transparent mask-none rounded-sm mb-0 relative">
            <ProfileBannerImage width={720} height={288} className="w-full min-h-0 max-h-96 mask-b-from-80%" />
            <div className="backdrop-blur-md mask-t-from-0% inset-0 absolute" />
            <ProfileBannerOverlay className="p-1 z-50">
              <ProfileBannerUploadTrigger className="inset-0 scale-110! opacity-0 hover:opacity-40" />
              <ProfileBannerRemoveTrigger className="right-2 top-2" />
            </ProfileBannerOverlay>
          </ProfileBanner>

          <div className="flex flex-col z-100 absolute bottom-3 left-0 px-3 w-full gap-1">
            <div className="flex w-full items-center justify-between">
              <div className="flex items-center min-w-0 flex-1 gap-1">
                <ProfileAvatar className="size-8! bg-primary border border-foreground/10 shadow-2xl">
                  <ProfileAvatarImage />
                  <ProfileAvatarFallback className="text-3xl md:text-5xl" />
                  <ProfileAvatarEditTrigger />
                </ProfileAvatar>
                <ProfileName>
                  <ProfileNameValue className="text-lg! m-0! p-1 rounded-sm gap-1">
                    <ProfileVerifiedBadge className="size-5!" />
                  </ProfileNameValue>
                  <ProfileNameEdit className="mt-0 -mb-0.5">
                    <ProfileNameInput className="text-lg! px-2! bg-background/50" />
                    <ProfileVerifiedBadge className="size-5!" />
                  </ProfileNameEdit>
                </ProfileName>
              </div>
            </div>

            <div className="flex w-full items-center justify-between">
              <ProfileBadges className="gap-1 mt-0">
                {(badge) => (
                  <ProfileBadge
                    badge={badge}
                    className="py-1 rounded-sm"
                    iconClassName="size-4"
                  />
                )}
              </ProfileBadges>

              <ProfileHandle className="text-sm md:text-base text-foreground"/>
            </div>
          </div>
        </div>

        <div className="p-6 flex flex-col items-start">
          <div className="flex gap-2 w-full">
            <div className="flex-1 max-w-1 min-h-0 bg-muted rounded-lg" />
            <div className="flex-1 min-w-0">
              <ProfileBio className="w-full">
                <ProfileBioValue className="mt-0 max-w-full" />
                <ProfileBioInput className="mt-0 w-full max-w-full bg-background/50" />
              </ProfileBio>
            </div>
          </div>

          <ProfileSocials
            iconSize={22}
            className="-m-1 mt-3"
          >
            <ProfileSocialsEditTrigger className="mx-1 border-none" />
          </ProfileSocials>

          <motion.div className="flex flex-col justify-start max-w-none w-full md:mt-3">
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
        </div>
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
    <div className="relative w-full aspect-16/10 rounded-lg border border-border/60 bg-linear-0 from-background to-muted-foreground/15 overflow-hidden flex flex-col items-center p-2 gap-1.5">
      <div className="flex flex-col gap-1.5 w-26 rounded-xs overflow-hidden bg-muted-foreground/15">
        <div
          className={cn(
            "w-26 h-7 border-b shrink-0 transition-colors",
            selected ? "opacity-30" : "bg-muted-foreground/15",
          )}
          style={accentStyle}
        />
        <div className="flex flex-col gap-1.5 px-2 py-1">
          <div className="w-8 h-1.5 -mt-0.5 rounded-full bg-foreground/25" />
          <div className="w-22 h-1 -mt-0.5 rounded-full bg-muted-foreground/20" />
          <div className="w-22 h-1 -mt-0.5 rounded-full bg-muted-foreground/20" />
          <div className="w-12 h-1 -mt-0.5 rounded-full bg-muted-foreground/20" />
          <div className="flex gap-1">
            <div className="size-1.5 rounded-full bg-muted-foreground/20" />
            <div className="size-1.5 rounded-full bg-muted-foreground/20" />
            <div className="size-1.5 rounded-full bg-muted-foreground/20" />
          </div>
          <div className="col-span-5 mt-3 flex flex-col gap-1 h-max">
            <div className="flex gap-0.5">
              <div className="w-3 h-1 rounded-full bg-muted-foreground/25" />
              <div className="w-3 h-1 rounded-full bg-muted-foreground/25" />
            </div>
            <div className="flex flex-col gap-1">
              <div className="h-2 rounded-xs bg-muted-foreground/15" />
            </div>
            <div className="w-12 h-1 mx-auto rounded-full bg-muted-foreground/25" />
          </div>
        </div>
      </div>
    </div>
  );
}
