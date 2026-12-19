"use client";

import { memo } from "react";
import { ChristmasOverlay } from "./christmas";

const HOLIDAYS = [
  { start: 1222, end: 1230, Component: ChristmasOverlay },
] as const;

const VIEW_TRANSITION_CSS =
  "::view-transition-group(holiday-overlay){z-index:9999;pointer-events:none;animation:none}" +
  "::view-transition-old(holiday-overlay){display:none}" +
  "::view-transition-new(holiday-overlay){animation:none}";

export const HolidayOverlay = memo(function HolidayOverlay() {
  const now = new Date();
  const mmdd = (now.getMonth() + 1) * 100 + now.getDate();
  const active = HOLIDAYS.find(({ start, end }) => mmdd >= start && mmdd <= end);

  if (!active) return null;

  const Overlay = active.Component;

  return (
    <div
      className="fixed top-0 left-0 w-dvw h-dvh z-9999 pointer-events-none"
      style={{ viewTransitionName: "holiday-overlay" }}
    >
      <style href="holiday-overlay" precedence="default">
        {VIEW_TRANSITION_CSS}
      </style>
      <Overlay />
    </div>
  );
});

export default HolidayOverlay;
