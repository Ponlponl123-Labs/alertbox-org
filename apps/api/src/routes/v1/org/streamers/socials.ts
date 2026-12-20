import Elysia, { t } from "elysia";
import { auth } from "@/core/auth";
import { redis } from "@/core/redis";
import { checkRateLimit } from "@/utils/security/rate-limit";
import { OrgPerm, StreamerPerm } from "@/consts/permission";
import { SocialOwnerType } from "@/consts/social";
import { authorizeStreamer, parseBigIntParam } from "@/core/org";
import { logOrgAudit } from "@/core/audit";
import {
  createSocialLink,
  deleteSocialLink,
  listSocialLinks,
  replaceSocialLinks,
  updateSocialLink,
} from "@/classes/social";
import { extractLegacySocialFields } from "@/utils/data/social";
import { streamerParamsSchema, standardErrors } from "./schemas";

const socialPlatformInputSchema = t.Union([
  t.Integer({ minimum: 0, maximum: 255, description: "Compact platform code (0=custom, 1=twitch, 2=youtube, ...)" }),
  t.String({ minLength: 1, maxLength: 32, description: "Platform name or alias (e.g. twitch, youtube, custom)" }),
]);

const socialLinkResponseSchema = t.Object({
  id: t.String(),
  platform: t.Number(),
  platformName: t.String(),
  label: t.Nullable(t.String()),
  value: t.String(),
  sortOrder: t.Number(),
  disabledAt: t.Optional(t.Nullable(t.String())),
});

const socialItemParamsSchema = t.Object({
  orgId: t.String({ description: "Organization numeric ID or slug" }),
  streamerId: t.String({ description: "Streamer channel numeric ID" }),
  socialId: t.String({ description: "Social link numeric ID" }),
});

async function invalidateStreamerSocialCaches(_orgId: bigint, streamerId: bigint) {
  const sid = String(streamerId);
  const socials = await listSocialLinks(SocialOwnerType.STREAMER, streamerId).catch(() => null);
  if (!socials) return;

  const patch = { ...extractLegacySocialFields(socials), socials };
  await Promise.all([
    redis.redis.setex(`streamer:${sid}:socials`, 3600, JSON.stringify(socials)).catch(() => {}),
    (async () => {
      const pubKey = `streamer:${sid}:public_details`;
      const cached = await redis.redis.get(pubKey).catch(() => null);
      if (!cached) return;
      try {
        await redis.redis.setex(pubKey, 3600, JSON.stringify({ ...JSON.parse(cached), ...patch }));
      } catch {
        await redis.redis.del(pubKey).catch(() => {});
      }
    })(),
    (async () => {
      const infoKey = `streamer:${sid}:info`;
      const cached = await redis.redis.get(infoKey).catch(() => null);
      if (!cached) return;
      try {
        await redis.redis.setex(infoKey, 3600, JSON.stringify({ ...JSON.parse(cached), ...patch }));
      } catch {
        await redis.redis.del(infoKey).catch(() => {});
      }
    })(),
  ]);
}

async function enforceSocialWriteRateLimit(userId: bigint | string, set: any): Promise<string | null> {
  const rl = await checkRateLimit(`socials:write:${String(userId)}`, 30, 60);
  if (!rl.allowed) {
    set.status = 429;
    set.headers["Retry-After"] = String(rl.retryAfterSec);
    return "Too many social link updates. Please slow down.";
  }
  return null;
}

