"use client";
import React, { useRef, useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Input } from "react-smooth-input";
import { useStore } from "zustand";
import {
  ArrowUpRightIcon,
  WarningOctagonIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerContent,
  ColorPickerEyeDropper,
  ColorPickerHexInput,
  ColorPickerHue,
  ColorPickerPreset,
  ColorPickerPresets,
  ColorPickerTrigger,
} from "@/components/motion/color-picker";
import { AnimateIcon } from "@animate-ui/react/icons";
import { PencilEdit02 } from "@/components/animate-ui/icons/hugeicons/pencil-edit-02";
import { View } from "@/components/animate-ui/icons/hugeicons/view";
import { EyeOff } from "@/components/animate-ui/icons/hugeicons/eye-off";
import { toast } from "@/components/custom-ui/toast";
import PublicProfileClient from "@/app/[username]/PublicProfileClient";
import HoldButton from "@/components/HoldButton";
import { eden, getEdenErrorMessage } from "@/lib/api/eden";
import { hexColorToNumber, numberToHexColor } from "@/lib/ui/color";
import { formatI18n } from "@/lib/domain/i18n";
import { hasPermission, canAccessStreamer, isOrgOwnerOrAdmin } from "@/lib/security/rbac";
import { cn } from "@/lib/utils";
import { OrgPerm, StreamerPerm } from "@/consts/domain/permission";
import { coreStore } from "@/stores/core";
import { useUriCooldown } from "@/hooks/use-uri-cooldown";
import { useUserContext } from "@/contexts/user";
import { motion } from "motion/react";
import { LayoutDashboard } from "@/components/animate-ui/icons/hugeicons/layout-dashboard";
import { LayoutSidepanel } from "./layout-sidepanel";
import { LayoutOptions } from "@/consts/domain/profile";

const ACCENT_PRESETS = [
  { value: "#6366f1", label: "Indigo" },
  { value: "#8b5cf6", label: "Violet" },
  { value: "#ec4899", label: "Pink" },
  { value: "#f43f5e", label: "Rose" },
  { value: "#f97316", label: "Orange" },
  { value: "#eab308", label: "Amber" },
  { value: "#10b981", label: "Emerald" },
  { value: "#06b6d4", label: "Cyan" },
  { value: "#3b82f6", label: "Blue" },
] as const;

