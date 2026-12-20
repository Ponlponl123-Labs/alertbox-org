"use client";

import { useRef, useEffect, useState } from "react";
import { useStore } from "zustand";
import { coreStore, SystemStatusLevel } from "@/stores/core";
import { WarningIcon, WrenchIcon, ArrowUpRightIcon, CaretRightIcon } from "@phosphor-icons/react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { AutoHeight } from "@/components/animate-ui/primitives/effects/auto-height";
import { ScrollArea } from "@/components/ui/scroll-area";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Diamond } from "../diamond";

const CONFIG: Record<
  Exclude<SystemStatusLevel, "operational">,
  {
    gradient: string;
    glowLine: string;
    liquidBlob: string;
    border: string;
    ping: string;
    dot: string;
    iconColor: string;
    textColor: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    actionBg: string;
    Icon: typeof WarningIcon;
  }
> = {
  down: {
    gradient: "from-rose-100/90 via-rose-50/70 to-rose-100/90 dark:from-rose-950/80 dark:via-rose-900/40 dark:to-rose-950/80",
    glowLine: "from-transparent via-rose-500/40 to-transparent dark:via-rose-500/50",
    liquidBlob: "bg-rose-500/20 dark:bg-rose-500/30",
    border: "border-rose-300/60 dark:border-rose-500/20",
    ping: "bg-rose-500 dark:bg-rose-400",
    dot: "bg-rose-500 text-rose-500",
    iconColor: "text-rose-600 dark:text-rose-400",
    textColor: "text-rose-950/90 dark:text-rose-100/90",
    badgeBg: "bg-rose-500/12 dark:bg-rose-500/15",
    badgeText: "text-rose-700 dark:text-rose-300",
    badgeBorder: "border-rose-300/70 dark:border-rose-500/30",
    actionBg: "bg-rose-500/12 hover:bg-rose-500/20 text-rose-800 hover:text-rose-950 border-rose-300/70 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 dark:text-rose-200 dark:hover:text-white dark:border-rose-500/30",
    Icon: WarningIcon,
  },
  degraded: {
    gradient: "from-amber-100/90 via-amber-50/70 to-amber-100/90 dark:from-amber-950/80 dark:via-amber-900/40 dark:to-amber-950/80",
    glowLine: "from-transparent via-amber-500/40 to-transparent dark:via-amber-500/50",
    liquidBlob: "bg-amber-500/20 dark:bg-amber-500/30",
    border: "border-amber-300/60 dark:border-amber-500/20",
    ping: "bg-amber-500 dark:bg-amber-400",
    dot: "bg-amber-500",
    iconColor: "text-amber-600 dark:text-amber-400",
    textColor: "text-amber-950/90 dark:text-amber-100/90",
    badgeBg: "bg-amber-500/12 dark:bg-amber-500/15",
    badgeText: "text-amber-700 dark:text-amber-300",
    badgeBorder: "border-amber-300/70 dark:border-amber-500/30",
    actionBg: "bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 hover:text-amber-950 border-amber-300/70 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-200 dark:hover:text-white dark:border-amber-500/30",
    Icon: WarningIcon,
  },
  maintenance: {
    gradient: "from-sky-100/90 via-sky-50/70 to-sky-100/90 dark:from-sky-950/80 dark:via-sky-900/40 dark:to-sky-950/80",
    glowLine: "from-transparent via-sky-500/40 to-transparent dark:via-sky-500/50",
    liquidBlob: "bg-sky-500/20 dark:bg-sky-500/30",
    border: "border-sky-300/60 dark:border-sky-500/20",
    ping: "bg-sky-500 dark:bg-sky-400",
    dot: "bg-sky-500",
    iconColor: "text-sky-600 dark:text-sky-400",
    textColor: "text-sky-950/90 dark:text-sky-100/90",
    badgeBg: "bg-sky-500/12 dark:bg-sky-500/15",
    badgeText: "text-sky-700 dark:text-sky-300",
    badgeBorder: "border-sky-300/70 dark:border-sky-500/30",
    actionBg: "bg-sky-500/12 hover:bg-sky-500/20 text-sky-800 hover:text-sky-950 border-sky-300/70 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 dark:text-sky-200 dark:hover:text-white dark:border-sky-500/30",
    Icon: WrenchIcon,
  },
};

