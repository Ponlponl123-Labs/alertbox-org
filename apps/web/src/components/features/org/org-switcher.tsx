"use client";
import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useUserContext } from "@/contexts/user";
import { useStore } from "zustand";
import { coreStore } from "@/stores/core";
import { orgStore } from "@/stores/org";
import { formatI18n } from "@/lib/domain/i18n";
import { cn, getFallbackInitial } from "@/lib/utils";
import { isOrgOwnerOrAdmin } from "@/lib/security/rbac";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { GalleryVerticalEnd, Plus, Check, KeyRound } from "lucide-react";
import { ChevronUpDown } from "@/components/animate-ui/icons/chevron-up-down";
import { AnimateIcon } from "@animate-ui/react/icons";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { AnimatePresence, motion } from "motion/react";
import { ScrollArea } from "@/components/ui/scroll-area";

export function OrgSwitcher({ isCollapsed }: { isCollapsed?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const { userInfo, organizations, activeOrg, setActiveOrgId, setActiveStreamerId } = useUserContext();
  const lang = useStore(coreStore, (s) => s.lang);
  const os = lang.data.components.org_switcher;
  const [open, setOpen] = useState(false);

  const stateRef = useRef({ organizations, activeOrg });
  useEffect(() => {
    stateRef.current = { organizations, activeOrg };
  }, [organizations, activeOrg]);

  const getOrgTarget = useCallback((targetOrg: (typeof organizations)[number]) => {
    const orgKey = targetOrg.slug || targetOrg.id;
    if (isOrgOwnerOrAdmin(targetOrg)) {
      return {
        targetPath: `/app/${orgKey}`,
        type: "org" as const,
        label: targetOrg.name,
        streamerId: "org",
      };
    }
    if (targetOrg.streamers?.[0]) {
      const firstStreamer = targetOrg.streamers[0];
      return {
        targetPath: `/app/${orgKey}/${firstStreamer.name || firstStreamer.id}`,
        type: "streamer" as const,
        label: firstStreamer.displayName || firstStreamer.name,
        streamerId: firstStreamer.id,
      };
    }
    return {
      targetPath: `/app/${orgKey}`,
      type: "org" as const,
      label: targetOrg.name,
      streamerId: null as string | null,
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    for (const org of organizations) {
      if (org.id === activeOrg?.id) continue;
      router.prefetch(getOrgTarget(org).targetPath);
    }
  }, [open, organizations, activeOrg?.id, getOrgTarget, router]);

  const switchToOrg = useCallback(
    (targetOrg: (typeof organizations)[number]) => {
      setActiveOrgId(targetOrg.id);
      const { targetPath, type, label, streamerId } = getOrgTarget(targetOrg);
      if (streamerId) {
        setActiveStreamerId(streamerId);
      }

      if (targetPath !== pathname) {
        orgStore.getState().setSwitchingTo({
          type,
          label,
          fromPath: pathname,
          targetPath,
          hasCache: true,
        });
      }
      startTransition(() => {
        router.push(targetPath);
      });
    },
    [getOrgTarget, pathname, router, setActiveOrgId, setActiveStreamerId],
  );

  const userFallbackName = userInfo?.displayName?.trim() || userInfo?.name?.trim();
  const displayName =
    activeOrg?.name ||
    (organizations.length === 0
      ? os.workspace
      : userFallbackName
        ? formatI18n(os.personal_org, { name: userFallbackName })
        : os.workspace);
  const displayType =
    activeOrg?.type === "ENTERPRISE"
      ? os.types.enterprise
      : activeOrg
        ? os.types.community
        : organizations.length === 0
          ? os.no_org
          : os.types.community;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const num = parseInt(e.key, 10);
      const { organizations: orgs, activeOrg: currentOrg } = stateRef.current;
      if (!Number.isNaN(num) && num >= 1 && num <= orgs.length) {
        e.preventDefault();
        const targetOrg = orgs[num - 1];
        if (targetOrg && targetOrg.id !== currentOrg?.id) {
          switchToOrg(targetOrg);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [switchToOrg]);

  return (
    <div className="w-full shrink-0 mb-1">
      <Popover open={open} onOpenChange={setOpen}>
        <AnimateIcon animateOnHover animation="default" asChild>
          <PopoverTrigger
            className={cn(
              "w-full p-1 rounded-xl hover:bg-foreground/10 border-2 border-transparent data-popup-open:border-border data-popup-open:bg-foreground/5 text-left select-none outline-none focus-visible:ring-1 focus-visible:ring-primary",
              isCollapsed && "justify-center p-0",
            )}
            title={displayName}
          >
            <AnimatePresence mode="popLayout">
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.95, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
                exit={{ opacity: 0, y: -6, scale: 0.95, filter: "blur(4px)" }}
                transition={{
                  duration: 0.36,
                  ease: "easeOut",
                }}
                className="flex items-center gap-2"
                key={activeOrg?.id}
              >
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-foreground text-background shrink-0 shadow-sm font-semibold text-xs">
                  {activeOrg?.avatar ? (
                    <Image
                      src={activeOrg.avatar}
                      alt={displayName}
                      width={32}
                      height={32}
                      className="size-full rounded-lg object-cover"
                      unoptimized
                    />
                  ) : (
                    <GalleryVerticalEnd className="size-4" />
                  )}
                </div>

                {!isCollapsed && (
                  <div className="grid flex-1 text-left text-sm leading-tight min-w-0">
                    <span className="truncate font-medium text-foreground text-xs">
                      {displayName}
                    </span>
                    <span className="truncate text-[10px] text-muted-foreground">
                      {displayType}
                    </span>
                  </div>
                )}

                {!isCollapsed && (
                  <ChevronUpDown className="ml-auto size-4 text-muted-foreground/70 shrink-0" />
                )}
              </motion.div>
            </AnimatePresence>
          </PopoverTrigger>
        </AnimateIcon>

        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-64 p-1.5 rounded-xl bg-popover text-popover-foreground shadow-none border-none"
        >
          <div className="flex flex-col gap-0.5">
            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
              {os.organizations}
            </div>
            <ScrollArea className="flex flex-col gap-0.5 max-h-52">
              {organizations.length > 0 ? (
                organizations.map((org, index) => {
                  const isSelected = org.id === activeOrg?.id;
                  return (
                    <button
                      key={org.id}
                      type="button"
                      onClick={() => {
                        switchToOrg(org);
                        setOpen(false);
                      }}
                      className={cn(
                        "flex items-center gap-2.5 w-full p-2 rounded-lg text-left text-xs",
                        isSelected
                          ? "bg-accent text-accent-foreground font-medium"
                          : "hover:bg-accent/60 text-foreground/80",
                      )}
                    >
                      <div className="flex size-7 items-center justify-center rounded-md bg-foreground text-background font-semibold text-[10px] shrink-0">
                        {org.avatar ? (
                          <Image
                            src={org.avatar}
                            alt={org.name}
                            width={24}
                            height={24}
                            className="size-full rounded-md object-cover"
                            unoptimized
                          />
                        ) : (
                          getFallbackInitial(org.name)
                        )}
                      </div>
                      <div className="grid flex-1 min-w-0 leading-tight">
                        <span className="truncate font-medium">{org.name}</span>
                        <span className="truncate text-[10px] text-muted-foreground">
                          {typeof org.type === "string" && org.type.toUpperCase() === "ENTERPRISE"
                            ? os.types.enterprise
                            : os.types.community}
                        </span>
                      </div>
                      <KbdGroup>
                        <Kbd className="rounded-sm bg-background">Alt + {index + 1}</Kbd>
                      </KbdGroup>
                      {isSelected && <Check className="size-3.5 text-primary shrink-0" />}
                    </button>
                  );
                })
              ) : (
                <div className="flex items-center gap-2.5 w-full p-2 rounded-lg text-left text-xs text-muted-foreground">
                  <div className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground font-semibold text-[10px] shrink-0">
                    <GalleryVerticalEnd className="size-3" />
                  </div>
                  <div className="grid flex-1 min-w-0 leading-tight">
                    <span className="truncate font-medium">{os.no_org}</span>
                    <span className="truncate text-[10px] text-muted-foreground">{os.workspace}</span>
                  </div>
                </div>
              )}
            </ScrollArea>
            <button
              type="button"
              className="flex items-center gap-2.5 w-full p-2 rounded-lg hover:bg-accent/60 hover:text-accent-foreground text-xs font-medium text-foreground/80 text-left"
              onClick={() => {
                setOpen(false);
                router.push("/app/org/create");
              }}
            >
              <div className="flex size-7 items-center justify-center rounded-lg border border-dashed border-border shrink-0">
                <Plus className="size-3.5" />
              </div>
              <span>{os.create_org}</span>
            </button>
            <button
              type="button"
              className="flex items-center gap-2.5 w-full p-2 rounded-lg hover:bg-accent/60 hover:text-accent-foreground text-xs font-medium text-foreground/80 text-left"
              onClick={() => {
                setOpen(false);
                router.push("/app/org/join");
              }}
            >
              <div className="flex size-7 items-center justify-center rounded-lg border border-dashed border-border shrink-0">
                <KeyRound className="size-3.5" />
              </div>
              <span>{os.join_org}</span>
            </button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

export default OrgSwitcher;
