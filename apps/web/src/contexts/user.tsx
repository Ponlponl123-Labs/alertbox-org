"use client";
import { User, Organization, Streamer, OrganizationMember } from "@/types/user.types";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { setCookie, getCookie, deleteCookie } from "cookies-next/client";
import { getDiscordRedirectUri } from "@/lib/api/endpoint";
import {
  abortInFlightOrgRequests,
  clearInFlightRequests,
  createApiClient,
  eden,
  edenFetch,
  publicEden,
  setOnUnauthorizedHandler,
} from "@/lib/api/eden";
import { checkIsAlertboxProduction, isSelfHosted } from "@/lib/api/instance";
import { clearAllClientCaches } from "@/lib/api/lru-cache";
import { isHttpsRuntime, safeDecodeBase64 } from "@/lib/security/security";

import { useStore } from "zustand";
import { orgStore, selectActiveOrg, selectActiveStreamer } from "@/stores/org";

export interface UserContext {
  userInfo: User | null;
  isAuthLoading: boolean;
  login: (code: string) => Promise<boolean>;
  logout: () => void;
  patchUserInfo: (patch: Partial<User>) => void;
  patchStreamer: (streamerId: string, patch: Partial<Streamer>) => void;
  patchOrg: (patch: Partial<Organization>) => void;
  organizations: Organization[];
  activeOrg: Organization | null;
  activeStreamer: Streamer | null;
  isOrgMode: boolean;
  setOrgMode: (enabled: boolean) => void;
  setActiveOrgId: (id: string) => void;
  setActiveStreamerId: (id: string | null) => void;
  removeStreamer: (streamerId: string) => void;
  removeOrganization: (orgId: string) => void;
  addStreamer: (streamer: Streamer) => void;
  refreshUserInfo: () => Promise<void>;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  isSelfHosted: boolean;
}

const userContext = createContext<UserContext>({
  userInfo: null,
  isAuthLoading: true,
  login: async () => false,
  logout: () => {},
  patchUserInfo: () => {},
  patchStreamer: () => {},
  patchOrg: () => {},
  removeStreamer: () => {},
  removeOrganization: () => {},
  addStreamer: () => {},
  refreshUserInfo: async () => {},
  organizations: [],
  activeOrg: null,
  activeStreamer: null,
  isOrgMode: false,
  setOrgMode: () => {},
  setActiveOrgId: () => {},
  setActiveStreamerId: () => {},
  authFetch: async () => new Response(),
  isSelfHosted: true,
});

function getRawTokenFromCookie(rawCookie: unknown): string | null {
  if (!rawCookie) return null;
  const decoded = safeDecodeBase64(String(rawCookie));
  if (!decoded) {
    deleteCookie("USRSS", { path: "/" });
    return null;
  }
  return decoded;
}

