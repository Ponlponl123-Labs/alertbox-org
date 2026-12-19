"use client";

import { createStore } from "zustand";
import { eden } from "@/lib/api/eden";
import {
  VIOLATION_CACHE_TTL_MS,
  SAMPLE_VIOLATIONS_BY_SCOPE,
  isSampleViolationsEnabled,
} from "@/consts/domain/violation";
import type { ViolationResponse, ViolationScope } from "@/types";

type AuthFetch = (url: string, init?: RequestInit) => Promise<Response>;

interface CacheEntry {
  data: ViolationResponse;
  fetchedAt: number;
}

export interface ViolationStoreState {
  cache: Record<string, CacheEntry>;
  fetchScope: (
    key: string,
    fetcher: () => Promise<{ data: unknown; error: unknown }>,
    force?: boolean,
  ) => Promise<ViolationResponse | null>;
  fetchUserViolations: (authFetch?: AuthFetch, force?: boolean) => Promise<ViolationResponse | null>;
  fetchOrgViolations: (
    orgId: string,
    authFetch?: AuthFetch,
    force?: boolean,
  ) => Promise<ViolationResponse | null>;
  fetchStreamerViolations: (
    orgId: string,
    streamerId: string,
    authFetch?: AuthFetch,
    force?: boolean,
  ) => Promise<ViolationResponse | null>;
  clear: () => void;
}

const inFlight = new Map<string, Promise<ViolationResponse | null>>();

function resolveScopeFromKey(key: string): ViolationScope {
  if (key.startsWith("streamer:")) return "streamer";
  if (key.startsWith("org:")) return "org";
  return "user";
}

export const violationStore = createStore<ViolationStoreState>()((set, get) => ({
  cache: {},

  fetchScope: async (key, fetcher, force = false) => {
    if (isSampleViolationsEnabled()) {
      const data = SAMPLE_VIOLATIONS_BY_SCOPE[resolveScopeFromKey(key)];
      set((state) => ({
        cache: {
          ...state.cache,
          [key]: { data, fetchedAt: Date.now() },
        },
      }));
      return data;
    }

    const existing = get().cache[key];
    if (!force && existing && Date.now() - existing.fetchedAt < VIOLATION_CACHE_TTL_MS) {
      return existing.data;
    }

    const pending = inFlight.get(key);
    if (pending) return pending;

    const req = (async () => {
      try {
        const { data, error } = await fetcher();
        if (error || !data) return null;
        const parsed = data as ViolationResponse;
        if (!Array.isArray(parsed.violate)) return null;
        set((state) => ({
          cache: {
            ...state.cache,
            [key]: { data: parsed, fetchedAt: Date.now() },
          },
        }));
        return parsed;
      } catch {
        return null;
      } finally {
        inFlight.delete(key);
      }
    })();

    inFlight.set(key, req);
    return req;
  },

  fetchUserViolations: (_authFetch, force) =>
    get().fetchScope("user", () => eden.v1.me.violations.get(), force),

  fetchOrgViolations: (orgId, _authFetch, force) =>
    get().fetchScope(`org:${orgId}`, () => eden.v1.org({ orgId }).violations.get(), force),

  fetchStreamerViolations: (orgId, streamerId, _authFetch, force) =>
    get().fetchScope(
      `streamer:${orgId}:${streamerId}`,
      () => eden.v1.org({ orgId }).streamers({ streamerId }).violations.get(),
      force,
    ),

  clear: () => {
    inFlight.clear();
    set({ cache: {} });
  },
}));