function Page() {
  const router = useRouter();
  const lang = useStore(coreStore, (state) => state.lang);
  const routeParams = useParams();
  const { patchStreamer, activeOrg, activeStreamer, removeStreamer } = useUserContext();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingColor, setIsSavingColor] = useState(false);
  const [isSavingLayout, setIsSavingLayout] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [confirmHandle, setConfirmHandle] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLayoutSidepanelOpen, setIsLayoutSidepanelOpen] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(min-width: 1280px)").matches) {
      setIsLayoutSidepanelOpen(true);
    }
  }, []);

  const targetOrg = activeOrg?.slug || activeOrg?.id || (routeParams?.org as string);
  const currentStreamer = activeStreamer;

  const savedAccentHex = currentStreamer?.accentColor
    ? numberToHexColor(currentStreamer.accentColor)
    : "#6366f1";
  const [accentColor, setAccentColor] = useState(savedAccentHex);
  const [layoutId, setLayoutId] = useState<number>(currentStreamer?.layoutId ?? 0);
  const [layoutOption, setLayoutOption] = useState<number>(currentStreamer?.layoutOption ?? 0);

  const prevStreamerIdRef = useRef(currentStreamer?.id);
  useEffect(() => {
    if (currentStreamer && currentStreamer.id !== prevStreamerIdRef.current) {
      prevStreamerIdRef.current = currentStreamer.id;
      setAccentColor(
        currentStreamer.accentColor ? numberToHexColor(currentStreamer.accentColor) : "#6366f1",
      );
      setLayoutId(currentStreamer.layoutId ?? 0);
      setLayoutOption(currentStreamer.layoutOption ?? 0);
    }
  }, [currentStreamer]);

  const isOwnerOrAdmin = isOrgOwnerOrAdmin(activeOrg);
  const canEditProfile = canAccessStreamer(
    activeOrg,
    currentStreamer,
    StreamerPerm.STREAMER_MANAGE,
    OrgPerm.STREAMER_MANAGE,
  );
  const canDeleteStreamer =
    isOwnerOrAdmin || hasPermission(activeOrg?.permissions, OrgPerm.STREAMER_DELETE);

  const streamerName = currentStreamer?.name || "";

  const handleCommitAccentColor = useCallback(
    async (nextHex: string) => {
      if (!canEditProfile || !targetOrg || !streamerName || !currentStreamer) return;
      const numericColor = hexColorToNumber(nextHex);
      if (numericColor === currentStreamer.accentColor) return;

      setIsSavingColor(true);
      try {
        const { error } = await eden.v1
          .org({ orgId: targetOrg })
          .streamers({ streamerId: streamerName })
          .patch({ accentColor: nextHex });

        if (!error) {
          patchStreamer(currentStreamer.id, { accentColor: numericColor });
        } else {
          toast.error(lang.data.app.account.error);
        }
      } catch {
        toast.error(lang.data.app.account.fatal);
      } finally {
        setIsSavingColor(false);
      }
    },
    [canEditProfile, currentStreamer, lang.data.app.account, patchStreamer, streamerName, targetOrg],
  );

  const handleSelectLayout = useCallback(
    async (nextLayoutId: number) => {
      if (!canEditProfile || !targetOrg || !streamerName || !currentStreamer) return;
      if (nextLayoutId === layoutId) return;

      const prevLayoutId = layoutId;
      setLayoutId(nextLayoutId);
      setIsSavingLayout(true);
      try {
        const { error } = await eden.v1
          .org({ orgId: targetOrg })
          .streamers({ streamerId: streamerName })
          .patch({ layoutId: nextLayoutId });

        if (!error) {
          patchStreamer(currentStreamer.id, { layoutId: nextLayoutId });
        } else {
          setLayoutId(prevLayoutId);
          toast.error(lang.data.app.account.error);
        }
      } catch {
        setLayoutId(prevLayoutId);
        toast.error(lang.data.app.account.fatal);
      } finally {
        setIsSavingLayout(false);
      }
    },
    [canEditProfile, currentStreamer, lang.data.app.account, layoutId, patchStreamer, streamerName, targetOrg],
  );

  const handleToggleLayoutOption = useCallback(
    async (flag: number, enabled: boolean) => {
      if (!canEditProfile || !targetOrg || !streamerName || !currentStreamer) return;
      const prevOption = layoutOption;
      const nextOption = enabled ? prevOption | flag : prevOption & ~flag;
      if (nextOption === prevOption) return;

      setLayoutOption(nextOption);
      setIsSavingLayout(true);
      try {
        const { error } = await eden.v1
          .org({ orgId: targetOrg })
          .streamers({ streamerId: streamerName })
          .patch({ layoutOption: nextOption });

        if (!error) {
          patchStreamer(currentStreamer.id, { layoutOption: nextOption });
        } else {
          setLayoutOption(prevOption);
          toast.error(lang.data.app.account.error);
        }
      } catch {
        setLayoutOption(prevOption);
        toast.error(lang.data.app.account.fatal);
      } finally {
        setIsSavingLayout(false);
      }
    },
    [canEditProfile, currentStreamer, lang.data.app.account, layoutOption, patchStreamer, streamerName, targetOrg],
  );

  const isUriCooldown = useUriCooldown(currentStreamer?.uriCooldownEnd);

  const handlePublish = async () => {
    if (!canEditProfile || !targetOrg || !streamerName || !currentStreamer || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const { error } = await eden.v1
        .org({ orgId: targetOrg })
        .streamers({ streamerId: streamerName })
        .publish.post();
      if (!error) {
        patchStreamer(currentStreamer.id, { publishedAt: new Date().toISOString() });
        toast.success(lang.data.app.profile.toasts.published);
      }
    } catch {
      toast.error(lang.data.app.profile.toasts.publish_failed);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnpublish = async () => {
    if (!canEditProfile || !targetOrg || !streamerName || !currentStreamer || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const { error } = await eden.v1
        .org({ orgId: targetOrg })
        .streamers({ streamerId: streamerName })
        .publish.delete();
      if (!error) {
        patchStreamer(currentStreamer.id, { publishedAt: null });
        toast.success(lang.data.app.profile.toasts.unpublished);
      }
    } catch {
      toast.error(lang.data.app.profile.toasts.unpublish_failed);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteStreamer = async () => {
    if (
      !canDeleteStreamer ||
      !targetOrg ||
      !streamerName ||
      !currentStreamer ||
      isDeleting ||
      confirmHandle !== currentStreamer.name
    ) {
      return;
    }
    setIsDeleting(true);
    try {
      const { error } = await eden.v1
        .org({ orgId: targetOrg })
        .streamers({ streamerId: streamerName })
        .delete();
      if (!error) {
        removeStreamer(currentStreamer.id);
        toast.success(
          formatI18n(lang.data.app.profile.toasts.deleted, {
            name: currentStreamer.displayName || currentStreamer.name,
          }),
        );
        setIsDeleteOpen(false);
        router.push(`/app/${targetOrg}/streamers`);
      } else {
        toast.error(getEdenErrorMessage(error, lang.data.app.profile.toasts.delete_failed));
      }
    } catch {
      toast.error(lang.data.app.profile.toasts.delete_network);
    } finally {
      setIsDeleting(false);
    }
  };

  const previewData = currentStreamer
    ? { ...currentStreamer, accentColor: hexColorToNumber(accentColor), layoutId, layoutOption }
    : null;

  return (
    <div className="relative w-full h-full flex justify-center gap-3">
      <LayoutSidepanel
        open={isLayoutSidepanelOpen}
        value={layoutId}
        fullWidth={(layoutOption & LayoutOptions.FULL_WIDTH) !== 0}
        backdropRepeat={(layoutOption & LayoutOptions.BACKDROP_REPEAT) !== 0}
        accentColor={accentColor}
        isSaving={isSavingLayout}
        disabled={!canEditProfile}
        onChange={(id) => {
          void handleSelectLayout(id);
        }}
        onFullWidthChange={(enabled) => {
          void handleToggleLayoutOption(LayoutOptions.FULL_WIDTH, enabled);
        }}
        onBackdropRepeatChange={(enabled) => {
          void handleToggleLayoutOption(LayoutOptions.BACKDROP_REPEAT, enabled);
        }}
        onClose={() => setIsLayoutSidepanelOpen(false)}
      />
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0, marginLeft: isLayoutSidepanelOpen?300:0 }}
        className="w-full max-xl:ml-0! max-w-384 px-4 pt-6 sm:px-8 sm:pt-10 lg:px-12 lg:pt-12 flex flex-col gap-6 z-10 min-h-0 flex-1"
      >
        <header className="flex flex-col gap-4 -mb-3">
          <div className="flex flex-col gap-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-foreground">
              {lang.data.app.profile.my_profile}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>
                {lang.data.app.profile.my_uri}:{" "}
                {currentStreamer?.uri ? (
                  <Link
                    href={`/@${currentStreamer.uri}`}
                    className="text-foreground/85 hover:text-foreground underline underline-offset-4 decoration-border hover:decoration-foreground/40 font-medium transition-colors"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    tip-to.me/@{currentStreamer.uri}
                    <ArrowUpRightIcon className="inline ml-0.5" weight="bold" size={11} />
                  </Link>
                ) : (
                  <span className="italic opacity-70">{lang.data.app.profile.no_public_handle}</span>
                )}
              </span>
              {isUriCooldown && currentStreamer?.uriCooldownEnd && (
                <span className="text-[11px] text-muted-foreground/70">
                  ·{" "}
                  {lang.data.app.profile.get_started.reset_in.replace(
                    "{time}",
                    new Date(currentStreamer.uriCooldownEnd).toLocaleDateString(lang.key, {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    }),
                  )}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AnimateIcon animateOnHover>
              <Button
                variant={isLayoutSidepanelOpen ? "default" : "secondary"}
                onClick={()=>setIsLayoutSidepanelOpen(prev=>!prev)}
                className="flex h-9 w-max items-center justify-center gap-2 rounded-2xl px-4 text-sm font-medium">
                <LayoutDashboard size={16} />
                {lang.data.app.profile.layout.button}
              </Button>
            </AnimateIcon>
            {canEditProfile && (
                <>
              <div className="mx-auto" />
              {currentStreamer?.publishedAt ? (
                <AnimateIcon animateOnHover>
                  <Button
                    variant="outline"
                    className="h-9 rounded-xl border-border/80! px-3.5 text-xs font-medium whitespace-nowrap"
                    onClick={handleUnpublish}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <Spinner className="mr-1 size-3.5" />
                    ) : (
                      <>
                        <EyeOff />
                        {lang.data.app.profile.manage.unpublish}
                      </>
                    )}
                  </Button>
                </AnimateIcon>
              ) : (
                <AnimateIcon animateOnHover>
                  <Button
                    variant="default"
                    className="h-9 rounded-xl border-border/80! px-3.5 text-xs font-medium whitespace-nowrap"
                    onClick={handlePublish}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <Spinner className="mr-1 size-3.5" />
                    ) : (
                      <>
                        <View />
                        {lang.data.app.profile.manage.publish}
                      </>
                    )}
                  </Button>
                </AnimateIcon>
              )}
              <ColorPicker
                value={accentColor}
                onValueChange={setAccentColor}
                onValueCommit={(hex) => {
                  void handleCommitAccentColor(hex);
                }}
                alpha={false}
              >
                <ColorPickerTrigger className="h-9 rounded-xl border-0 bg-secondary transition-all px-3 text-xs font-medium hover:bg-muted/50 gap-2 whitespace-nowrap">
                  <span className="text-muted-foreground hidden sm:inline">
                    {lang.data.app.profile.accent_color}
                  </span>
                  <span
                    className={cn(
                      "font-mono hidden text-[11px] font-semibold uppercase tracking-wider tabular-nums text-foreground transition-opacity",
                      isSavingColor && "opacity-60",
                    )}
                  >
                    {accentColor}
                  </span>
                </ColorPickerTrigger>
                <ColorPickerContent align="end" className="w-72 rounded-2xl p-3.5 shadow-lg border border-border">
                  <div className="flex flex-col gap-3">
                    <ColorPickerArea className="rounded-xl" />
                    <ColorPickerHue />
                    <div className="flex items-center gap-2">
                      <ColorPickerHexInput className="flex-1" />
                      <ColorPickerEyeDropper />
                    </div>
                    <ColorPickerPresets>
                      {ACCENT_PRESETS.map((preset) => (
                        <ColorPickerPreset
                          key={preset.value}
                          value={preset.value}
                          label={preset.label}
                        />
                      ))}
                    </ColorPickerPresets>
                  </div>
                </ColorPickerContent>
              </ColorPicker>
              <Link
                href={`/app/${activeOrg?.slug || activeOrg?.id}/${currentStreamer?.name || "channel"}/profile/renew`}
                className={cn(isUriCooldown && "pointer-events-none")}
              >
                <AnimateIcon animateOnHover>
                  <Button
                    variant="secondary"
                    className="h-9 rounded-xl px-3.5 text-xs font-medium whitespace-nowrap"
                    disabled={isUriCooldown}
                  >
                    <PencilEdit02 />
                    {lang.data.app.profile.get_started.change}
                  </Button>
                </AnimateIcon>
                </Link>
              </>
            )}
          </div>
        </header>

        {!canEditProfile && (
          <p className="text-xs text-muted-foreground font-sans border-l-2 border-border pl-3 py-0.5">
            {lang.data.app.profile.read_only_notice}
          </p>
        )}

        <div
          className={cn(
            "relative w-full h-[calc(100dvh-112px-6rem)] overflow-hidden rounded-3xl border border-border/70 bg-background shadow-xs",
          )}
        >
          <div className="relative h-full overflow-y-clip overflow-x-clip rounded-[calc(var(--radius-3xl)-1px)] isolate [clip-path:inset(0_round_calc(var(--radius-3xl)-1px))]">
            <PublicProfileClient
              username={currentStreamer?.uri || ""}
              initialData={previewData}
              layoutId={layoutId}
              isMock={true}
            />
          </div>
        </div>

        {canDeleteStreamer && (
          <footer className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-border/60 pt-6">
            <div>
              <h2 className="text-sm font-medium text-foreground">
                {lang.data.app.profile.danger.title}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {lang.data.app.profile.danger.description}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setConfirmHandle("");
                setIsDeleteOpen(true);
              }}
              className="gap-1.5 text-xs rounded-xl h-9 px-3.5 font-medium text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0 whitespace-nowrap"
            >
              <TrashIcon size={14} weight="bold" />
              <span>{lang.data.app.profile.danger.button}</span>
            </Button>
          </footer>
          )}
      </motion.div>

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="max-w-sm" showCloseButton={false}>
          <DialogHeader className="items-center text-center gap-1.5">
            <div className="mb-1 inline-flex size-12 items-center justify-center text-destructive">
              <WarningOctagonIcon className="size-9" weight="regular" />
            </div>
            <DialogTitle>{lang.data.app.profile.danger.dialog_title}</DialogTitle>
            <DialogDescription className="text-balance">
              {lang.data.app.profile.danger.dialog_desc.split("@{name}").map((part, idx, arr) => (
                <React.Fragment key={idx}>
                  {part}
                  {idx < arr.length - 1 && <strong>@{currentStreamer?.name}</strong>}
                </React.Fragment>
              ))}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 mt-1">
            <label className="text-xs font-semibold font-sans text-foreground">
              {lang.data.app.profile.danger.confirm_label.split("{name}").map((part, idx, arr) => (
                <React.Fragment key={idx}>
                  {part}
                  {idx < arr.length - 1 && (
                    <code className="text-primary font-mono">{currentStreamer?.name}</code>
                  )}
                </React.Fragment>
              ))}
            </label>
            <Input
              type="text"
              fontStyle={{
                fontFamily: "var(--font-sans)",
                fontWeight: "500",
                fontSize: "14px",
              }}
              value={confirmHandle}
              onChange={(e) => setConfirmHandle(e.target.value)}
              placeholder={currentStreamer?.name || lang.data.app.profile.danger.confirm_placeholder}
              className="w-full"
              classNames={{ base: "h-10 rounded-xl mt-2" }}
            />
            <span className="text-xs text-destructive select-none font-sans">
              {lang.data.common.action_irreversible}
            </span>
          </div>

          <DialogFooter className="mt-2 grid! grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={() => setIsDeleteOpen(false)}
              disabled={isDeleting}
              className="text-xs rounded-xl h-max p-3 w-full cursor-pointer"
            >
              {lang.data.common.cancel}
            </Button>
            <HoldButton
              doneLabel={lang.data.common.deleted}
              backgroundColor="var(--muted)"
              fillColor="#f43f5e"
              textColor="var(--muted-foreground)"
              fillTextColor="#ffffff"
              size="sm"
              radius={14}
              fillDirection="right"
              className="h-max p-3.25 text-xs"
              holdTime={2000}
              releaseTime={200}
              pressScale={1}
              wave
              waveAmplitude={6}
              glow={false}
              resetAfter={1200}
              disabled={isDeleting || confirmHandle !== currentStreamer?.name}
              onHold={handleDeleteStreamer}
            >
              {isDeleting && <Spinner className="size-3.5" />}
              {lang.data.common.hold_to_delete}
            </HoldButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default Page;
