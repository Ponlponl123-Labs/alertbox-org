"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import { notFound, useParams } from "next/navigation";
import { useStore } from "zustand";
import { AnimatePresence, motion } from "motion/react";
import { GhostIcon } from "@phosphor-icons/react";
import { TrashIcon } from "@phosphor-icons/react/dist/ssr";
import { BuyMeACoffee, KoFi, Stripe, Xendit } from "@thesvg/react";

import { coreStore } from "@/stores/core";
import { useUserContext } from "@/contexts/user";
import { eden, getEdenErrorMessage, publicEden } from "@/lib/api/eden";
import { formatI18n } from "@/lib/domain/i18n";
import { safeDecodeURIComponent } from "@/lib/security/security";
import { getActiveBadges } from "@/lib/domain/badges";
import { canAccessStreamer } from "@/lib/security/rbac";
import { cn } from "@/lib/utils";
import {
  getAccentForeground,
  hexToOklch,
  numberToHexColor,
} from "@/lib/ui/color";
import { OrgPerm, StreamerPerm } from "@/consts/domain/permission";
import { MAX_UPLOAD_BYTES } from "@/consts/domain/profile";
import { FeelFreePay } from "@/components/icons";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/components/custom-ui/toast";
import DrapeBackground from "@/components/kokonutui/drape-background";
import HoldButton from "@/components/HoldButton";
import type {
  PaymentMethodType,
  PublicProfileData,
} from "@/types/profile.types";
import type { SocialLinkRecord } from "@/types";

const ImageCropperModal = dynamic(
  () =>
    import("@/components/features/modals/image-cropper-modal").then(
      (mod) => mod.ImageCropperModal,
    ),
  { ssr: false },
);

const CreatorSocialsModal = dynamic(
  () =>
    import("@/components/features/modals/creator-socials-modal").then(
      (mod) => mod.CreatorSocialsModal,
    ),
  { ssr: false },
);

const PullCord = dynamic(() => import("@/components/kokonutui/pull-cord"), {
  ssr: false,
});

export interface PaymentMethodItem {
  id: PaymentMethodType;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  logo?: string;
}

export const PAYMENT_METHODS: readonly PaymentMethodItem[] = [
  { id: "stripe", label: "Stripe", icon: Stripe },
  { id: "xendit", label: "Xendit", icon: Xendit },
  { id: "omise", label: "Omise", logo: "/omise.webp" },
  { id: "2c2p", label: "2C2P", logo: "/2c2p.webp" },
  { id: "feelfreepay", label: "FeelFreePay", icon: FeelFreePay },
  { id: "kofi", label: "Ko-fi", icon: KoFi },
  { id: "bmac", label: "Buy Me a Coffee", icon: BuyMeACoffee },
];

export interface PublicProfileContextValue {
  profile: PublicProfileData;
  isMock: boolean;
  canEdit: boolean;
  isVerified: boolean;
  badges: ReturnType<typeof getActiveBadges>;
  activeMethods: PaymentMethodItem[];
  selectedMethod: PaymentMethodType | null;
  selectMethod: (method: PaymentMethodType | null) => void;
  socialsData: PublicProfileData;
  isBannerLoaded: boolean;
  markBannerLoaded: (url: string) => void;
  isBackdropLoaded: boolean;
  markBackdropLoaded: (url: string) => void;
  isEditingName: boolean;
  setIsEditingName: React.Dispatch<React.SetStateAction<boolean>>;
  isEditingBio: boolean;
  setIsEditingBio: React.Dispatch<React.SetStateAction<boolean>>;
  displayName: string;
  setDisplayName: (value: string) => void;
  bio: string;
  setBio: (value: string) => void;
  isSaving: boolean;
  saveBasic: () => Promise<void>;
  cancelNameEdit: () => void;
  cancelBioEdit: () => void;
  triggerAvatarUpload: () => void;
  triggerBannerUpload: () => void;
  triggerBackdropUpload: () => void;
  requestRemoveMedia: (type: "avatar" | "banner" | "backdrop") => void;
  openSocialsModal: () => void;
}

const PublicProfileContext = createContext<PublicProfileContextValue | null>(
  null,
);

