"use client";

import React, { useState } from "react";
import { useStore } from "zustand";
import { AnimatePresence, motion } from "motion/react";
import { LayoutIcon } from "@phosphor-icons/react/dist/icons/Layout";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/icons/CaretLeft";
import { CaretUpIcon } from "@phosphor-icons/react/dist/icons/CaretUp";
import { SlidersHorizontalIcon } from "@phosphor-icons/react/dist/icons/SlidersHorizontal";
import { coreStore } from "@/stores/core";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { LayoutSkeletonPreview } from "@/app/[username]/PublicProfileClient";
import { cn } from "@/lib/utils";
import { AutoHeight } from "@/components/animate-ui/primitives/effects/auto-height";

export interface LayoutSidepanelProps {
  open: boolean;
  value: number;
  accentColor?: string;
  fullWidth?: boolean;
  backdropRepeat?: boolean;
  isSaving?: boolean;
  disabled?: boolean;
  onChange: (layoutId: number) => void;
  onFullWidthChange?: (fullWidth: boolean) => void;
  onBackdropRepeatChange?: (backdropRepeat: boolean) => void;
  onClose: () => void;
}

const LAYOUT_PRESETS = [
  { id: 0 as const },
  { id: 1 as const, badge: true },
  { id: 2 as const },
  { id: 3 as const },
  { id: 4 as const, badge: true },
] as const;

export function LayoutSidepanel({
  open,
  value,
  accentColor = "#6366f1",
  fullWidth,
  backdropRepeat,
  isSaving = false,
  disabled = false,
  onChange,
  onFullWidthChange,
  onBackdropRepeatChange,
  onClose,
}: LayoutSidepanelProps) {
  const t = useStore(coreStore, (s) => s.lang.data.app.profile.layout);
  const [internalFullWidth, setInternalFullWidth] = useState(false);
  const [internalBackdropRepeat, setInternalBackdropRepeat] = useState(false);
  const isFullWidth = fullWidth ?? internalFullWidth;
  const isBackdropRepeat = backdropRepeat ?? internalBackdropRepeat;
  const isFullWidthDisabled = disabled || value === 2;
  const handleFullWidthChange = (next: boolean) => {
    if (fullWidth === undefined) setInternalFullWidth(next);
    onFullWidthChange?.(next);
  };
  const handleBackdropRepeatChange = (next: boolean) => {
    if (backdropRepeat === undefined) setInternalBackdropRepeat(next);
    onBackdropRepeatChange?.(next);
  };

  return (
    <AnimatePresence mode="wait">
      {open && (
        <motion.aside
          initial={{ opacity: 0, marginLeft: -300 }}
          animate={{ opacity: 1, marginLeft: 0 }}
          exit={{ opacity: 0, marginLeft: -300 }}
          className="flex flex-col w-72 overflow-hidden h-[calc(100dvh-48px-var(--status-banner-height,0))] md:h-[calc(100dvh-8px-var(--status-banner-height,0))] fixed top-(calc(4px+var(--status-banner-height,0))) left-0 md:left-54 z-20 rounded-sm bg-sidebar border border-border/70"
        >
          <div className="flex w-full p-3 bg-card border-b border-border/70 items-center h-max gap-2 font-medium text-base">
            <LayoutIcon size={20} />
            <h2 className="text-sm font-semibold">{t.title}</h2>
            {isSaving && <Spinner className="size-3.5 text-muted-foreground ml-1" />}
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="ml-auto rounded-lg size-8"
              aria-label={t.close_aria}
            >
              <CaretLeftIcon size={18} />
            </Button>
          </div>

          <ScrollArea className="flex flex-1 min-h-0 min-w-0">
            <div
              role="radiogroup"
              aria-label={t.group_aria}
              className="flex flex-col gap-2.5 p-3"
            >
              {LAYOUT_PRESETS.map((preset) => {
                const option = t.presets[String(preset.id) as "0" | "1" | "2" | "3" | "4"];
                const selected = value === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={disabled}
                    onClick={() => onChange(preset.id)}
                    className={cn(
                      "group w-full text-left rounded-xl border p-2.5 flex flex-col gap-2.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected
                        ? "border-primary bg-card shadow-xs ring-1 ring-primary/30"
                        : "border-border/70 bg-card/40 hover:bg-card/80 hover:border-border",
                      disabled && "opacity-50 cursor-not-allowed",
                    )}
                  >
                    <LayoutSkeletonPreview
                      layoutId={preset.id}
                      selected={selected}
                      accentColor={accentColor}
                    />
                    <div className="flex items-start justify-between gap-2 px-0.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-foreground">
                            {option.name}
                          </span>
                          {"badge" in preset && preset.badge && (
                            <span className="px-1.5 py-px rounded-md bg-primary/10 text-primary text-[10px] font-semibold">
                              {t.badge_new}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                          {option.description}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "mt-0.5 size-4 rounded-full border flex items-center justify-center shrink-0 transition-colors",
                          selected ? "border-primary" : "border-muted-foreground/40",
                        )}
                      >
                        {selected && (
                          <span className="size-2 rounded-full bg-primary" />
                        )}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </ScrollArea>

          <Collapsible
            defaultOpen={true}
            className="shrink-0 sticky bottom-0 border-t border-border/70 bg-card"
          >
            <CollapsibleTrigger className="group flex w-full items-center justify-between px-3 py-2.5 text-xs font-semibold text-foreground hover:bg-muted/50 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
              <span className="flex items-center gap-2">
                <SlidersHorizontalIcon size={15} className="text-muted-foreground" />
                {t.option_title}
              </span>
              <CaretUpIcon
                size={14}
                className="text-muted-foreground transition-transform duration-200 group-data-panel-open:rotate-180"
              />
            </CollapsibleTrigger>
            <CollapsibleContent className="overflow-hidden border-t border-border/70">
              <AutoHeight className="p-1">
                <label
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-md p-2.5 transition-all select-none",
                    isFullWidth && !isFullWidthDisabled && "bg-secondary/30 hover:bg-secondary/60",
                    isFullWidthDisabled && "opacity-50 cursor-not-allowed",
                  )}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground">
                      {t.options.full_width.name}
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                      {t.options.full_width.description}
                    </p>
                  </div>
                  <Switch
                    size="sm"
                    checked={isFullWidth}
                    disabled={isFullWidthDisabled}
                    onCheckedChange={handleFullWidthChange}
                    aria-label={t.options.full_width.aria}
                  />
                </label>
                {value === 4 && (
                  <label
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-md p-2.5 transition-all select-none",
                      isBackdropRepeat && !disabled && "bg-secondary/30 hover:bg-secondary/60",
                      disabled && "opacity-50 cursor-not-allowed",
                    )}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground">
                        {t.options.backdrop_repeat.name}
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                        {t.options.backdrop_repeat.description}
                      </p>
                    </div>
                    <Switch
                      size="sm"
                      checked={isBackdropRepeat}
                      disabled={disabled}
                      onCheckedChange={handleBackdropRepeatChange}
                      aria-label={t.options.backdrop_repeat.aria}
                    />
                  </label>
                )}
              </AutoHeight>
            </CollapsibleContent>
          </Collapsible>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
