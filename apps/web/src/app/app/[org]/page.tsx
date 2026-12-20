"use client";
import { useUserContext } from "@/contexts/user";
import { useStore } from "zustand";
import { coreStore } from "@/stores/core";
import { formatCount, formatI18n } from "@/lib/domain/i18n";
import {
  BuildingsIcon,
  SmileyIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { cn, getFallbackInitial } from "@/lib/utils";
import ContributionSkyline from "@/components/ui/contribution-skyline";
import OrgAnalytics from "@/components/features/org/org-analytics";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { useParams, usePathname } from "next/navigation";
import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { Input } from "react-smooth-input";
import { orgStore } from "@/stores/org";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function OrgOverviewPage({ demo, setName }: { demo?: boolean, setName?: (name: string) => void }) {
  const params = useParams();
  const pathname = usePathname();
  const orgParam = params?.org as string | undefined;
  const lang = useStore(coreStore, (s) => s.lang);
  const switchingTo = useStore(orgStore, (s) => s.switchingTo);
  const settledCachedPath = useStore(orgStore, (s) => s.settledCachedPath);
  const skipInitial =
    !demo &&
    Boolean(
      (settledCachedPath && settledCachedPath === pathname) ||
        (switchingTo?.hasCache && pathname !== switchingTo.fromPath),
    );
  const { organizations, activeOrg: storeActiveOrg } = useUserContext();
  const activeOrg = demo
    ? null
    : switchingTo?.hasCache
      ? storeActiveOrg
      : organizations.find((o) => o.id === orgParam || o.slug === orgParam) || storeActiveOrg;

  const streamers = demo ? [] : activeOrg?.streamers || [];
  const orgSlug = demo ? "" : activeOrg?.slug || activeOrg?.id || "org";

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLElement | null>(null);
  const [hasScrollContainer, setHasScrollContainer] = useState(false);

  useIsomorphicLayoutEffect(() => {
    if (rootRef.current) {
      const container = rootRef.current.closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
      scrollContainerRef.current = container;
      setHasScrollContainer(Boolean(container));
    }
  }, []);

  const { scrollY } = useScroll({
    container: hasScrollContainer ? scrollContainerRef : undefined,
  });

  const bannerY = useTransform(scrollY, [0, 300], [0, 95]);
  const bannerScale = useTransform(scrollY, [-120, 0, 300], [1.12, 1, 1.05]);
  const bannerOpacity = useTransform(scrollY, [0, 260], [1, 0.35]);

  const bannerUrl = demo ? "" : activeOrg?.banner;
  const [loadedBannerUrl, setLoadedBannerUrl] = useState<string | null>(null);
  const isBannerLoaded = Boolean(bannerUrl && loadedBannerUrl === bannerUrl);

  return (
    <div
      ref={rootRef}
      className={cn("flex flex-col gap-6 relative", demo && "overflow-hidden")}
    >
      <AnimatePresence initial={!skipInitial}>
        {bannerUrl && (
          <motion.div
            key={bannerUrl}
            initial={skipInitial ? false : { opacity: 0, filter: "blur(6px)" }}
            animate={{
              opacity: isBannerLoaded ? 1 : 0,
              filter: isBannerLoaded ? "blur(0px)" : "blur(6px)",
              transitionEnd: isBannerLoaded ? { filter: "none" } : undefined,
            }}
            exit={{ opacity: 0, filter: "blur(6px)" }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            className="w-full pointer-events-none top-0 left-0 z-0 absolute mask-b-from-0% overflow-hidden"
          >
            <motion.div
              style={{ y: bannerY, scale: bannerScale, opacity: bannerOpacity }}
              className="w-full origin-top"
            >
              <motion.div
                initial={skipInitial ? false : { scale: 1.14 }}
                animate={{
                  scale: !bannerUrl || isBannerLoaded ? 1 : 1.14,
                }}
                exit={{ scale: 1.08 }}
                transition={{ type: "spring", stiffness: 95, damping: 22, mass: 1.15 }}
                className="will-change-transform"
              >
                <Image
                  src={bannerUrl}
                  alt={lang.data.common.aria.banner_alt}
                  className="w-full min-h-80 object-cover select-none"
                  width={720}
                  height={288}
                  onLoad={() => setLoadedBannerUrl(bannerUrl)}
                  unoptimized
                />
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        layout
        initial={false}
        animate={{ marginTop: bannerUrl ? 104 : 0 }}
      >
        <motion.div
          initial={skipInitial ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          className="w-full mx-auto max-w-384 px-4 pt-6 sm:px-8 sm:pt-10 lg:px-12 lg:pt-12 flex flex-col gap-1 z-10"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between **:font-heading gap-4">
            <div className="w-full">
              <div className="flex items-center gap-2 text-primary font-semibold text-xs tracking-wider uppercase">
                <BuildingsIcon size={16} weight="bold" />
                <span>{lang.data.app.org.overview.eyebrow}</span>
              </div>
              {
                demo ? (
                  <Input
                    type="text"
                    placeholder={lang.data.app.org.overview.example_placeholder}
                    onChange={(e) => setName?.(e.target.value)}
                    fontStyle={{
                      fontFamily: "var(--font-heading)",
                      fontWeight: "500",
                      fontSize: "36px"
                    }}
                    customMotion={{
                      char: {
                        initial: {
                          x: 3,
                          opacity: 0,
                          filter: "blur(6px)"
                        },
                        animate: {
                          x: 0,
                          opacity: 1,
                          filter: "blur(0px)"
                        }
                      }
                    }}
                    className="mt-2"
                    classNames={{
                      inputWrapper: "h-[stretch]",
                      base: "h-max min-h-14 p-0 bg-transparent! data-[focused=true]:bg-transparent! data-[focused=true]:dark:bg-transparent! border-0! rounded-none",
                    }}
                  />
                ) : (
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.h1
                      key={activeOrg?.id || "org-title"}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                      className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-medium tracking-tight text-foreground mt-3"
                    >
                      {activeOrg?.name}
                    </motion.h1>
                  </AnimatePresence>
                )
              }
            </div>
          </div>

          <ContributionSkyline
            orgId={demo ? "" : activeOrg?.id || activeOrg?.slug}
          />

          <OrgAnalytics orgId={demo ? "" : activeOrg?.id || activeOrg?.slug} />
        </motion.div>

        <div className="flex flex-col gap-3 w-full mx-auto max-w-384 px-4 pb-6 sm:px-8 sm:pb-8 lg:px-12 lg:pb-12 mt-6">
          <div className="flex items-center justify-between bg-card rounded-xl p-5">
            <div className="flex flex-col gap-1">
              <h2 className="text-xl font-medium">{lang.data.common.channels}</h2>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={`${activeOrg?.id || "org"}-${streamers.length}`}
                  initial={{ opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -3 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="flex font-medium items-center gap-2"
                >
                  <p className="text-sm text-muted-foreground font-baijamjuree">
                    {activeOrg?.name || lang.data.common.organization}
                  </p>
                  <p className="text-sm text-muted-foreground font-baijamjuree">•</p>
                  <p className="text-sm text-muted-foreground font-baijamjuree">
                    {formatI18n(
                      formatCount(
                        lang.data.common.channel_count_one,
                        lang.data.common.channel_count_other,
                        streamers.length,
                      ),
                      { count: streamers.length },
                    )}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
            <Link
              href={`/app/${orgSlug}/streamers`}
            >
              <Button className={"rounded-lg p-3 h-max"}>
                <SmileyIcon weight="bold" />
                <span>{lang.data.app.org.overview.manage_all}</span>
              </Button>
            </Link>
          </div>

          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={activeOrg?.id || "channels-grid"}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3"
            >
              {streamers.map((s) => {
                const streamerKey = s.name || s.id;
                return (
                  <Link
                    key={s.id}
                    href={`/app/${orgSlug}/${streamerKey}`}
                  >
                    <Button
                      className="p-1 w-full h-max rounded-xl not-hover:grayscale transition-all duration-250 ease-in-out"
                      variant="ghost"
                    >
                      <div className="flex flex-col gap-1 min-w-0 flex-1">
                        <div className="w-full aspect-square rounded-lg bg-primary/10 text-primary font-bold text-sm flex items-center justify-center shrink-0">
                          {s.avatar ? (
                            <Image
                              src={s.avatar}
                              alt={s.name}
                              width={128}
                              height={128}
                              className="w-full aspect-square rounded-lg object-cover pointer-events-none select-none"
                              unoptimized
                            />
                          ) : (
                            getFallbackInitial(s.displayName || s.name)
                          )}
                        </div>
                        <div className="grid leading-tight min-w-0 text-start">
                          <span className="truncate font-medium text-foreground mt-1 text-lg font-heading">
                            {s.displayName || s.name}
                          </span>
                          <span className="truncate my-1 text-xs text-muted-foreground">
                            @{s.name}
                          </span>
                        </div>
                      </div>
                    </Button>
                  </Link>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
