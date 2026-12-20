import Elysia, { t } from "elysia";
import { auth } from "@/core/auth";
import { db } from "@/db";
import { redis } from "@/core/redis";
import { OrgPerm, StreamerPerm } from "@/consts/permission";
import { hexColorToNumber } from "@/utils/data/color";
import { isValidUri } from "@/utils/data/regex";
import { registerURI } from "@/classes/streamer";
import { authorizeStreamer } from "@/core/org";
import { Moderation } from "@/classes/moderation";
import { processAvatar, processBackdrop, processBanner } from "@/utils/data/image";
import { saveProfileImage, deleteProfileImage } from "@/utils/infra/storage";
import { nanoid } from "nanoid";
import { inflateSync } from "node:zlib";
import { logOrgAudit } from "@/core/audit";
import { updateStreamerCache } from "@/utils/infra/cache-sync";
import { ChannelNameRegistry } from "@/classes/streamer/channel-name";
import {
  streamerParamsSchema,
  streamerUpdateResponseSchema,
  okResponseSchema,
  standardErrors,
} from "./schemas";

export const endpoint = new Elysia()
  .use(auth)
  .patch(
    "/:orgId/streamers/:streamerId",
    async ({ getAuthenticatedUser, params, body, set }) => {
      const user = await getAuthenticatedUser();
      const authRes = await authorizeStreamer(
        params.orgId,
        params.streamerId,
        user.data.id,
        {
          requiredOrgPerm: OrgPerm.STREAMER_MANAGE,
          requiredStreamerPerm: StreamerPerm.STREAMER_MANAGE,
          actionDescription: "edit streamer channel",
        },
        set,
      );
      if (typeof authRes === "string") return set.status === "Bad Request" ? "Invalid organization or streamer ID" : authRes;
      const { orgId, streamerId } = authRes;

      const streamer = await db
        .selectFrom("Streamer")
        .selectAll()
        .where("id", "=", Number(streamerId))
        .where("orgId", "=", Number(orgId))
        .where("deletedAt", "is", null)
        .executeTakeFirst();

      if (!streamer) {
        set.status = "Not Found";
        return "Streamer channel not found";
      }

      const data: any = {};
      const newName = body.name?.trim().toLowerCase();
      const newDisplayName = body.displayName?.trim();
      if (newName) {
        if (!/^[a-z0-9_-]+$/.test(newName)) {
          set.status = "Bad Request";
          return "Channel name can only contain lowercase alphanumeric characters, hyphens, and underscores";
        }
        if (newName !== streamer.name) {
          const availability = await ChannelNameRegistry.checkAvailability(newName);

          if (availability.status === "invalid") {
            set.status = "Bad Request";
            return "Channel name can only contain lowercase alphanumeric characters, hyphens, and underscores";
          }
          if (availability.status === "reserved") {
            set.status = "Forbidden";
            return "Channel name is reserved";
          }
          if (availability.status === "taken") {
            set.status = "Conflict";
            return "Channel name already taken";
          }
          await ChannelNameRegistry.invalidate(streamer.name);
          await ChannelNameRegistry.claim(newName, streamerId);
        }
        data.name = newName.slice(0, 64);
      }
      if (newDisplayName) data.displayName = newDisplayName.slice(0, 64);
      if (body.bio !== undefined) data.bio = body.bio ? body.bio.trim().slice(0, 1000) : null;

      if (body.avatar) {
        if (typeof (body.avatar as any).arrayBuffer === "function") {
          const buf = Buffer.from(await (body.avatar as any).arrayBuffer());
          const check = await Moderation.moderateImage(buf);
          if (check.flagged) {
            set.status = "Unavailable For Legal Reasons";
            return "Avatar contains inappropriate or NSFW content";
          }
          try {
            const processed = await processAvatar(buf);
            const { url } = await saveProfileImage(String(streamerId), "avatar", nanoid(), processed.buffer);
            if (streamer.avatar) {
              await deleteProfileImage(streamer.avatar, String(streamerId)).catch(() => {});
            }
            data.avatar = url;
          } catch (err) {
            console.error("[org/streamers/update] avatar upload failed:", err);
            set.status = 500;
            return "Failed to process or store avatar image";
          }
        }
      } else if (body.avatar === null) {
        if (streamer.avatar) {
          await deleteProfileImage(streamer.avatar, String(streamerId)).catch(() => {});
        }
        data.avatar = null;
      }

      if (body.banner) {
        if (typeof (body.banner as any).arrayBuffer === "function") {
          const buf = Buffer.from(await (body.banner as any).arrayBuffer());
          const check = await Moderation.moderateImage(buf);
          if (check.flagged) {
            set.status = "Unavailable For Legal Reasons";
            return "Banner contains inappropriate or NSFW content";
          }
          try {
            const processed = await processBanner(buf);
            const { url } = await saveProfileImage(String(streamerId), "banner", nanoid(), processed.buffer);
            if (streamer.banner) {
              await deleteProfileImage(streamer.banner, String(streamerId)).catch(() => {});
            }
            data.banner = url;

            if (body.accentColor === undefined) {
              try {
                const onePixelPng = await new Bun.Image(processed.buffer)
                  .resize(1, 1)
                  .png()
                  .bytes();
                let idatOffset = -1;
                for (let i = 0; i < onePixelPng.length - 4; i++) {
                  if (
                    onePixelPng[i] === 0x49 &&
                    onePixelPng[i + 1] === 0x44 &&
                    onePixelPng[i + 2] === 0x41 &&
                    onePixelPng[i + 3] === 0x54
                  ) {
                    idatOffset = i;
                    break;
                  }
                }
                if (idatOffset !== -1) {
                  const view = new DataView(onePixelPng.buffer, onePixelPng.byteOffset, onePixelPng.byteLength);
                  const idatLength = view.getUint32(idatOffset - 4, false);
                  const compressedData = onePixelPng.subarray(idatOffset + 4, idatOffset + 4 + idatLength);
                  const decompressed = inflateSync(compressedData);
                  if (decompressed.length >= 4) {
                    const r = decompressed[1];
                    const g = decompressed[2];
                    const b = decompressed[3];
                    data.accentColor = (r << 16) + (g << 8) + b;
                  }
                }
              } catch {}
            }
          } catch (err) {
            console.error("[org/streamers/update] banner upload failed:", err);
            set.status = 500;
            return "Failed to process or store banner image";
          }
        }
      } else if (body.banner === null) {
        if (streamer.banner) {
          await deleteProfileImage(streamer.banner, String(streamerId)).catch(() => {});
        }
        data.banner = null;
      }

      if (body.accentColor !== undefined) {
        data.accentColor = body.accentColor === null ? null : typeof body.accentColor === "number" ? body.accentColor : hexColorToNumber(body.accentColor);
      }

      if (body.layoutId !== undefined) {
        data.layoutId = body.layoutId;
      }

      if (body.layoutOption !== undefined) {
        data.layoutOption = body.layoutOption;
      }

      if (body.backdrop !== undefined) {
        if (body.backdrop && typeof (body.backdrop as any).arrayBuffer === "function") {
          const buf = Buffer.from(await (body.backdrop as any).arrayBuffer());
          const check = await Moderation.moderateImage(buf);
          if (check.flagged) {
            set.status = "Unavailable For Legal Reasons";
            return "Backdrop contains inappropriate or NSFW content";
          }
          try {
            const processed = await processBackdrop(buf);
            const { url } = await saveProfileImage(String(streamerId), "backdrop", nanoid(), processed.buffer);
            if (streamer.backdrop) {
              await deleteProfileImage(streamer.backdrop, String(streamerId)).catch(() => {});
            }
            data.backdrop = url;
          } catch (err) {
            console.error("[org/streamers/update] backdrop upload failed:", err);
            set.status = 500;
            return "Failed to process or store backdrop image";
          }
        } else if (body.backdrop === null) {
          if (streamer.backdrop) {
            await deleteProfileImage(streamer.backdrop, String(streamerId)).catch(() => {});
          }
          data.backdrop = null;
        } else if (typeof body.backdrop === "string") {
          data.backdrop = body.backdrop ? body.backdrop.trim().slice(0, 512) : null;
        }
      }

      if (body.isPublished !== undefined || body.published !== undefined) {
        const shouldPublish = body.isPublished ?? body.published;
        data.publishedAt = shouldPublish ? new Date() : null;
      }

      data.updatedAt = new Date();
      await db
        .updateTable("Streamer")
        .set(data)
        .where("id", "=", Number(streamerId))
        .execute();

      const updated = await db
        .selectFrom("Streamer")
        .selectAll()
        .where("id", "=", Number(streamerId))
        .executeTakeFirstOrThrow();

      const members = await db
        .selectFrom("OrganizationMember")
        .select(["userId"])
        .where("orgId", "=", Number(orgId))
        .where("isDeleted", "is", null)
        .execute();

      await updateStreamerCache(
        {
          id: updated.id,
          orgId,
          name: updated.name,
          displayName: updated.displayName,
          bio: updated.bio,
          avatar: updated.avatar,
          banner: updated.banner,
          backdrop: updated.backdrop,
          accentColor: updated.accentColor,
          layoutId: updated.layoutId,
          layoutOption: updated.layoutOption,
          uri: updated.uri,
          publishedAt: updated.publishedAt,
        },
        members.map((m) => BigInt(m.userId)),
      );

      await logOrgAudit({
        orgId,
        userId: user.data.id,
        action: "STREAMER_UPDATED",
        targetType: "STREAMER",
        targetId: streamerId,
        payload: {
          streamerId: String(streamerId),
          name: updated.name,
          displayName: updated.displayName,
          changedFields: Object.keys(data),
          changes: Object.fromEntries(
            Object.keys(data).map((k) => [
              k,
              {
                from: (streamer as any)[k] !== undefined ? ((streamer as any)[k] ?? null) : null,
                to: (updated as any)[k] !== undefined ? ((updated as any)[k] ?? null) : null,
              },
            ]),
          ),
        },
      });

      return {
        id: String(updated.id),
        name: updated.name,
        displayName: updated.displayName,
        bio: updated.bio,
        avatar: updated.avatar,
        banner: updated.banner,
        backdrop: updated.backdrop,
        accentColor: updated.accentColor,
        layoutId: updated.layoutId,
        layoutOption: updated.layoutOption,
      };
    },
    {
      params: streamerParamsSchema,
      detail: {
        tags: ["Streamers"],
        summary: "Update streamer channel",
        description: "Updates streamer channel metadata and images. Requires EDIT_STREAMER_PROFILE.",
      },
      body: t.Object({
        name: t.Optional(t.String({ pattern: "^[a-z0-9_\\-]+$", minLength: 1, maxLength: 64, description: "Channel handle slug", examples: ["creator_one"] })),
        displayName: t.Optional(t.String({ minLength: 1, maxLength: 64, description: "Public display name", examples: ["Creator One"] })),
        bio: t.Optional(t.Nullable(t.String({ maxLength: 1000, description: "Creator bio text" }))),
        accentColor: t.Optional(t.Nullable(t.Union([t.String({ description: "Hex color e.g. #7c3aed" }), t.Number({ description: "Color integer value" })]))),
        layoutId: t.Optional(t.Integer({ minimum: 0, maximum: 4, description: "Public profile layout preset ID (0 = Classic, 1 = Modern, 2 = Spotlight Alt)" })),
        layoutOption: t.Optional(t.Integer({ minimum: 0, description: "Bitmask flags for public profile layout options" })),
        backdrop: t.Optional(
          t.Nullable(
            t.Union([
              t.File({
                maxSize: "10m",
                type: ["image/png", "image/jpeg", "image/webp"],
                description: "New backdrop image file (max 10MB) or null to remove",
              }),
              t.String({ maxLength: 512, description: "Backdrop image URL or CDN path" }),
            ]),
          ),
        ),
        avatar: t.Optional(
          t.Nullable(
            t.File({
              maxSize: "5m",
              type: ["image/png", "image/jpeg", "image/webp"],
              description: "New avatar image file (max 5MB) or null to remove",
            }),
          ),
        ),
        banner: t.Optional(
          t.Nullable(
            t.File({
              maxSize: "10m",
              type: ["image/png", "image/jpeg", "image/webp"],
              description: "New banner image file (max 10MB) or null to remove",
            }),
          ),
        ),
        socialTwitch: t.Optional(t.Nullable(t.String({ description: "Twitch username" }))),
        socialYoutube: t.Optional(t.Nullable(t.String({ description: "YouTube channel handle" }))),
        socialTwitter: t.Optional(t.Nullable(t.String({ description: "Twitter/X handle" }))),
        socialFacebook: t.Optional(t.Nullable(t.String({ description: "Facebook page handle" }))),
        socialReddit: t.Optional(t.Nullable(t.String({ description: "Reddit username" }))),
        socialDiscord: t.Optional(t.Nullable(t.String({ description: "Discord server invite" }))),
        twitch: t.Optional(t.Nullable(t.String())),
        youtube: t.Optional(t.Nullable(t.String())),
        twitter: t.Optional(t.Nullable(t.String())),
        facebook: t.Optional(t.Nullable(t.String())),
        reddit: t.Optional(t.Nullable(t.String())),
        discord: t.Optional(t.Nullable(t.String())),
        isPublished: t.Optional(t.Nullable(t.Boolean({ description: "Whether channel tipping page is public" }))),
        published: t.Optional(t.Nullable(t.Boolean())),
      }),
      response: {
        200: streamerUpdateResponseSchema,
        ...standardErrors,
        451: t.String({ description: "Unavailable For Legal Reasons: Avatar or banner contains flagged NSFW content" }),
      },
    },
  )
  .patch(
    "/:orgId/streamers/:streamerId/uri",
    async ({ getAuthenticatedUser, params, headers, body, set }) => {
      const user = await getAuthenticatedUser();
      const authRes = await authorizeStreamer(
        params.orgId,
        params.streamerId,
        user.data.id,
        {
          requiredOrgPerm: OrgPerm.STREAMER_MANAGE,
          requiredStreamerPerm: StreamerPerm.STREAMER_MANAGE,
          actionDescription: "edit streamer handle",
        },
        set,
      );
      if (typeof authRes === "string") return set.status === "Bad Request" ? "Invalid organization or streamer ID" : authRes;
      const { orgId, streamerId } = authRes;

      const parsedUri = String(body ?? "").trim().toLowerCase();
      if (!parsedUri || parsedUri.length >= 50 || !isValidUri(parsedUri)) {
        set.status = "Bad Request";
        return "Bad Request";
      }

      const streamer = await db
        .selectFrom("Streamer")
        .select(["uriCooldownEnd"])
        .where("id", "=", Number(streamerId))
        .executeTakeFirst();

      const now = Date.now();
      const cooldown = streamer?.uriCooldownEnd && new Date(streamer.uriCooldownEnd);
      if (cooldown && cooldown.getTime() > now) {
        set.status = "Too Many Requests";
        return "Please retry again after " + cooldown.getTime();
      }

      const authHeader = headers.authorization ? headers.authorization.replace(/^Bearer\s+/i, "") : "";
      const success = await registerURI(streamerId, parsedUri, authHeader);
      if (!success) {
        set.status = "Forbidden";
        return "URI has been registered or is invalid";
      }

      return "OK";
    },
    {
      params: streamerParamsSchema,
      detail: {
        tags: ["Streamers"],
        summary: "Register streamer channel URI",
        description: "Registers or updates custom URI handle for a streamer channel.",
      },
      body: t.String({
        description: "Desired custom URI handle slug",
        examples: ["mychannel"],
      }),
      response: {
        200: okResponseSchema,
        ...standardErrors,
        429: t.String({ description: "Too Many Requests: Cooldown period active on URI changes" }),
      },
    },
  );

export default endpoint;
