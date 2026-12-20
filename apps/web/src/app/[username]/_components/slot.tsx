"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function renderSlot(
  render: React.ReactElement,
  props: Record<string, unknown>,
) {
  const existing = (render.props ?? {}) as Record<string, unknown>;
  const mergedOnClick =
    typeof existing.onClick === "function" || typeof props.onClick === "function"
      ? (e: React.MouseEvent) => {
          if (typeof existing.onClick === "function") existing.onClick(e);
          if (!e.defaultPrevented && typeof props.onClick === "function") {
            props.onClick(e);
          }
        }
      : undefined;

  return React.cloneElement(render, {
    ...props,
    ...existing,
    className: cn(
      props.className as string | undefined,
      existing.className as string | undefined,
    ),
    ...(mergedOnClick ? { onClick: mergedOnClick } : {}),
  } as Record<string, unknown>);
}
