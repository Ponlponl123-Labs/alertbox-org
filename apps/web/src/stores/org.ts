"use client";

import { createStore } from "zustand";
import { Organization, Streamer, OrganizationMember } from "@/types/user.types";
import { setCookie, deleteCookie } from "cookies-next";

export type SwitchingTarget = {
  type: "org" | "streamer";
  label: string;
  fromPath: string;
  targetPath: string;
  hasCache?: boolean;
} | null;

export type OrgStoreState = {
  organizations: Organization[];
  activeOrgId: string | null;
  activeStreamerId: string | null;
  isOrgMode: boolean;
  switchingTo: SwitchingTarget;
  visitedPaths: Record<string, true>;
  settledCachedPath: string | null;
};

export type OrgStoreActions = {
  syncFromMemberships: (memberships?: OrganizationMember[]) => void;
  setActiveOrgId: (id: string) => void;
  setActiveStreamerId: (id: string | null) => void;
  setOrgMode: (enabled: boolean) => void;
  setSwitchingTo: (target: SwitchingTarget) => void;
  setSettledCachedPath: (path: string | null) => void;
  markVisitedPath: (path: string) => void;
  removeStreamer: (streamerId: string) => void;
  removeOrganization: (orgId: string) => void;
  addStreamer: (orgId: string, streamer: Streamer) => void;
  updateStreamer: (streamerId: string, partial: Partial<Streamer>) => void;
  updateOrganization: (orgId: string, partial: Partial<Organization>) => void;
};

export type OrgStore = OrgStoreState & OrgStoreActions;

const getCookieOptions = () => ({
  path: "/",
  sameSite: "lax" as const,
  secure:
    process.env.NODE_ENV === "production" ||
    (typeof window !== "undefined" && window.location.protocol === "https:"),
});

export const isInvalidOrgId = (id?: string | null): boolean =>
  !id || /^\d{4}-\d{2}-\d{2}/.test(id) || id.includes("GMT") || id === "undefined" || id === "null";

const getInitialOrgId = () => {
  if (typeof window === "undefined") return null;
  const stored = localStorage.getItem("ab_active_org_id");
  if (isInvalidOrgId(stored)) {
    localStorage.removeItem("ab_active_org_id");
    return null;
  }
  return stored;
};

