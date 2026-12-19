import { db } from "@/db";
import { sql } from "kysely";
import { redis } from "@/core/redis";
import { basicUserSelect, pureUserSelect } from "@/consts/session";
import { day } from "@/consts/time";
import {
  FullUserData,
  MeOptions,
  PureUser,
  SelectedUserData,
  SessionMetadata,
  UserMembership,
  UserSelect,
} from "@/types/me.types";
import { createSession, destroySession, hashSessionToken, toSessionCacheKey, trackSessionUsage } from "./session";
import { createAccount, isExist, deleteAccount, ensureUserWidgets } from "./account";
import { getCachedUser, setCachedUser, filterUserSelection } from "./cache";
import { listUserDevices, destroyUserDevice } from "./device";
import { supported_providers } from "@/consts/providers";
import { hasPermission, parseStreamerPermissions } from "@/utils/security/rbac";
import { OrgPerm, StreamerPerm } from "@/consts/permission";
import { verifyTokenAndRevocation, revokeUserCredentials } from "@/utils/security/token-auth";
import { SocialOwnerType } from "@/consts/social";
import { extractLegacySocialFields, serializeSocialLink } from "@/utils/data/social";
import { nanoid } from "nanoid";

export type AuthenticatedMe<S extends UserSelect = typeof basicUserSelect> =
  Me<SelectedUserData<S>> & { data: SelectedUserData<S> };

export class Me<T extends Pick<FullUserData, "id"> = SelectedUserData<typeof basicUserSelect>> {
  public data: T | null = null;
  private options: MeOptions;
  private currentSession: string | null = null;
  private isEncryptedToken = false;
  private lastSelect: UserSelect = basicUserSelect;

  constructor(options: MeOptions = { cache: true }) {
    this.options = options;
  }

