"use client";
import { useStore } from "zustand";
import { coreStore } from "@/stores/core";
import { CraneTowerIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";

export default function OrgBillingPage() {
  const lang = useStore(coreStore, (s) => s.lang);
  const ob = lang.data.app.org.billing;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full flex-1 flex flex-col items-center justify-center gap-3 min-h-[calc(100dvh-8rem)] px-4 text-center z-10"
    >
      <CraneTowerIcon weight="fill" className="size-12 text-foreground/20" />
      <h1 className="tracking-wider text-foreground/50 text-lg font-semibold">
        {lang.data.common.coming_soon}
      </h1>
      <p className="text-xs text-muted-foreground max-w-xs">
        {ob.title}
      </p>
    </motion.div>
  );
}