export const orgStore = createStore<OrgStore>()((set, get) => ({
  organizations: [],
  activeOrgId: getInitialOrgId(),
  activeStreamerId: typeof window !== "undefined" ? localStorage.getItem("ab_active_streamer_id") : null,
  isOrgMode: typeof window !== "undefined" ? localStorage.getItem("ab_view_mode") === "org" : false,
  switchingTo: null,
  visitedPaths: {},
  settledCachedPath: null,

  syncFromMemberships: (memberships) => {
    const orgs: Organization[] = (memberships || [])
      .map((item: OrganizationMember | Record<string, unknown>) => {
        const m = item as Record<string, unknown>;
        const orgData = (m.organization || (m.slug ? m : null)) as Record<string, unknown> | null;
        if (!orgData) return null;
        const roleObj = m.role as unknown;
        const roleStr = typeof m.role === "string"
          ? m.role
          : roleObj && typeof roleObj === "object" && "name" in roleObj && typeof (roleObj as Record<string, unknown>).name === "string"
            ? ((roleObj as Record<string, unknown>).name as string)
            : "";
        const typeStr = typeof orgData?.type === "string" ? orgData.type : "COMMUNITY";
        const orgIdStr = String(orgData.id);
        const rawStreamers = Array.isArray(orgData.streamers) ? (orgData.streamers as Record<string, unknown>[]) : [];
        const normalizedStreamers = rawStreamers.map((s) => ({
          ...s,
          id: String(s.id),
          orgId: s.orgId !== undefined ? String(s.orgId) : orgIdStr,
        })) as unknown as Streamer[];
        return {
          ...orgData,
          id: orgIdStr,
          type: typeStr as Organization["type"],
          role: roleStr as Organization["role"],
          permissions: m.permissions as string | undefined,
          streamers: normalizedStreamers,
        } as Organization;
      })
      .filter((o): o is Organization => Boolean(o && !isInvalidOrgId(o.id)));

    const state = get();
    let nextOrgId = state.activeOrgId ? String(state.activeOrgId) : null;
    if ((isInvalidOrgId(nextOrgId) || !orgs.some((o) => String(o.id) === String(nextOrgId))) && orgs.length > 0) {
      nextOrgId = String(orgs[0].id);
    }

    const currentOrg = orgs.find((o) => String(o.id) === String(nextOrgId));
    const isOwnerOrAdmin = currentOrg?.role === "OWNER" || currentOrg?.role === "ADMIN";
    let nextStreamerId = state.activeStreamerId ? String(state.activeStreamerId) : null;
    let nextIsOrgMode = state.isOrgMode;

    if (isOwnerOrAdmin && (state.isOrgMode || !nextStreamerId)) {
      nextStreamerId = null;
      nextIsOrgMode = true;
    } else if (currentOrg?.streamers?.length) {
      if (!currentOrg.streamers.some((s) => String(s.id) === String(nextStreamerId))) {
        nextStreamerId = isOwnerOrAdmin ? null : String(currentOrg.streamers[0].id);
        if (isOwnerOrAdmin) nextIsOrgMode = true;
      }
    } else {
      nextStreamerId = null;
      if (isOwnerOrAdmin) nextIsOrgMode = true;
    }

    if (typeof window !== "undefined") {
      if (nextOrgId && !isInvalidOrgId(nextOrgId)) {
        localStorage.setItem("ab_active_org_id", nextOrgId);
        setCookie("ab_org_id", nextOrgId, getCookieOptions());
      }
      localStorage.setItem("ab_view_mode", nextIsOrgMode ? "org" : "streamer");
      if (nextStreamerId && !nextIsOrgMode) {
        localStorage.setItem("ab_active_streamer_id", nextStreamerId);
        setCookie("ab_streamer_id", nextStreamerId, getCookieOptions());
      } else {
        localStorage.removeItem("ab_active_streamer_id");
        deleteCookie("ab_streamer_id", getCookieOptions());
      }
    }

    set({
      organizations: orgs,
      activeOrgId: nextOrgId,
      activeStreamerId: nextStreamerId,
      isOrgMode: nextIsOrgMode,
    });
  },

  setActiveOrgId: (id: string) => {
    const cleanId = String(id);
    if (isInvalidOrgId(cleanId)) return;
    const orgs = get().organizations;
    const org = orgs.find((o) => String(o.id) === cleanId);
    const isOwnerOrAdmin = org?.role === "OWNER" || org?.role === "ADMIN";
    const shouldBeOrgMode = isOwnerOrAdmin || get().isOrgMode;
    const nextStreamerId = shouldBeOrgMode ? null : (org?.streamers?.[0]?.id ? String(org.streamers[0].id) : null);

    if (typeof window !== "undefined") {
      localStorage.setItem("ab_active_org_id", cleanId);
      setCookie("ab_org_id", cleanId, getCookieOptions());
      localStorage.setItem("ab_view_mode", shouldBeOrgMode ? "org" : "streamer");
      if (nextStreamerId && !shouldBeOrgMode) {
        localStorage.setItem("ab_active_streamer_id", nextStreamerId);
        setCookie("ab_streamer_id", nextStreamerId, getCookieOptions());
      } else {
        localStorage.removeItem("ab_active_streamer_id");
        deleteCookie("ab_streamer_id", getCookieOptions());
      }
    }

    set({
      activeOrgId: cleanId,
      activeStreamerId: nextStreamerId,
      isOrgMode: shouldBeOrgMode,
    });
  },

  setActiveStreamerId: (id: string | null) => {
    if (!id || id === "org") {
      if (typeof window !== "undefined") {
        localStorage.setItem("ab_view_mode", "org");
        localStorage.removeItem("ab_active_streamer_id");
        deleteCookie("ab_streamer_id", getCookieOptions());
      }
      set({ isOrgMode: true, activeStreamerId: null });
    } else {
      const cleanId = String(id);
      if (typeof window !== "undefined") {
        localStorage.setItem("ab_view_mode", "streamer");
        localStorage.setItem("ab_active_streamer_id", cleanId);
        setCookie("ab_streamer_id", cleanId, getCookieOptions());
      }
      set({ isOrgMode: false, activeStreamerId: cleanId });
    }
  },

  setOrgMode: (enabled: boolean) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("ab_view_mode", enabled ? "org" : "streamer");
      if (enabled) {
        deleteCookie("ab_streamer_id", getCookieOptions());
      }
    }
    set({ isOrgMode: enabled });
  },

  setSwitchingTo: (target: SwitchingTarget) => {
    set({ switchingTo: target, ...(target ? { settledCachedPath: null } : {}) });
  },

  setSettledCachedPath: (path: string | null) => {
    set({ settledCachedPath: path });
  },

  markVisitedPath: (path: string) => {
    if (!path || get().visitedPaths[path]) return;
    set((state) => ({ visitedPaths: { ...state.visitedPaths, [path]: true } }));
  },

  removeStreamer: (streamerId: string) => {
    const state = get();
    const updatedOrgs = state.organizations.map((org) => ({
      ...org,
      streamers: org.streamers.filter((s) => s.id !== streamerId && s.name !== streamerId),
    }));

    let nextStreamerId = state.activeStreamerId;
    let nextIsOrgMode = state.isOrgMode;

    const currentOrg = updatedOrgs.find((o) => o.id === state.activeOrgId) || updatedOrgs[0] || null;
    const isOwnerOrAdmin = currentOrg?.role === "OWNER" || currentOrg?.role === "ADMIN";

    if (state.activeStreamerId === streamerId || (state.activeStreamerId && !currentOrg?.streamers.some((s) => s.id === state.activeStreamerId))) {
      if (isOwnerOrAdmin || !currentOrg?.streamers.length) {
        nextStreamerId = null;
        nextIsOrgMode = true;
        if (typeof window !== "undefined") {
          localStorage.setItem("ab_view_mode", "org");
          localStorage.removeItem("ab_active_streamer_id");
          deleteCookie("ab_streamer_id", getCookieOptions());
        }
      } else {
        nextStreamerId = currentOrg.streamers[0]?.id || null;
        nextIsOrgMode = false;
        if (typeof window !== "undefined") {
          if (nextStreamerId) {
            localStorage.setItem("ab_view_mode", "streamer");
            localStorage.setItem("ab_active_streamer_id", nextStreamerId);
            setCookie("ab_streamer_id", nextStreamerId, getCookieOptions());
          } else {
            localStorage.setItem("ab_view_mode", "org");
            localStorage.removeItem("ab_active_streamer_id");
            deleteCookie("ab_streamer_id", getCookieOptions());
          }
        }
      }
    }

    set({
      organizations: updatedOrgs,
      activeStreamerId: nextStreamerId,
      isOrgMode: nextIsOrgMode,
    });
  },

  removeOrganization: (orgId: string) => {
    const state = get();
    const updatedOrgs = state.organizations.filter(
      (o) => o.id !== orgId && o.slug !== orgId,
    );

    let nextOrgId = state.activeOrgId;
    let nextStreamerId = state.activeStreamerId;
    let nextIsOrgMode = state.isOrgMode;

    if (state.activeOrgId === orgId || !updatedOrgs.some((o) => o.id === state.activeOrgId)) {
      const nextOrg = updatedOrgs[0] || null;
      if (nextOrg) {
        nextOrgId = nextOrg.id;
        const isOwnerOrAdmin = nextOrg.role === "OWNER" || nextOrg.role === "ADMIN";
        if (isOwnerOrAdmin) {
          nextStreamerId = null;
          nextIsOrgMode = true;
        } else {
          nextStreamerId = nextOrg.streamers?.[0]?.id || null;
          nextIsOrgMode = !nextStreamerId;
        }

        if (typeof window !== "undefined") {
          localStorage.setItem("ab_active_org_id", nextOrg.id);
          setCookie("ab_org_id", nextOrg.id, getCookieOptions());
          if (nextStreamerId) {
            localStorage.setItem("ab_view_mode", "streamer");
            localStorage.setItem("ab_active_streamer_id", nextStreamerId);
            setCookie("ab_streamer_id", nextStreamerId, getCookieOptions());
          } else {
            localStorage.setItem("ab_view_mode", "org");
            localStorage.removeItem("ab_active_streamer_id");
            deleteCookie("ab_streamer_id", getCookieOptions());
          }
        }
      } else {
        nextOrgId = null;
        nextStreamerId = null;
        nextIsOrgMode = false;
        if (typeof window !== "undefined") {
          localStorage.removeItem("ab_active_org_id");
          localStorage.removeItem("ab_active_streamer_id");
          localStorage.removeItem("ab_view_mode");
          deleteCookie("ab_org_id", getCookieOptions());
          deleteCookie("ab_streamer_id", getCookieOptions());
        }
      }
    }

    set({
      organizations: updatedOrgs,
      activeOrgId: nextOrgId,
      activeStreamerId: nextStreamerId,
      isOrgMode: nextIsOrgMode,
    });
  },

  addStreamer: (orgId: string, streamer: Streamer) => {
    set((state) => ({
      organizations: state.organizations.map((org) => {
        if (org.id !== orgId && org.slug !== orgId) return org;
        if (org.streamers.some((s) => s.id === streamer.id || s.name === streamer.name)) return org;
        return { ...org, streamers: [...org.streamers, streamer] };
      }),
    }));
  },

  updateStreamer: (streamerId: string, partial: Partial<Streamer>) => {
    set((state) => ({
      organizations: state.organizations.map((org) => ({
        ...org,
        streamers: org.streamers.map((s) => (s.id === streamerId ? { ...s, ...partial } : s)),
      })),
    }));
  },

  updateOrganization: (orgId: string, partial: Partial<Organization>) => {
    set((state) => ({
      organizations: state.organizations.map((org) =>
        org.id === orgId || org.slug === orgId ? { ...org, ...partial } : org,
      ),
    }));
  },
}));

export const selectActiveOrg = (state: OrgStore): Organization | null => {
  if (!state.organizations.length) return null;
  return state.organizations.find((o) => String(o.id) === String(state.activeOrgId)) || state.organizations[0] || null;
};

export const selectActiveStreamer = (state: OrgStore): Streamer | null => {
  const activeOrg = selectActiveOrg(state);
  if (!activeOrg?.streamers?.length) return null;
  const isOwnerOrAdmin = activeOrg.role === "OWNER" || activeOrg.role === "ADMIN";
  if (isOwnerOrAdmin && (state.isOrgMode || !state.activeStreamerId)) return null;
  return activeOrg.streamers.find((s) => String(s.id) === String(state.activeStreamerId)) || (isOwnerOrAdmin ? null : activeOrg.streamers[0]) || null;
};