  private async fetchUserMemberships(userId: bigint): Promise<UserMembership[]> {
    const rawMembers = await db
      .selectFrom("OrganizationMember")
      .innerJoin("Organization", "Organization.id", "OrganizationMember.orgId")
      .where("OrganizationMember.userId", "=", Number(userId))
      .where("OrganizationMember.isDeleted", "is", null)
      .where("Organization.deletedAt", "is", null)
      .select([
        "OrganizationMember.id as memberId",
        "OrganizationMember.orgId as memberOrgId",
        "OrganizationMember.userId",
        "OrganizationMember.role",
        "OrganizationMember.permissions",
        "OrganizationMember.createdAt as memberCreatedAt",
        "Organization.id as orgId",
        "Organization.type as orgType",
        "Organization.name as orgName",
        "Organization.slug as orgSlug",
        "Organization.avatar as orgAvatar",
        "Organization.banner as orgBanner",
        "Organization.ownerId as orgOwnerId",
        "Organization.memberCount as orgMemberCount",
        "Organization.createdAt as orgCreatedAt",
      ])
      .orderBy("OrganizationMember.createdAt", "asc")
      .execute();

    if (rawMembers.length === 0) return [];

    const orgIds = Array.from(new Set(rawMembers.map((m) => m.orgId)));

    const streamers = await db
      .selectFrom("Streamer")
      .where("orgId", "in", orgIds)
      .where("deletedAt", "is", null)
      .selectAll()
      .orderBy("createdAt", "asc")
      .execute();

    const streamerIds = streamers.map((s) => s.id);

    const [widgets, integrations, socialRows] = streamerIds.length > 0
      ? await Promise.all([
          db
            .selectFrom("Widget")
            .where("streamerId", "in", streamerIds)
            .where("deletedAt", "is", null)
            .select([
              "id",
              "streamerId",
              "type",
              "token",
              "createdAt",
              "updatedAt",
            ])
            .execute(),
          db
            .selectFrom("Integration")
            .where("streamerId", "in", streamerIds)
            .where("deletedAt", "is", null)
            .select([
              "id",
              "orgId",
              "streamerId",
              "type",
              "secret",
              "username",
              "disabledAt",
            ])
            .execute(),
          db
            .selectFrom("SocialLink")
            .where("ownerType", "=", SocialOwnerType.STREAMER)
            .where("ownerId", "in", streamerIds)
            .where("deletedAt", "is", null)
            .select(["id", "ownerId", "platform", "label", "value", "sortOrder", "disabledAt"])
            .orderBy("sortOrder", "asc")
            .orderBy("id", "asc")
            .execute(),
        ])
      : [[], [], []];

    const socialMap = new Map<string, ReturnType<typeof serializeSocialLink>[]>();
    for (const row of socialRows) {
      const key = String(row.ownerId);
      const list = socialMap.get(key) || [];
      list.push(serializeSocialLink(row, true));
      socialMap.set(key, list);
    }

    const widgetMap = new Map<string, any[]>();
    for (const w of widgets) {
      const key = String(w.streamerId);
      const list = widgetMap.get(key) || [];
      list.push({
        ...w,
        id: String(w.id),
        streamerId: key,
      });
      widgetMap.set(key, list);
    }

    const integrationMap = new Map<string, any[]>();
    for (const i of integrations) {
      const key = String(i.streamerId);
      const list = integrationMap.get(key) || [];
      list.push(i);
      integrationMap.set(key, list);
    }

    const streamerOrgMap = new Map<string, any[]>();
    for (const s of streamers) {
      const key = String(s.orgId);
      const sid = String(s.id);
      const streamerSocials = socialMap.get(sid) || [];
      const list = streamerOrgMap.get(key) || [];
      list.push({
        ...s,
        ...extractLegacySocialFields(streamerSocials),
        socials: streamerSocials,
        widgets: widgetMap.get(sid) || [],
        integration: integrationMap.get(sid) || null,
      });
      streamerOrgMap.set(key, list);
    }

    const rawMemberships = rawMembers.map((m) => ({
      id: String(m.memberId),
      orgId: String(m.orgId),
      userId: String(m.userId),
      role: m.role,
      permissions: m.permissions,
      createdAt: m.memberCreatedAt,
      organization: {
        id: String(m.orgId),
        type: m.orgType,
        name: m.orgName,
        slug: m.orgSlug,
        avatar: m.orgAvatar,
        banner: m.orgBanner,
        ownerId: String(m.orgOwnerId),
        memberCount: Number(m.orgMemberCount ?? 0),
        createdAt: m.orgCreatedAt,
        streamers: streamerOrgMap.get(String(m.orgId)) || [],
      },
    }));

    const memberAssignmentKeys = rawMemberships.map((m) => `org:${String(m.orgId)}:member:${String(m.id)}:streamers`);
    const cachedMemberAssignments = memberAssignmentKeys.length > 0 ? await redis.redis.mget(memberAssignmentKeys) : [];

    const memberships = rawMemberships.map((m, idx) => {
      const isOwnerOrAdmin = m.role === "OWNER" || m.role === "ADMIN";
      let permBig = 0n;
      try {
        permBig = typeof m.permissions === "bigint" ? m.permissions : BigInt(m.permissions ?? 0);
      } catch {
        permBig = 0n;
      }
      const hasOrgViewStreamers = isOwnerOrAdmin || hasPermission(permBig, OrgPerm.STREAMER_VIEW);
      const hasOrgEditProfile = isOwnerOrAdmin || hasPermission(permBig, OrgPerm.STREAMER_MANAGE);
      const hasOrgViewTransactions = isOwnerOrAdmin || hasPermission(permBig, OrgPerm.TRANSACTION_VIEW);
      const hasOrgViewAnalytics = isOwnerOrAdmin || hasPermission(permBig, OrgPerm.ANALYTICS_VIEW);
      const hasOrgManageWidgets =
        isOwnerOrAdmin ||
        hasPermission(permBig, OrgPerm.WIDGET_MANAGE) ||
        hasPermission(permBig, OrgPerm.WIDGET_VIEW);
      const hasOrgManageIntegrations =
        isOwnerOrAdmin ||
        hasPermission(permBig, OrgPerm.INTEGRATION_MANAGE) ||
        hasPermission(permBig, OrgPerm.INTEGRATION_VIEW);

      let assignmentsMap = new Map<string, number>();
      let assignedStreamerIds: string[] = [];
      if (!isOwnerOrAdmin && cachedMemberAssignments[idx]) {
        try {
          const parsed = JSON.parse(cachedMemberAssignments[idx]!);
          for (const a of parsed) {
            assignmentsMap.set(String(a.streamerId), parseStreamerPermissions(a.permissions));
          }
          assignedStreamerIds = parsed.map((a: any) => String(a.streamerId));
        } catch {}
      }

      const allOrgStreamers = (m.organization?.streamers || []).map((s: any) => {
        const { integration, ...streamerRest } = s as any;
        const sId = String(s.id);
        const assignedBits = assignmentsMap.get(sId) || 0;

        let perms = 0;
        if (isOwnerOrAdmin) {
          perms = StreamerPerm.ALL;
        } else {
          perms = assignedBits;
          if (hasOrgViewStreamers) perms |= StreamerPerm.STREAMER_VIEW;
          if (hasOrgEditProfile) perms |= StreamerPerm.STREAMER_MANAGE;
          if (hasOrgViewTransactions) perms |= StreamerPerm.STREAMER_TRANSACTION_VIEW;
          if (hasOrgViewAnalytics) perms |= StreamerPerm.STREAMER_ANALYTICS_VIEW;
          if (hasOrgManageWidgets) perms |= StreamerPerm.STREAMER_WIDGET_MANAGE;
          if (hasOrgManageIntegrations) perms |= StreamerPerm.STREAMER_INTEGRATION_MANAGE;
        }

        const intList = integrationMap.get(sId) || [];
        const byType = new Map(intList.map((i: any) => [i.type, i]));
        const stripe = byType.get("STRIPE");
        const bmac = byType.get("BUYMEACOFFEE");
        const kofi = byType.get("KOFI");
        const xendit = byType.get("XENDIT");
        const ffp = byType.get("FEELFREEPAY");
        const streamlabs = byType.get("STREAMLABS");

        const canViewWidgetToken =
          isOwnerOrAdmin ||
          hasOrgManageWidgets ||
          (perms & StreamerPerm.STREAMER_WIDGET_MANAGE) !== 0;

        return {
          ...streamerRest,
          id: sId,
          orgId: String(streamerRest.orgId ?? m.orgId),
          widgets: canViewWidgetToken
            ? (streamerRest.widgets || [])
            : (streamerRest.widgets || []).map((w: any) => ({ ...w, token: "" })),
          permissions: perms,
          isAssigned: isOwnerOrAdmin || assignmentsMap.has(sId),
          integration: intList.length > 0
            ? {
                id: String(intList[0].id),
                orgId: String(intList[0].orgId),
                streamerId: sId,
                stripe: Boolean(stripe?.secret && !stripe?.disabledAt),
                bmac: Boolean(bmac?.secret && !bmac?.disabledAt),
                kofi: Boolean(kofi?.secret && !kofi?.disabledAt),
                xendit: Boolean(xendit?.secret && !xendit?.disabledAt),
                ffp: Boolean(ffp?.secret && !ffp?.disabledAt),
                streamlabs: Boolean(streamlabs?.secret && !streamlabs?.disabledAt),
                kofiUsername: kofi?.username ?? null,
                bmacUsername: bmac?.username ?? null,
              }
            : null,
        };
      });

      const visibleStreamers = hasOrgViewStreamers
        ? allOrgStreamers
        : allOrgStreamers.filter((s: any) => assignedStreamerIds.includes(String(s.id)));

      return {
        ...m,
        organization: m.organization
          ? {
              ...m.organization,
              streamers: visibleStreamers,
            }
          : m.organization,
      };
    });

    if (this.options.cache && memberships.length > 0) {
      const userKey = String(userId);
      const pipeline = redis.redis.pipeline();

      for (const m of memberships) {
        pipeline.hset(
          `user:${userKey}:orgs`,
          String(m.orgId),
          `${m.role}:${m.permissions.toString()}`,
        );

        const org = m.organization;
        if (org) {
          const orgInfo = {
            id: String(org.id),
            name: org.name,
            slug: org.slug,
            avatar: org.avatar,
            banner: org.banner,
            ownerId: String(org.ownerId),
            createdAt: org.createdAt,
          };
          pipeline.setex(`org:${String(org.id)}:info`, day, JSON.stringify(orgInfo));

          if (org.streamers && org.streamers.length > 0) {
            const streamerList = org.streamers.map((s: any) => ({
              id: String(s.id),
              name: s.name,
              displayName: s.displayName,
              avatar: s.avatar,
              uri: s.uri,
              uriCooldownEnd: s.uriCooldownEnd,
              publishedAt: s.publishedAt,
              widgets: (s.widgets || []).map((w: any) => ({
                ...w,
                id: String(w.id),
              })),
              integration: s.integration,
              createdAt: s.createdAt,
            }));
            if (streamerList.length > 0) {
              const map: Record<string, string> = {};
              for (const s of streamerList) {
                map[s.id] = JSON.stringify(s);
              }
              pipeline.hset(`org:${String(org.id)}:streamers`, map);
              pipeline.expire(`org:${String(org.id)}:streamers`, 3600);
            }
          }
        }
      }

      pipeline.expire(`user:${userKey}:orgs`, day);
      void pipeline.exec().catch(() => {});
    }

    return memberships;
  }