export const UserContextProvider = ({ children }: { children: ReactNode }) => {
  const [userInfo, setUserInfo] = useState<UserContext["userInfo"]>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [selfHosted, setSelfHosted] = useState<boolean>(isSelfHosted());

  useEffect(() => {
    let active = true;
    void checkIsAlertboxProduction().then((isProd) => {
      if (active) setSelfHosted(!isProd);
    });
    return () => {
      active = false;
    };
  }, []);

  const organizations = useStore(orgStore, (s) => s.organizations);
  const activeOrg = useStore(orgStore, selectActiveOrg);
  const activeStreamer = useStore(orgStore, selectActiveStreamer);
  const isOrgMode = useStore(orgStore, (s) => s.isOrgMode);

  const setActiveOrgId = useCallback((id: string) => {
    orgStore.getState().setActiveOrgId(id);
  }, []);

  const setActiveStreamerId = useCallback((id: string | null) => {
    orgStore.getState().setActiveStreamerId(id);
  }, []);

  const setOrgMode = useCallback((enabled: boolean) => {
    orgStore.getState().setOrgMode(enabled);
  }, []);

  const patchStreamer = useCallback((streamerId: string, patch: Partial<Streamer>) => {
    orgStore.getState().updateStreamer(streamerId, patch);
  }, []);

  const patchUserInfo = useCallback(
    (patch: Partial<User> | Record<string, unknown>) => {
      const p = patch as Record<string, unknown>;

      if (Array.isArray(p.memberships)) {
        queueMicrotask(() => {
          orgStore.getState().syncFromMemberships(p.memberships as OrganizationMember[]);
        });
      }

      setUserInfo((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          ...(typeof p.name === "string" ? { name: p.name } : {}),
          ...(typeof p.displayName === "string" ? { displayName: p.displayName } : {}),
          ...(typeof p.avatar === "string" ? { avatar: p.avatar } : {}),
          ...(typeof p.email === "string" ? { email: p.email } : {}),
          ...(Array.isArray(p.memberships)
            ? { memberships: p.memberships as OrganizationMember[] }
            : {}),
        };
      });
    },
    [],
  );

  const activeOrgIdRef = useRef<string | null>(orgStore.getState().activeOrgId);

  useEffect(() => {
    setOnUnauthorizedHandler(() => {
      deleteCookie("USRSS", { path: "/" });
    });
    const unsub = orgStore.subscribe((state) => {
      if (state.activeOrgId !== activeOrgIdRef.current) {
        activeOrgIdRef.current = state.activeOrgId;
        abortInFlightOrgRequests();
      }
    });
    return () => {
      setOnUnauthorizedHandler(null);
      unsub();
    };
  }, []);

  const fetchMe = useCallback(
    async (token?: string, signal?: AbortSignal): Promise<boolean> => {
      try {
        const client = token ? createApiClient(token) : eden;
        const { data, status } = await client.v1.me.get({
          fetch: { cache: "no-store", ...(signal ? { signal } : {}) },
        });
        if (status === 401) {
          deleteCookie("USRSS", { path: "/" });
          return false;
        }
        if (data) {
          const user = data as unknown as User;
          if (!signal?.aborted) {
            setUserInfo(user);
            orgStore.getState().syncFromMemberships(user.memberships);
          }
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [],
  );

  const authFetch = useCallback(
    (url: string, init?: RequestInit): Promise<Response> => edenFetch(url, init),
    [],
  );

  const login = useCallback(
    async (code: string): Promise<boolean> => {
      try {
        const { data, error } = await publicEden.v1.auth.discord.post({
          code,
          redirect_uri: getDiscordRedirectUri(),
        });

        if (!error && typeof data === "string") {
          const token = data.trim();
          if (token) {
            setCookie("USRSS", btoa(token), {
              maxAge: 2 * 60 * 60 * 24,
              path: "/",
              sameSite: "lax",
              secure: isHttpsRuntime(),
            });
            await fetchMe(token);
            setIsAuthLoading(false);
            return true;
          }
        }

        return false;
      } catch {
        return false;
      }
    },
    [fetchMe],
  );

  const logout = useCallback(async () => {
    let ok = false;
    try {
      const token = getRawTokenFromCookie(getCookie("USRSS"));
      if (token) {
        const { error } = await createApiClient(token).v1.auth.delete(undefined, {
          fetch: { signal: AbortSignal.timeout(5000) },
        });
        ok = !error;
      }
    } catch {
      ok = false;
    } finally {
      clearInFlightRequests();
      deleteCookie("USRSS", { path: "/" });
      deleteCookie("ab_org_id", { path: "/" });
      deleteCookie("ab_streamer_id", { path: "/" });
      clearAllClientCaches();
      if (typeof window !== "undefined") {
        try {
          localStorage.removeItem("ab_active_org_id");
          localStorage.removeItem("ab_active_streamer_id");
          localStorage.removeItem("ab_view_mode");
        } catch {}
        window.location.reload();
      }
    }
    return ok;
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      try {
        const token = getRawTokenFromCookie(getCookie("USRSS"));
        if (!token) return;
        await fetchMe(token, controller.signal);
      } finally {
        if (!controller.signal.aborted) {
          setIsAuthLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [fetchMe]);

  const patchOrg = useCallback((patch: Partial<Organization>) => {
    const active = selectActiveOrg(orgStore.getState());
    if (active) {
      orgStore.getState().updateOrganization(active.id, patch);
    }
  }, []);

  const refreshUserInfo = useCallback(async () => {
    const token = getRawTokenFromCookie(getCookie("USRSS"));
    if (!token) return;
    await fetchMe(token);
  }, [fetchMe]);

  const removeStreamer = useCallback((streamerId: string) => {
    orgStore.getState().removeStreamer(streamerId);
    setUserInfo((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        memberships: prev.memberships?.map((m) => ({
          ...m,
          organization: {
            ...m.organization,
            streamers: (m.organization.streamers || []).filter(
              (s: Streamer) => s.id !== streamerId && s.name !== streamerId,
            ),
          },
        })),
      };
    });
  }, []);

  const removeOrganization = useCallback((orgId: string) => {
    orgStore.getState().removeOrganization(orgId);
    setUserInfo((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        memberships: prev.memberships?.filter(
          (m) => m.organization.id !== orgId && m.organization.slug !== orgId,
        ),
      };
    });
  }, []);

  const addStreamer = useCallback((streamer: Streamer) => {
    const active = selectActiveOrg(orgStore.getState());
    if (active) {
      orgStore.getState().addStreamer(active.id, streamer);
      setUserInfo((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          memberships: prev.memberships?.map((m) => {
            if (m.organization.id !== active.id && m.organization.slug !== active.id) return m;
            const existing = m.organization.streamers || [];
            if (existing.some((s) => s.id === streamer.id || s.name === streamer.name)) return m;
            return {
              ...m,
              organization: {
                ...m.organization,
                streamers: [...existing, streamer],
              },
            };
          }),
        };
      });
    }
  }, []);

  const contextValue = useMemo(
    () => ({
      userInfo,
      isAuthLoading,
      login,
      logout,
      patchUserInfo,
      patchStreamer,
      patchOrg,
      removeStreamer,
      removeOrganization,
      addStreamer,
      refreshUserInfo,
      organizations,
      activeOrg,
      activeStreamer,
      isOrgMode,
      setOrgMode,
      setActiveOrgId,
      setActiveStreamerId,
      authFetch,
      isSelfHosted: selfHosted,
    }),
    [
      userInfo,
      isAuthLoading,
      login,
      logout,
      patchUserInfo,
      patchStreamer,
      patchOrg,
      removeStreamer,
      removeOrganization,
      addStreamer,
      refreshUserInfo,
      organizations,
      activeOrg,
      activeStreamer,
      isOrgMode,
      setOrgMode,
      setActiveOrgId,
      setActiveStreamerId,
      authFetch,
      selfHosted,
    ],
  );

  return <userContext.Provider value={contextValue}>{children}</userContext.Provider>;
};

export const useUserContext = () => {
  const context = useContext(userContext);
  if (!context) throw new Error("userContext must be used within Provider");
  return context;
};