interface BannerItem {
  id: string;
  level: Exclude<SystemStatusLevel, "operational">;
  title?: string | null;
  message: string;
  details?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  link?: string | null;
}

export default function BackendLivenessBanner() {
  const isBackendAlive = useStore(coreStore, (state) => state.isBackendAlive);
  const systemStatuses = useStore(coreStore, (state) => state.systemStatuses);
  const lang = useStore(coreStore, (state) => state.lang);
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedBanner, setSelectedBanner] = useState<BannerItem | null>(null);

  const defaultMsgMap: Record<Exclude<SystemStatusLevel, "operational">, string> = {
    down: lang.data.common.backend_offline,
    degraded: lang.data.common.backend_degraded,
    maintenance: lang.data.common.backend_maintenance,
  };

  const banners: BannerItem[] = [];

  if (isBackendAlive === false) {
    banners.push({
      id: "backend-offline",
      level: "down",
      title: lang.data.errors.backend_offline_title,
      message: lang.data.common.backend_offline,
    });
  }

  const seenMessages = new Set<string>();
  if (isBackendAlive === false) {
    seenMessages.add(lang.data.common.backend_offline);
  }

  for (const s of systemStatuses) {
    if (s.level === "operational") continue;
    const msg = s.message || defaultMsgMap[s.level];
    if (seenMessages.has(msg)) continue;
    seenMessages.add(msg);
    banners.push({
      id: s.id || `status-${s.level}-${banners.length}`,
      level: s.level,
      title: s.title || msg,
      message: msg,
      details: s.details,
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      link: s.link,
    });
  }

  useEffect(() => {
    const el = containerRef.current;
    const updateHeight = () => {
      const h = (el && banners.length > 0 ? el.offsetHeight : 0);
      coreStore.getState().setStatusBannerHeight(h);
      document.documentElement.style.setProperty(
        "--status-banner-height",
        `${h}px`,
      );
      document.body.style.marginTop = `${h}px`;
    };

    if (!el || banners.length === 0) {
      updateHeight();
      return;
    }

    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    updateHeight();

    return () => {
      observer.disconnect();
      coreStore.getState().setStatusBannerHeight(0);
      document.documentElement.style.setProperty(
        "--status-banner-height",
        "0px",
      );
      document.body.style.marginTop = "0px";
    };
  }, [banners.length]);

  const selectedConf = selectedBanner ? CONFIG[selectedBanner.level] : null;

  return (
    <>
      <div
        ref={containerRef}
        className={cn(
          "fixed top-0 left-0 right-0 z-20999 p-1 flex flex-col pointer-events-none select-none",
          banners.length > 0 && "pointer-events-auto bg-background",
        )}
      >
        <AnimatePresence>
          {banners.map((banner) => {
            const conf = CONFIG[banner.level];
            const Icon = conf.Icon;
            const hasDetails = !!banner.details || banner.level === "maintenance";

            return (
              <motion.div
                key={banner.id}
                layout
                initial={{ y: -48, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -48, opacity: 0 }}
                transition={{ type: "spring", stiffness: 350, damping: 30 }}
                className={`pointer-events-auto flex relative w-full overflow-hidden rounded-sm bg-popover bg-linear-to-r ${conf.gradient} ${conf.border} shadow-[0_4px_16px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.36)] before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-linear-to-r before:from-transparent before:via-black/10 dark:before:via-black/20 before:to-transparent after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r ${conf.glowLine}`}
              >
                {(() => {
                  const mobileRowClass =
                    "md:hidden w-full min-w-0 px-3 py-2 flex items-center gap-2 text-left active:opacity-80";
                  const mobileContent = (
                    <>
                      <Icon className={cn("size-4 shrink-0", conf.iconColor)} weight="fill" />
                      <span
                        className={`flex-1 min-w-0 text-xs text-center font-medium tracking-wide ${conf.textColor} font-sans truncate`}
                      >
                        {banner.message}
                      </span>
                      {hasDetails ? (
                        <CaretRightIcon className={`size-3.5 shrink-0 opacity-70 ${conf.badgeText}`} weight="bold" />
                      ) : banner.link ? (
                        <ArrowUpRightIcon className={`size-3.5 shrink-0 opacity-70 ${conf.badgeText}`} weight="bold" />
                      ) : (
                        <span className="size-4 shrink-0" aria-hidden="true" />
                      )}
                    </>
                  );

                  if (hasDetails) {
                    return (
                      <button
                        type="button"
                        onClick={() => setSelectedBanner(banner)}
                        className={cn(mobileRowClass, "cursor-pointer")}
                        aria-label={`${lang.data.errors.status_levels[banner.level]}: ${banner.message}`}
                      >
                        {mobileContent}
                      </button>
                    );
                  }
                  if (banner.link) {
                    return (
                      <Link
                        href={banner.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={mobileRowClass}
                        aria-label={`${lang.data.errors.status_levels[banner.level]}: ${banner.message}`}
                      >
                        {mobileContent}
                      </Link>
                    );
                  }
                  return <div className={mobileRowClass}>{mobileContent}</div>;
                })()}

                <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] w-full flex-1 min-w-0 mx-auto pl-3 p-1 items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${conf.badgeText} shrink-0 justify-self-start`}
                  >
                    <Icon className={cn("size-4 shrink-0", conf.iconColor)} weight="fill" />
                    <span>{lang.data.errors.status_levels[banner.level]}</span>
                  </span>

                  <span
                    className={`min-w-0 text-xs flex justify-center gap-1.5 items-center text-center font-medium tracking-wide ${conf.textColor} font-sans`}
                  >
                    <Diamond className="size-4 shrink-0" />
                    <span>{banner.message}</span>
                  </span>

                  {(hasDetails || banner.link) && (
                    <div className="justify-self-end flex items-center gap-1 shrink-0">
                      {hasDetails && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setSelectedBanner(banner)}
                          className={`inline-flex items-center px-3 py-1.5 h-max rounded-l-lg rounded-r-sm text-[11px] font-semibold border-0 ${conf.actionBg} transition-interactive`}
                        >
                          <span>{lang.data.common.read_more}</span>
                        </Button>
                      )}

                      {banner.link && (
                        <Link
                          href={banner.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1 px-3 py-1.5 h-max rounded-r-lg rounded-l-sm text-[11px] font-semibold border-0 ${conf.actionBg} transition-interactive`}
                        >
                          <span>{lang.data.common.status_page}</span>
                          <ArrowUpRightIcon className="size-3" weight="bold" />
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      <Dialog
        open={!!selectedBanner}
        onOpenChange={(open) => !open && setSelectedBanner(null)}
      >
        <DialogContent
          showCloseButton={false}
          className="max-w-md! bg-popover/95 supports-backdrop-filter:backdrop-blur-xl"
        >
          <DialogHeader className="gap-2">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2 shrink-0">
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full ${selectedConf?.ping || ""
                    } opacity-75`}
                />
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${selectedConf?.dot || ""
                    }`}
                />
              </span>
              <span
                className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${selectedConf?.badgeBg || ""
                  } ${selectedConf?.badgeText || ""}`}
              >
                {selectedBanner ? lang.data.errors.status_levels[selectedBanner.level] : ""}
              </span>
            </div>
            <DialogTitle className="text-base font-bold text-foreground leading-snug">
              {selectedBanner?.title || selectedBanner?.message}
            </DialogTitle>
            {(selectedBanner?.startsAt || selectedBanner?.endsAt) && (
              <p className="text-xs text-muted-foreground font-mono">
                {selectedBanner.startsAt &&
                  new Date(selectedBanner.startsAt).toLocaleString(lang.key)}
                {selectedBanner.endsAt &&
                  ` — ${new Date(selectedBanner.endsAt).toLocaleString(lang.key)}`}
              </p>
            )}
          </DialogHeader>

          <AutoHeight>
            <div className="text-xs text-foreground/85 whitespace-pre-line leading-relaxed pr-1 bg-muted/40 p-3.5 rounded-xl border border-border/40 font-sans select-text">
              <ScrollArea className="h-64 pr-1">
                {selectedBanner?.details}
              </ScrollArea>
            </div>
          </AutoHeight>

          <DialogFooter className="mt-4 flex sm:flex-row items-center justify-between gap-2">
            {selectedBanner?.link ? (
              <a
                href={selectedBanner.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                <span>{lang.data.common.status_page}</span>
                <ArrowUpRightIcon className="size-3.5" weight="bold" />
              </a>
            ) : (
              <div />
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSelectedBanner(null)}
              className="rounded-xl p-3 h-max cursor-pointer"
            >
              {lang.data.common.close}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