  /**
   * Authenticate and load user data using a session token.
   */
  public async use<const S extends UserSelect = typeof basicUserSelect>(
    session: string,
    ip: string,
    select: S = basicUserSelect as S,
  ): Promise<AuthenticatedMe<S> | false | null> {
    this.currentSession = session;
    this.isEncryptedToken = false;
    this.lastSelect = select;

    const tokenAuth = await verifyTokenAndRevocation(session, ip);
    if (tokenAuth) {
      this.isEncryptedToken = true;
      return this.load(tokenAuth.userId, select);
    }

    const strictIp = process.env.STRICT_SESSION_IP !== "false";
    const isLoopback = (addr: string) =>
      addr === "127.0.0.1" ||
      addr === "::1" ||
      addr === "::ffff:127.0.0.1" ||
      addr === "localhost";

    const sessionHash = hashSessionToken(session);
    const sessCacheKey = `sess:${sessionHash}`;
    if (this.options.cache && redis.redis.status === "ready") {
      try {
        const cachedRaw = await redis.redis.get(sessCacheKey);
        if (cachedRaw) {
          const cachedSess = JSON.parse(cachedRaw) as {
            sessionId: string;
            userId: string;
            ipAddress: string;
            expiresAt: number;
          };
          if (cachedSess.expiresAt > Date.now()) {
            const isIpMatch =
              cachedSess.ipAddress === ip ||
              (isLoopback(cachedSess.ipAddress) && isLoopback(ip));
            if (strictIp && !isIpMatch) {
              void destroySession(session);
              return false;
            }
            void trackSessionUsage(cachedSess.userId, cachedSess.sessionId, ip);
            return this.load(cachedSess.userId, select);
          }
          await redis.redis.del(sessCacheKey).catch(() => {});
        }
      } catch {}
    }

    const session_info = await db
      .selectFrom("Session")
      .innerJoin("User", "User.id", "Session.userId")
      .where("Session.token", "=", sessionHash)
      .where("User.disabledAt", "is", null)
      .where("User.deletedAt", "is", null)
      .select([
        "Session.id as sessionId",
        "Session.userId",
        "Session.ipAddress",
        "Session.disabledAt",
        "Session.expiresAt",
        "User.id as validUserId",
        sql<number>`Session.expiresAt <= NOW()`.as("isExpired"),
      ])
      .executeTakeFirst();

    if (
      !session_info ||
      session_info.disabledAt ||
      Boolean(session_info.isExpired) ||
      !session_info.validUserId
    ) {
      if (session_info) void destroySession(session);
      return false;
    }

    const isIpMatch =
      session_info.ipAddress === ip ||
      (isLoopback(session_info.ipAddress) && isLoopback(ip));

    if (strictIp && !isIpMatch) {
      void destroySession(session);
      return false;
    }

    // Track session usage in background
    void trackSessionUsage(session_info.userId, session_info.sessionId, ip);

    if (this.options.cache && redis.redis.status === "ready") {
      const expMs = new Date(session_info.expiresAt).getTime();
      const ttlSec = Math.min(300, Math.max(1, Math.floor((expMs - Date.now()) / 1000)));
      redis.redis
        .setex(
          sessCacheKey,
          ttlSec,
          JSON.stringify({
            sessionId: String(session_info.sessionId),
            userId: String(session_info.userId),
            ipAddress: session_info.ipAddress,
            expiresAt: expMs,
          }),
        )
        .catch(() => {});
    }

    return this.load(session_info.userId, select);
  }