export function usePublicProfile(): PublicProfileContextValue {
  const ctx = useContext(PublicProfileContext);
  if (!ctx) {
    throw new Error("usePublicProfile must be used within PublicProfileShell");
  }
  return ctx;
}

export interface PublicProfileShellProps {
  username: string;
  initialData: PublicProfileData | null;
  isMock?: boolean;
  children: React.ReactNode;
}

export function PublicProfileShell({
  username,
  initialData,
  isMock = false,
  children,
}: PublicProfileShellProps) {
  const routeParams = useParams();
  const lang = useStore(coreStore, (state) => state.lang);
  const pp = lang.data.app.profile.public_page;
  const decodedUsername = safeDecodeURIComponent(username) ?? "";
  const { patchStreamer, authFetch, activeOrg, activeStreamer } =
    useUserContext();

  const uri = decodedUsername.startsWith("@")
    ? decodedUsername.slice(1)
    : decodedUsername;

  const [fetchedProfile, setFetchedProfile] =
    useState<PublicProfileData | null>(null);
  const profileData = initialData ?? fetchedProfile;
  const bannerUrl = profileData?.banner;
  const backdropUrl = profileData?.backdrop;

  const [loading, setLoading] = useState(!initialData && !isMock);
  const [error, setError] = useState<string | null>(null);
  const [selectedMethod, setSelectedMethod] =
    useState<PaymentMethodType | null>(null);
  const [loadedBannerUrl, setLoadedBannerUrl] = useState<string | null>(null);
  const [loadedBackdropUrl, setLoadedBackdropUrl] = useState<string | null>(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAnythingChanged, setIsAnythingChanged] = useState(false);
  const [cropperOpen, setCropperOpen] = useState(false);
  const [socialsModalOpen, setSocialsModalOpen] = useState(false);
  const [socialsOverride, setSocialsOverride] = useState<
    SocialLinkRecord[] | null
  >(null);
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const [cropType, setCropType] = useState<"avatar" | "banner" | "backdrop">("avatar");
  const [pendingRemoveMedia, setPendingRemoveMedia] = useState<
    "avatar" | "banner" | "backdrop" | null
  >(null);
  const [isRemovingMedia, setIsRemovingMedia] = useState(false);
  const [displayName, setDisplayNameState] = useState(
    activeStreamer?.displayName || "",
  );
  const [bio, setBioState] = useState(activeStreamer?.bio || "");

  const prevStreamerIdRef = useRef(activeStreamer?.id);
  const cropObjectUrlRef = useRef<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const backdropInputRef = useRef<HTMLInputElement>(null);

  const targetOrg =
    activeOrg?.slug || activeOrg?.id || (routeParams?.org as string);
  const targetStreamer =
    activeStreamer?.name || (routeParams?.streamer as string);
  const canEditProfile = canAccessStreamer(
    activeOrg,
    activeStreamer,
    StreamerPerm.STREAMER_MANAGE,
    OrgPerm.STREAMER_MANAGE,
  );
  const canEdit = isMock && canEditProfile;

  useEffect(() => {
    return () => {
      if (cropObjectUrlRef.current) {
        URL.revokeObjectURL(cropObjectUrlRef.current);
        cropObjectUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (
      isMock &&
      activeStreamer &&
      activeStreamer.id !== prevStreamerIdRef.current
    ) {
      prevStreamerIdRef.current = activeStreamer.id;
      setDisplayNameState(activeStreamer.displayName || "");
      setBioState(activeStreamer.bio || "");
      setSocialsOverride(null);
    }
  }, [isMock, activeStreamer]);

  useEffect(() => {
    if (isMock || initialData) return;
    const controller = new AbortController();

    async function fetchProfile() {
      try {
        const {
          data: rawData,
          error: fetchErr,
          status,
        } = await publicEden.v1
          .profile({ uri })
          .details.get({ fetch: { signal: controller.signal } });
        if (controller.signal.aborted) return;
        if (status === 404) {
          setError("not_found");
          return;
        }
        if (fetchErr || !rawData) {
          setError("error");
          return;
        }
        const data = rawData as unknown as PublicProfileData;
        if (controller.signal.aborted) return;
        setFetchedProfile(data);

        if (data.integrations) {
          const firstActive = PAYMENT_METHODS.find(
            (m) => data.integrations?.[m.id],
          )?.id;
          if (firstActive) setSelectedMethod(firstActive);
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        setError("error");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    fetchProfile();
    return () => controller.abort();
  }, [isMock, uri, initialData]);

  const setDisplayName = useCallback((value: string) => {
    setDisplayNameState(value);
    setIsAnythingChanged(true);
  }, []);

  const setBio = useCallback((value: string) => {
    setBioState(value);
    setIsAnythingChanged(true);
  }, []);

  const selectMethod = useCallback((method: PaymentMethodType | null) => {
    React.startTransition(() => {
      React.addTransitionType(method ? "nav-forward" : "nav-back");
      setSelectedMethod(method);
    });
  }, []);

  const closeCropper = useCallback(() => {
    setCropperOpen(false);
    setImageToCrop(null);
    if (cropObjectUrlRef.current) {
      URL.revokeObjectURL(cropObjectUrlRef.current);
      cropObjectUrlRef.current = null;
    }
  }, []);

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "avatar" | "banner" | "backdrop",
  ) => {
    const file = e.target.files?.[0];
    e.currentTarget.value = "";
    if (!file) return;
    const maxBytes = type === "avatar" ? MAX_UPLOAD_BYTES : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(lang.data.common.image_size_error);
      return;
    }
    if (cropObjectUrlRef.current) {
      URL.revokeObjectURL(cropObjectUrlRef.current);
    }
    const objectUrl = URL.createObjectURL(file);
    cropObjectUrlRef.current = objectUrl;
    setImageToCrop(objectUrl);
    setCropType(type);
    setCropperOpen(true);
  };

  const handleRemoveMedia = async (type: "avatar" | "banner" | "backdrop") => {
    if (
      !canEditProfile ||
      !targetOrg ||
      !targetStreamer ||
      !activeStreamer ||
      isRemovingMedia
    ) {
      return;
    }
    setIsRemovingMedia(true);
    const mediaLabel =
      type === "avatar"
        ? lang.data.common.avatar
        : type === "backdrop"
          ? lang.data.common.backdrop
          : lang.data.common.banner;
    try {
      const payload =
        type === "avatar"
          ? { avatar: null }
          : type === "backdrop"
            ? { backdrop: null }
            : { banner: null };
      const { error: patchErr } = await eden.v1
        .org({ orgId: targetOrg })
        .streamers({ streamerId: targetStreamer })
        .patch(payload);

      if (!patchErr) {
        patchStreamer(activeStreamer.id, { [type]: null });
        toast.success(formatI18n(pp.removed, { type: mediaLabel }));
      } else {
        toast.error(formatI18n(pp.remove_failed, { type: mediaLabel }));
      }
    } catch {
      toast.error(formatI18n(pp.remove_network, { type: mediaLabel }));
    } finally {
      setIsRemovingMedia(false);
    }
  };

  const onCropComplete = async (croppedImage: Blob): Promise<void> => {
    if (!canEditProfile || !targetOrg || !targetStreamer || !activeStreamer)
      return;
    try {
      const file = new File([croppedImage], `${cropType}.webp`, {
        type: croppedImage.type || "image/webp",
      });

      const payload =
        cropType === "avatar"
          ? { avatar: file }
          : cropType === "backdrop"
            ? { backdrop: file }
            : { banner: file };
      const {
        data: updated,
        error: patchErr,
        status,
      } = await eden.v1
        .org({ orgId: targetOrg })
        .streamers({ streamerId: targetStreamer })
        .patch(payload, {
          fetch: { signal: AbortSignal.timeout(30_000) },
        });

      if (!patchErr && updated) {
        patchStreamer(activeStreamer.id, {
          [cropType]: (updated as Record<string, unknown>)[cropType],
        });
        toast.success(lang.data.app.account.success);
      } else if (status === 451) {
        toast.error(
          getEdenErrorMessage(patchErr, lang.data.app.account.illegal_content),
        );
      } else {
        toast.error(lang.data.app.account.error);
      }
    } catch {
      toast.error(lang.data.app.account.fatal);
    }
  };

  const saveBasic = useCallback(async () => {
    if (
      !canEditProfile ||
      !targetOrg ||
      !targetStreamer ||
      !activeStreamer ||
      isSaving
    ) {
      return;
    }
    setIsSaving(true);
    try {
      const trimmedName = displayName.trim();
      const trimmedBio = bio.trim() || null;
      const { error: patchErr, status } = await eden.v1
        .org({ orgId: targetOrg })
        .streamers({ streamerId: targetStreamer })
        .patch({
          displayName: trimmedName || undefined,
          bio: trimmedBio,
        });

      if (!patchErr) {
        patchStreamer(activeStreamer.id, {
          displayName: trimmedName || activeStreamer.displayName,
          bio: trimmedBio,
        });
        setFetchedProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: trimmedName || prev.displayName,
                bio: trimmedBio,
              }
            : prev,
        );
        setIsEditingName(false);
        setIsEditingBio(false);
        setIsAnythingChanged(false);
        toast.success(lang.data.app.account.success);
      } else if (status === 451) {
        toast.error(
          getEdenErrorMessage(patchErr, lang.data.app.account.illegal_content),
        );
      } else {
        toast.error(lang.data.app.account.error);
      }
    } catch {
      toast.error(lang.data.app.account.fatal);
    } finally {
      setIsSaving(false);
    }
  }, [
    canEditProfile,
    targetOrg,
    targetStreamer,
    activeStreamer,
    isSaving,
    displayName,
    bio,
    patchStreamer,
    lang.data.app.account,
  ]);

  const cancelNameEdit = useCallback(() => {
    setDisplayNameState(profileData?.displayName || "");
    setIsEditingName(false);
    if (!isEditingBio) setIsAnythingChanged(false);
  }, [profileData?.displayName, isEditingBio]);

  const cancelBioEdit = useCallback(() => {
    setBioState(profileData?.bio || "");
    setIsEditingBio(false);
    if (!isEditingName) setIsAnythingChanged(false);
  }, [profileData?.bio, isEditingName]);

  const triggerAvatarUpload = useCallback(
    () => avatarInputRef.current?.click(),
    [],
  );
  const triggerBannerUpload = useCallback(
    () => bannerInputRef.current?.click(),
    [],
  );
  const triggerBackdropUpload = useCallback(
    () => backdropInputRef.current?.click(),
    [],
  );
  const openSocialsModal = useCallback(() => setSocialsModalOpen(true), []);

  const allBadges = useMemo(
    () => (profileData ? getActiveBadges(profileData.badges, lang.data) : []),
    [profileData, lang.data],
  );
  const isVerified = useMemo(
    () => allBadges.some((b) => b.name === "verified"),
    [allBadges],
  );
  const badges = useMemo(
    () => allBadges.filter((b) => b.name !== "verified"),
    [allBadges],
  );
  const activeMethods = useMemo(() => {
    const integrations = profileData?.integrations;
    if (!integrations) return [];
    return PAYMENT_METHODS.filter((item) => Boolean(integrations[item.id]));
  }, [profileData?.integrations]);

  const socialsData = useMemo(
    () =>
      profileData
        ? socialsOverride
          ? { ...profileData, socials: socialsOverride }
          : profileData
        : null,
    [profileData, socialsOverride],
  );

  const isBannerLoaded = !bannerUrl || loadedBannerUrl === bannerUrl;
  const isBackdropLoaded = !backdropUrl || loadedBackdropUrl === backdropUrl;

  const ctxValue = useMemo<PublicProfileContextValue | null>(() => {
    if (!profileData || !socialsData) return null;
    return {
      profile: profileData,
      isMock,
      canEdit,
      isVerified,
      badges,
      activeMethods,
      selectedMethod,
      selectMethod,
      socialsData,
      isBannerLoaded,
      markBannerLoaded: setLoadedBannerUrl,
      isBackdropLoaded,
      markBackdropLoaded: setLoadedBackdropUrl,
      isEditingName,
      setIsEditingName: (val) => {
        if (val === true) setDisplayNameState(profileData.displayName || "");
        setIsEditingName(val);
      },
      isEditingBio,
      setIsEditingBio: (val) => {
        if (val === true) setBioState(profileData.bio || "");
        setIsEditingBio(val);
      },
      displayName,
      setDisplayName,
      bio,
      setBio,
      isSaving,
      saveBasic,
      cancelNameEdit,
      cancelBioEdit,
      triggerAvatarUpload,
      triggerBannerUpload,
      triggerBackdropUpload,
      requestRemoveMedia: setPendingRemoveMedia,
      openSocialsModal,
    };
  }, [
    profileData,
    socialsData,
    isMock,
    canEdit,
    isVerified,
    badges,
    activeMethods,
    selectedMethod,
    selectMethod,
    isBannerLoaded,
    isBackdropLoaded,
    isEditingName,
    isEditingBio,
    displayName,
    setDisplayName,
    bio,
    setBio,
    isSaving,
    saveBasic,
    cancelNameEdit,
    cancelBioEdit,
    triggerAvatarUpload,
    triggerBannerUpload,
    triggerBackdropUpload,
    openSocialsModal,
  ]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <Spinner className="size-8 text-foreground" />
      </div>
    );
  }

  if (!isMock && (!decodedUsername.startsWith("@") || error === "not_found")) {
    notFound();
  }

  if (error || !profileData || !ctxValue) {
    return (
      <div className="flex flex-col min-h-screen items-center justify-center font-sans relative">
        <div className="absolute inset-0 mask-b-from-0">
          <DrapeBackground className="absolute inset-0">
            <></>
          </DrapeBackground>
        </div>
        <div className="flex flex-col items-center gap-4 animate-fade-in-up duration-300 z-10">
          <GhostIcon size={64} weight="fill" />
          <div className="text-center">
            <h2 className="text-3xl font-semibold font-rubik text-foreground mb-1">
              {pp.not_ready_title}
            </h2>
            <p className="text-sm text-muted-foreground font-sans">
              {pp.not_ready_desc}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const accentHex = profileData.accentColor
    ? numberToHexColor(profileData.accentColor)
    : "#6366f1";
  const accentForegroundHex = getAccentForeground(accentHex);
  const primaryOklch = hexToOklch(accentHex);
  const primaryForegroundOklch = hexToOklch(accentForegroundHex);

  return (
    <PublicProfileContext.Provider value={ctxValue}>
      <div
        data-slot="profile-shell"
        className={cn(
          "flex flex-col min-h-screen relative font-sans",
          isMock &&
            "bg-linear-to-b from-zinc-50 to-zinc-100 dark:from-zinc-950 dark:to-black",
        )}
        style={
          {
            "--primary": primaryOklch,
            "--primary-foreground": primaryForegroundOklch,
          } as React.CSSProperties
        }
      >
        <input
          type="file"
          ref={avatarInputRef}
          onChange={(e) => handleFileChange(e, "avatar")}
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
        />
        <input
          type="file"
          ref={bannerInputRef}
          onChange={(e) => handleFileChange(e, "banner")}
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
        />
        <input
          type="file"
          ref={backdropInputRef}
          onChange={(e) => handleFileChange(e, "backdrop")}
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
        />

        {!isMock && (
          <div className="fixed top-0 right-0 z-50 zoom-50">
            <PullCord />
          </div>
        )}

        {children}

        <AnimatePresence mode="wait">
          {canEdit && (isEditingName || isEditingBio || isAnythingChanged) && (
            <motion.div
              key="inline-edit-bar"
              initial={{ opacity: 0, y: "100%", x: "-50%" }}
              animate={{ opacity: 1, y: 0, x: "-50%" }}
              exit={{ opacity: 0, y: "100%", x: "-50%" }}
              className="absolute bottom-16 left-1/2 z-40"
            >
              <Button
                variant="secondary"
                className="rounded-2xl rounded-r-sm h-max p-3"
                onClick={() => {
                  setDisplayNameState(profileData.displayName || "");
                  setBioState(profileData.bio || "");
                  setIsEditingName(false);
                  setIsEditingBio(false);
                  setIsAnythingChanged(false);
                }}
                disabled={isSaving}
              >
                {lang.data.common.cancel}
              </Button>
              <Button
                className="rounded-2xl rounded-l-sm h-max p-3"
                onClick={saveBasic}
                disabled={isSaving}
              >
                {isSaving ? (
                  <Spinner className="mr-2" />
                ) : (
                  lang.data.app.profile.socials.save
                )}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        {isMock && (
          <ImageCropperModal
            open={cropperOpen}
            onClose={closeCropper}
            image={imageToCrop}
            cropShape={cropType === "avatar" ? "round" : "rect"}
            aspect={cropType === "avatar" ? 1 : cropType === "backdrop" ? 16 / 9 : 3}
            title={
              cropType === "avatar"
                ? lang.data.components.image_cropper.crop_avatar
                : cropType === "backdrop"
                  ? lang.data.components.image_cropper.crop_backdrop
                  : lang.data.components.image_cropper.crop_banner
            }
            className={cn(cropType === "avatar" ? "" : "max-w-2xl!")}
            onCropComplete={onCropComplete}
          />
        )}

        {canEdit && targetOrg && targetStreamer && (
          <CreatorSocialsModal
            open={socialsModalOpen}
            onOpenChange={setSocialsModalOpen}
            orgSegment={targetOrg}
            streamerSegment={targetStreamer}
            initialSocials={socialsOverride ?? profileData.socials}
            authFetch={authFetch}
            onSaved={(savedLinks) => {
              setSocialsOverride(savedLinks);
              if (activeStreamer) {
                const pick = (name: string) =>
                  savedLinks.find(
                    (l) => l.platformName === name && !l.disabledAt,
                  )?.value ?? null;
                patchStreamer(activeStreamer.id, {
                  socials: savedLinks,
                  twitch: pick("twitch"),
                  youtube: pick("youtube"),
                  twitter: pick("twitter"),
                  facebook: pick("facebook"),
                  reddit: pick("reddit"),
                  discord: pick("discord"),
                });
              }
            }}
          />
        )}

        <AlertDialog
          open={Boolean(pendingRemoveMedia)}
          onOpenChange={(open) =>
            !open && !isRemovingMedia && setPendingRemoveMedia(null)
          }
        >
          <AlertDialogContent size="sm">
            <AlertDialogHeader>
              <AlertDialogMedia className="text-destructive">
                <TrashIcon weight="regular" className="size-9" />
              </AlertDialogMedia>
              <AlertDialogTitle>
                {formatI18n(lang.data.common.remove_media_title, {
                  type:
                    pendingRemoveMedia === "avatar"
                      ? lang.data.common.avatar
                      : pendingRemoveMedia === "backdrop"
                        ? lang.data.common.backdrop
                        : lang.data.common.banner,
                })}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {formatI18n(lang.data.common.remove_media_desc, {
                  type:
                    pendingRemoveMedia === "avatar"
                      ? lang.data.common.avatar
                      : pendingRemoveMedia === "backdrop"
                        ? lang.data.common.backdrop
                        : lang.data.common.banner,
                })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="grid grid-cols-2 gap-2">
              <AlertDialogCancel
                disabled={isRemovingMedia}
                className="rounded-xl p-3 h-max w-full cursor-pointer"
              >
                {lang.data.common.cancel}
              </AlertDialogCancel>
              <AlertDialogAction
                render={
                  <HoldButton
                    doneLabel={lang.data.common.deleted}
                    backgroundColor="var(--muted)"
                    fillColor="#f43f5e"
                    textColor="var(--destructive)"
                    fillTextColor="#ffffff"
                    size="sm"
                    radius={14}
                    fillDirection="right"
                    className="h-max p-3.25 text-xs text-destructive! transition-all! mt-px"
                    holdTime={1500}
                    releaseTime={200}
                    pressScale={1}
                    wave
                    waveAmplitude={6}
                    glow={false}
                    resetAfter={1200}
                    disabled={isRemovingMedia}
                    onHold={() => {
                      if (!pendingRemoveMedia) return;
                      const target = pendingRemoveMedia;
                      void (async () => {
                        await handleRemoveMedia(target);
                        setPendingRemoveMedia(null);
                      })();
                    }}
                  />
                }
              >
                {isRemovingMedia ? (
                  <Spinner className="size-4" />
                ) : (
                  lang.data.common.delete
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </PublicProfileContext.Provider>
  );
}
