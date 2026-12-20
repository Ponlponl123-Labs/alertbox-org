"use client";

import { memo } from "react";
import { useStore } from "zustand";
import { coreStore } from "@/stores/core";
import PixelSnow from "@/components/PixelSnow";

export const ChristmasOverlay = memo(function ChristmasOverlay() {
  const isDark = useStore(coreStore, (s) => s.isDark);

  return (
    <PixelSnow
      color={isDark ? "#ffffff" : "#94a3b8"}
      variant="snowflake"
      density={0.15}
      speed={1}
      wind={0.25}
      flakeSize={1}
      pixelSize={1}
      dpr={1}
      scrollParallax={0.6}
      invertScrollParallax={true}
      glow={0.8}
      mouseInteraction={false}
      sway={0.5}
      twinkle={0.35}
      accumulate={false}
      depth={0.6}
      brightness={1}
      fade={0}
      opacity={1}
      intro
      lightMode={!isDark}
    />
  );
});

export default ChristmasOverlay;