  /**
   * Load user data by UID.
   */
  public async load<const S extends UserSelect = typeof basicUserSelect>(
    uid: string | bigint | number,
    select: S = basicUserSelect as S,
  ): Promise<AuthenticatedMe<S> | false | null> {
    this.lastSelect = select;

    let bigUid: bigint;
    try {
      bigUid = BigInt(uid);
    } catch {
      return null;
    }

    const needsMemberships = Boolean(select && "memberships" in select && select.memberships);

    let pureUser: PureUser | null = null;
    if (this.options.cache) {
      const cached = await getCachedUser(bigUid);
      if (cached === "deleted") return false;
      if (cached?.disabledAt) return false;
      pureUser = cached;
    }

    if (!pureUser || pureUser.id == null) {
      const fetched = await db
        .selectFrom("User")
        .where("id", "=", Number(bigUid))
        .select([
          "id",
          "type",
          "email",
          "name",
          "displayName",
          "avatar",
          "createWith",
          "createdAt",
          "violationLevel",
          "disabledAt",
          "deletedAt",
        ])
        .executeTakeFirst();

      if (!fetched) return null;

      if (fetched.deletedAt) {
        await redis.redis.setex("user:" + uid + ":info", day, "deleted");
        return false;
      }

      if (fetched.disabledAt) {
        await redis.redis.del("user:" + uid + ":info").catch(() => {});
        return false;
      }

      pureUser = await setCachedUser(bigUid, fetched);
    }

    if (!needsMemberships) {
      const filtered = filterUserSelection(pureUser, select);
      this.data = filtered as unknown as T;
      return this as unknown as AuthenticatedMe<S>;
    }

    const memberships = await this.fetchUserMemberships(bigUid);
    const filtered = filterUserSelection({ ...pureUser, memberships }, select);
    this.data = filtered as unknown as T;
    return this as unknown as AuthenticatedMe<S>;
  }

