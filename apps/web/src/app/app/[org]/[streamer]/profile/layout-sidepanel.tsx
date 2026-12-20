"use client";

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { LayoutIcon } from "@phosphor-icons/react/dist/icons/Layout";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/icons/CaretLeft";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { LayoutSkeletonPreview } from "@/app/[username]/PublicProfileClient";
import { cn } from "@/lib/utils";

export interface LayoutSidepanelProps {
  open: boolean;
  value: number;
  accentColor?: string;
  isSaving?: boolean;
  disabled?: boolean;
  onChange: (layoutId: number) => void;
  onClose: () => void;
}

interface LayoutOption {
  id: number;
  name: string;
  description: string;
  badge?: string;
}

const LAYOUT_OPTIONS: readonly LayoutOption[] = [
  {
    id: 0,
    name: "Classic",
    description: "Banner hero with split bio & tip card",
  },
  {
    id: 1,
    name: "Modern",
    description: "Centered spotlight card layout",
    badge: "New",
  },
  {
    id: 2,
    name: "Spotlight Alt",
    description: "Centered spotlight layout preset #2",
  },
] as const;

export function LayoutSidepanel({
  open,
  value,
  accentColor = "#6366f1",
  isSaving = false,
  disabled = false,
  onChange,
  onClose,
}: LayoutSidepanelProps) {
  return (
    <AnimatePresence mode="wait">
      {open && (
        <motion.aside
          initial={{ opacity: 0, marginLeft: -300 }}
          animate={{ opacity: 1, marginLeft: 0 }}
          exit={{ opacity: 0, marginLeft: -300 }}
          className="flex flex-col w-72 overflow-hidden h-[calc(100dvh-8px-var(--status-banner-height,0))] fixed top-1 left-0 md:left-54 z-20 rounded-sm bg-sidebar border border-border/70"
        >
          <div className="flex w-full p-3 bg-card border-b border-border/70 items-center h-max gap-2 font-medium text-base">
            <LayoutIcon size={20} />
            <h2 className="text-sm font-semibold">Layout</h2>
            {isSaving && <Spinner className="size-3.5 text-muted-foreground ml-1" />}
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="ml-auto rounded-lg size-8"
              aria-label="Close layout panel"
            >
              <CaretLeftIcon size={18} />
            </Button>
          </div>

          <ScrollArea className="flex flex-1 min-h-0 min-w-0">
            <div
              role="radiogroup"
              aria-label="Profile layout"
              className="flex flex-col gap-2.5 p-3"
            >
              {LAYOUT_OPTIONS.map((option) => {
                const selected = value === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={disabled}
                    onClick={() => onChange(option.id)}
                    className={cn(
                      "group w-full text-left rounded-xl border p-2.5 flex flex-col gap-2.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected
                        ? "border-primary bg-card shadow-xs ring-1 ring-primary/30"
                        : "border-border/70 bg-card/40 hover:bg-card/80 hover:border-border",
                      disabled && "opacity-50 cursor-not-allowed",
                    )}
                  >
                    <LayoutSkeletonPreview
                      layoutId={option.id}
                      selected={selected}
                      accentColor={accentColor}
                    />
                    <div className="flex items-start justify-between gap-2 px-0.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-foreground">
                            {option.name}
                          </span>
                          {option.badge && (
                            <span className="px-1.5 py-0.25 rounded-md bg-primary/10 text-primary text-[10px] font-semibold">
                              {option.badge}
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
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
