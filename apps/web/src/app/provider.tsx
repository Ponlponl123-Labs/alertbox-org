"use client";

import React from "react";
import { useStore } from "zustand";
import { AnimateUIProvider } from "@animate-ui/react/provider";
import { Toaster } from "@/components/custom-ui/toast";
import { coreStore } from "@/hooks/store/core";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { Footer, Header } from "@/components/layout";
import { CountryFlagsPolyfill } from "@/components/shared";
import { HolidayOverlay } from "@/components/features/holiday";

export default function Provider({ children }: { children: React.ReactNode }) {
  const isBackendAlive = useStore(coreStore, (state) => state.isBackendAlive);
  const systemStatuses = useStore(coreStore, (state) => state.systemStatuses);

  const isBannerVisible =
    isBackendAlive === false ||
    systemStatuses.some((s) => s.level && s.level !== "operational");

  return (
    <AnimateUIProvider tempo={1.2} checkAnimation="draw">
      <Toaster progressBar={false}>
        <HolidayOverlay />
        <div
          className={cn(
            "w-dvw h-dvh transition-[padding,height] duration-200 ease-out",
            isBannerVisible && "h-[calc(100dvh-var(--status-banner-height,0px))]",
          )}
        >
          <ScrollArea
            className={cn(
              "w-full h-full z-50 transition-[border-radius] duration-200 ease-out",
              isBannerVisible && "rounded-sm overflow-hidden",
            )}
          >
            <Header />
            <main id="app" className={cn(
              "w-[calc(100dvw-var(--scrollbar-margin,0))] min-h-[calc(100dvh-var(--status-banner-height,0))] flex flex-col",
            )}>
              {children}
            </main>
            <Footer />
            <CountryFlagsPolyfill />
          </ScrollArea>
        </div>
      </Toaster>
    </AnimateUIProvider>
  );
}