  public async create<const S extends UserSelect = typeof basicUserSelect>(
    data: { name: string; displayName?: string; email: string; createWith: string },
    select: S = basicUserSelect as S,
  ): Promise<AuthenticatedMe<S> | false | null> {
    this.lastSelect = select;
    const user = await createAccount(data);
    if (!user) return false;

    const cachedUser = await setCachedUser(user.id, user);

    if (select && "memberships" in select && select.memberships) {
      return this.load(user.id, select);
    }

    const filtered = filterUserSelection(cachedUser, select);
    this.data = filtered as unknown as T;
    return this as unknown as AuthenticatedMe<S>;
  }

  /**
   * Session management namespace.
   */
  public get session() {
    return {
      create: async (metadata: SessionMetadata) => {
        if (!this.data) {
          throw new Error(
            "User data not loaded. Use .use(), .load(), or .create() first.",
          );
        }
        return createSession(BigInt(this.data.id), metadata);
      },
      destroy: async () => {
        if (!this.currentSession) return false;
        if (this.isEncryptedToken && this.data) {
          await revokeUserCredentials(this.data.id);
          return true;
        }
        return destroySession(this.currentSession);
      },
    };
  }

  /**
   * Active devices management namespace.
   */
  public get devices() {
    return {
      list: async () => {
        if (!this.data) {
          throw new Error(
            "User data not loaded. Use .use(), .load(), or .create() first.",
          );
        }
        if (!this.currentSession) {
          throw new Error(
            "Current session token unknown. Use .use() to authenticate.",
          );
        }
        return listUserDevices(BigInt(this.data.id), this.currentSession);
      },
      destroy: async (deviceId: string) => {
        if (!this.data) {
          throw new Error(
            "User data not loaded. Use .use(), .load(), or .create() first.",
          );
        }
        return destroyUserDevice(BigInt(this.data.id), deviceId);
      },
    };
  }

  public async delete() {
    if (!this.data) {
      throw new Error("User data not loaded. Load full data first.");
    }
    const email = (this.data as Partial<PureUser>).email;
    if (!email) {
      throw new Error("User email not loaded. Load full data first.");
    }
    const result = await deleteAccount(BigInt(this.data.id), email);

    if (result) {
      await Promise.all(
        supported_providers.map((provider) =>
          redis.redis.del(`user:${this.data!.id}:connections:${provider}`),
        ),
      );
    }

    return result;
  }

  /**
   * Invalidate all sessions by changing the user secret.
   */
  public async invalidateAllSessions() {
    if (!this.data) {
      throw new Error("User data not loaded.");
    }
    const userId = Number(this.data.id);
    const newSecret = `${nanoid(32)}.${Date.now()}.${nanoid(32)}`;
    const activeSessions = await db
      .selectFrom("Session")
      .select("token")
      .where("userId", "=", userId)
      .where("disabledAt", "is", null)
      .execute();

    await db.transaction().execute(async (trx) => {
      await trx
        .updateTable("User")
        .set({ secret: newSecret })
        .where("id", "=", userId)
        .execute();

      await trx
        .updateTable("Session")
        .set({ disabledAt: new Date() })
        .where("userId", "=", userId)
        .where("disabledAt", "is", null)
        .execute();
    });

    const sessionKeys = activeSessions.map((s) => toSessionCacheKey(s.token));
    await Promise.all([
      ...(sessionKeys.length > 0 ? [redis.redis.del(...sessionKeys).catch(() => {})] : []),
      revokeUserCredentials(String(userId)),
    ]);
    return true;
  }

  /**
   * Return the pure authenticated user data.
   */
  public toJSON() {
    return this.data;
  }

  /**
   * Check if a user exists by email.
   */
  public static async isExist(email: string) {
    return isExist(email);
  }

  /**
   * Standalone static methods for session management.
   */
  public static async createSession(uid: string, metadata: SessionMetadata) {
    return createSession(uid, metadata);
  }

  public static async destroySession(token: string) {
    return destroySession(token);
  }
}
