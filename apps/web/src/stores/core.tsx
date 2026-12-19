"use client";

import lang, { Language, isValidLanguageKey, languageKeys } from "@/lib/domain/i18n";
import { flushSync } from "react-dom";
import { createStore } from "zustand";

export type SystemStatusLevel = "down" | "degraded" | "maintenance" | "operational";

export type SystemStatus = {
  id?: string;
  level: SystemStatusLevel;
  title?: string | null;
  message?: string | null;
  details?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  link?: string | null;
};

type CoreStoreState = {
  lang: Language;
  isDark: boolean;
  isSidebarHiddenOnMobile: boolean;
  isSidebarCollapsed: boolean;
  isBackendAlive: boolean | null;
  systemStatus: SystemStatus | null;
  systemStatuses: SystemStatus[];
  openAccordions: Record<string, boolean>;
  statusBannerHeight: number;
};

type CoreStoreActions = {
  toggleTheme: () => void;
  setTheme: (isDark: boolean) => void;
  hydrateTheme: () => void;
  setSidebarHiddenOnMobile: (state: boolean) => void;
  setSidebarCollapsed: (state: boolean) => void;
  setLang: (nextLang: languageKeys) => void;
  hydrateLang: () => void;
  setBackendAlive: (alive: boolean | null) => void;
  setSystemStatus: (status: SystemStatus | null) => void;
  setSystemStatuses: (statuses: SystemStatus[]) => void;
  setStatusBannerHeight: (height: number) => void;
  setAccordionOpen: (key: string, isOpen: boolean) => void;
  hydrateSidebar: () => void;
};

type CoreStore = CoreStoreState & CoreStoreActions;

export const LANG_STORAGE_KEY = "alertbox-org-webapp-lang";

export function readStoredLanguageKey(): languageKeys {
  if (typeof window === "undefined") return "en-US";
  try {
    const stored = localStorage.getItem(LANG_STORAGE_KEY);
    if (stored && isValidLanguageKey(stored)) return stored;
  } catch {}
  return "en-US";
}

let activeThemeVt: { finished: Promise<void>; skipTransition?: () => void } | null = null;

function applyThemeWithBlinds(nextDark: boolean, commit: () => void): void {
  if (typeof window === "undefined") {
    commit();
    return;
  }
  const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => {
      finished: Promise<void>;
      ready?: Promise<void>;
      skipTransition?: () => void;
    };
  };
  if (prefersReduced || typeof doc.startViewTransition !== "function") {
    commit();
    return;
  }
  activeThemeVt?.skipTransition?.();
  const root = document.documentElement;
  root.dataset.themeVt = nextDark ? "blinds-dark" : "blinds-light";
  const vt = doc.startViewTransition(() => {
    flushSync(commit);
  });
  activeThemeVt = vt;
  vt.finished.finally(() => {
    if (activeThemeVt === vt) {
      activeThemeVt = null;
      delete root.dataset.themeVt;
    }
  });
}

export const coreStore = createStore<CoreStore>()((set, get) => ({
  lang: lang("en-US"),
  isDark: typeof document !== "undefined" ? document.documentElement.classList.contains("dark") : true,
  isSidebarHiddenOnMobile: false,
  isSidebarCollapsed: false,
  isBackendAlive: null,
  systemStatus: null,
  systemStatuses: [],
  statusBannerHeight: 0,
  openAccordions: {
    alertbox: true,
    settings: true,
  },
  toggleTheme: () => {
    const next = !get().isDark;
    applyThemeWithBlinds(next, () => {
      if (typeof window !== "undefined") {
        document.documentElement.classList.toggle("dark", next);
        localStorage.setItem("theme", next ? "dark" : "light");
      }
      set({ isDark: next });
    });
  },
  setTheme: (isDark) => {
    if (get().isDark === isDark) return;
    applyThemeWithBlinds(isDark, () => {
      if (typeof window !== "undefined") {
        document.documentElement.classList.toggle("dark", isDark);
        localStorage.setItem("theme", isDark ? "dark" : "light");
      }
      set({ isDark });
    });
  },
  hydrateTheme: () => {
    if (typeof window === "undefined") return;
    const isDark = document.documentElement.classList.contains("dark");
    set({ isDark });
  },
  setSidebarHiddenOnMobile: (b) => {
    set({ isSidebarHiddenOnMobile: b });
  },
  setSidebarCollapsed: (b) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("alertbox-sidebar-collapsed", b ? "true" : "false");
    }
    set({ isSidebarCollapsed: b });
  },
  setLang: (nextLang: languageKeys) => {
    if (typeof window !== "undefined") {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
      document.documentElement.lang = nextLang;
    }
    set({ lang: lang(nextLang) });
  },
  hydrateLang: () => {
    if (typeof window === "undefined") return;

    const stored = localStorage.getItem(LANG_STORAGE_KEY);
    if (stored && isValidLanguageKey(stored)) {
      document.documentElement.lang = stored;
      set({ lang: lang(stored) });
    }
  },
  setBackendAlive: (alive) => {
    set({ isBackendAlive: alive });
  },
  setSystemStatus: (status) => {
    set({ systemStatus: status, systemStatuses: status ? [status] : [] });
  },
  setSystemStatuses: (statuses) => {
    set({ systemStatuses: statuses, systemStatus: statuses[0] || null });
  },
  setStatusBannerHeight: (statusBannerHeight) => {
    set({ statusBannerHeight });
  },
  setAccordionOpen: (key, isOpen) => {
    set((state) => {
      if (state.openAccordions[key] === isOpen) return state;
      const nextOpenAccordions = { ...state.openAccordions, [key]: isOpen };
      if (typeof window !== "undefined") {
        localStorage.setItem("alertbox-sidebar-open-accordions", JSON.stringify(nextOpenAccordions));
      }
      return { openAccordions: nextOpenAccordions };
    });
  },
  hydrateSidebar: () => {
    if (typeof window === "undefined") return;

    const collapsedStored = localStorage.getItem("alertbox-sidebar-collapsed");
    const openAccordionsStored = localStorage.getItem("alertbox-sidebar-open-accordions");

    const updates: Partial<CoreStoreState> = {};
    if (collapsedStored !== null) {
      updates.isSidebarCollapsed = collapsedStored === "true";
    }
    if (openAccordionsStored !== null) {
      try {
        updates.openAccordions = JSON.parse(openAccordionsStored);
      } catch (e) {
        console.error(e);
      }
    }
    if (Object.keys(updates).length > 0) {
      set(updates);
    }
  },
}));