export const endpoint = new Elysia()
  .use(auth)
  .get(
    "/:orgId/streamers/:streamerId/socials",
    async ({ getAuthenticatedUser, params, set }) => {
      const user = await getAuthenticatedUser();
      const authRes = await authorizeStreamer(
        params.orgId,
        params.streamerId,
        user.data.id,
        {
          requiredOrgPerm: OrgPerm.STREAMER_VIEW,
          requiredStreamerPerm: StreamerPerm.STREAMER_VIEW,
          actionDescription: "view streamer social links",
        },
        set,
      );
      if (typeof authRes === "string") return authRes;
      set.headers["Cache-Control"] = "no-store";
      const cacheKey = `streamer:${String(authRes.streamerId)}:socials`;
      if (redis.redis.status === "ready") {
        const cached = await redis.redis.get(cacheKey).catch(() => null);
        if (cached) {
          try {
            return JSON.parse(cached);
          } catch {
            void redis.redis.del(cacheKey).catch(() => {});
          }
        }
      }
      const links = await listSocialLinks(SocialOwnerType.STREAMER, authRes.streamerId, { includeDisabled: true });
      if (redis.redis.status === "ready") {
        void redis.redis.setex(cacheKey, 3600, JSON.stringify(links)).catch(() => {});
      }
      return links;
    },
    {
      params: streamerParamsSchema,
      detail: {
        tags: ["Streamers"],
        summary: "List streamer social links",
        description: "Returns all active and disabled social links for a streamer channel.",
      },
      response: {
        200: t.Array(socialLinkResponseSchema),
        ...standardErrors,
      },
    },
  )
  .post(
    "/:orgId/streamers/:streamerId/socials",
    async ({ getAuthenticatedUser, params, body, set }) => {
      const user = await getAuthenticatedUser();
      const authRes = await authorizeStreamer(
        params.orgId,
        params.streamerId,
        user.data.id,
        {
          requiredOrgPerm: OrgPerm.STREAMER_MANAGE,
          requiredStreamerPerm: StreamerPerm.STREAMER_MANAGE,
          actionDescription: "add streamer social link",
        },
        set,
      );
      if (typeof authRes === "string") return authRes;
      const rlErr = await enforceSocialWriteRateLimit(user.data.id, set);
      if (rlErr) return rlErr;
      const { orgId, streamerId } = authRes;

      const res = await createSocialLink(SocialOwnerType.STREAMER, streamerId, body);
      if (res.error || !res.data) {
        set.status = (res.status as any) || 400;
        return res.error || "Invalid social link";
      }

      await invalidateStreamerSocialCaches(orgId, streamerId);
      await logOrgAudit({
        orgId,
        userId: user.data.id,
        action: "STREAMER_UPDATED",
        targetType: "STREAMER",
        targetId: streamerId,
        payload: { socialAction: "CREATED", socialId: res.data.id, platform: res.data.platformName },
      });

      set.status = 201;
      return res.data;
    },
    {
      params: streamerParamsSchema,
      detail: {
        tags: ["Streamers"],
        summary: "Add streamer social link",
        description: "Adds a social link (supports multiple links per platform; custom links require strict https:// URLs).",
      },
      body: t.Object({
        platform: socialPlatformInputSchema,
        value: t.String({ minLength: 1, maxLength: 320, description: "Social username or https:// URL" }),
        label: t.Optional(t.Nullable(t.String({ maxLength: 64, description: "Optional display label" }))),
        sortOrder: t.Optional(t.Integer({ minimum: 0, maximum: 65535 })),
        disabled: t.Optional(t.Boolean()),
      }),
      response: {
        201: socialLinkResponseSchema,
        ...standardErrors,
      },
    },
  )
  .put(
    "/:orgId/streamers/:streamerId/socials",
    async ({ getAuthenticatedUser, params, body, set }) => {
      const user = await getAuthenticatedUser();
      const authRes = await authorizeStreamer(
        params.orgId,
        params.streamerId,
        user.data.id,
        {
          requiredOrgPerm: OrgPerm.STREAMER_MANAGE,
          requiredStreamerPerm: StreamerPerm.STREAMER_MANAGE,
          actionDescription: "replace streamer social links",
        },
        set,
      );
      if (typeof authRes === "string") return authRes;
      const rlErr = await enforceSocialWriteRateLimit(user.data.id, set);
      if (rlErr) return rlErr;
      const { orgId, streamerId } = authRes;

      const res = await replaceSocialLinks(SocialOwnerType.STREAMER, streamerId, body.socials);
      if (res.error || !res.data) {
        set.status = (res.status as any) || 400;
        return res.error || "Invalid social links";
      }

      await invalidateStreamerSocialCaches(orgId, streamerId);
      await logOrgAudit({
        orgId,
        userId: user.data.id,
        action: "STREAMER_UPDATED",
        targetType: "STREAMER",
        targetId: streamerId,
        payload: { socialAction: "REPLACED", count: res.data.length },
      });

      return res.data;
    },
    {
      params: streamerParamsSchema,
      detail: {
        tags: ["Streamers"],
        summary: "Replace streamer social links",
        description: "Atomically replaces all social links for a streamer channel.",
      },
      body: t.Object({
        socials: t.Array(
          t.Object({
            platform: socialPlatformInputSchema,
            value: t.String({ minLength: 1, maxLength: 320 }),
            label: t.Optional(t.Nullable(t.String({ maxLength: 64 }))),
            sortOrder: t.Optional(t.Integer({ minimum: 0, maximum: 65535 })),
            disabled: t.Optional(t.Boolean()),
          }),
          { maxItems: 12 },
        ),
      }),
      response: {
        200: t.Array(socialLinkResponseSchema),
        ...standardErrors,
      },
    },
  )
  .patch(
    "/:orgId/streamers/:streamerId/socials/:socialId",
    async ({ getAuthenticatedUser, params, body, set }) => {
      const user = await getAuthenticatedUser();
      const socialId = parseBigIntParam(params.socialId);
      if (!socialId) {
        set.status = "Bad Request";
        return "Invalid social link ID";
      }
      const authRes = await authorizeStreamer(
        params.orgId,
        params.streamerId,
        user.data.id,
        {
          requiredOrgPerm: OrgPerm.STREAMER_MANAGE,
          requiredStreamerPerm: StreamerPerm.STREAMER_MANAGE,
          actionDescription: "update streamer social link",
        },
        set,
      );
      if (typeof authRes === "string") return authRes;
      const rlErr = await enforceSocialWriteRateLimit(user.data.id, set);
      if (rlErr) return rlErr;
      const { orgId, streamerId } = authRes;

      const res = await updateSocialLink(SocialOwnerType.STREAMER, streamerId, socialId, body);
      if (res.error || !res.data) {
        set.status = (res.status as any) || 400;
        return res.error || "Failed to update social link";
      }

      await invalidateStreamerSocialCaches(orgId, streamerId);
      await logOrgAudit({
        orgId,
        userId: user.data.id,
        action: "STREAMER_UPDATED",
        targetType: "STREAMER",
        targetId: streamerId,
        payload: { socialAction: "UPDATED", socialId: res.data.id, platform: res.data.platformName },
      });

      return res.data;
    },
    {
      params: socialItemParamsSchema,
      detail: {
        tags: ["Streamers"],
        summary: "Update streamer social link",
        description: "Updates a social link's platform, value, label, sort order, or disabled state.",
      },
      body: t.Object({
        platform: t.Optional(socialPlatformInputSchema),
        value: t.Optional(t.String({ minLength: 1, maxLength: 320 })),
        label: t.Optional(t.Nullable(t.String({ maxLength: 64 }))),
        sortOrder: t.Optional(t.Integer({ minimum: 0, maximum: 65535 })),
        disabled: t.Optional(t.Boolean()),
      }),
      response: {
        200: socialLinkResponseSchema,
        ...standardErrors,
      },
    },
  )
  .delete(
    "/:orgId/streamers/:streamerId/socials/:socialId",
    async ({ getAuthenticatedUser, params, set }) => {
      const user = await getAuthenticatedUser();
      const socialId = parseBigIntParam(params.socialId);
      if (!socialId) {
        set.status = "Bad Request";
        return "Invalid social link ID";
      }
      const authRes = await authorizeStreamer(
        params.orgId,
        params.streamerId,
        user.data.id,
        {
          requiredOrgPerm: OrgPerm.STREAMER_MANAGE,
          requiredStreamerPerm: StreamerPerm.STREAMER_MANAGE,
          actionDescription: "delete streamer social link",
        },
        set,
      );
      if (typeof authRes === "string") return authRes;
      const rlErr = await enforceSocialWriteRateLimit(user.data.id, set);
      if (rlErr) return rlErr;
      const { orgId, streamerId } = authRes;

      const deleted = await deleteSocialLink(SocialOwnerType.STREAMER, streamerId, socialId);
      if (!deleted) {
        set.status = "Not Found";
        return "Social link not found";
      }

      await invalidateStreamerSocialCaches(orgId, streamerId);
      await logOrgAudit({
        orgId,
        userId: user.data.id,
        action: "STREAMER_UPDATED",
        targetType: "STREAMER",
        targetId: streamerId,
        payload: { socialAction: "DELETED", socialId: String(socialId) },
      });

      return "OK";
    },
    {
      params: socialItemParamsSchema,
      detail: {
        tags: ["Streamers"],
        summary: "Delete streamer social link",
        description: "Soft-deletes a social link from a streamer channel.",
      },
      response: {
        200: t.String(),
        ...standardErrors,
      },
    },
  );

export default endpoint;
