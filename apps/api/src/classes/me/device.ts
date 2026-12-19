import { db } from "@/db";
import { redis } from "@/core/redis";
import { hashSessionToken, toSessionCacheKey } from "./session";

/**
 * List all active sessions/devices for a user.
 */
export async function listUserDevices(uid: string | bigint, currentAuthToken: string) {
  let targetUid: bigint;
  try {
    targetUid = BigInt(uid);
  } catch {
    return [];
  }

  const sessions = await db
    .selectFrom("Session")
    .where("userId", "=", Number(targetUid))
    .where("disabledAt", "is", null)
    .where("expiresAt", ">", new Date())
    .select([
      "id",
      "createdAt",
      "lastUsedAt",
      "ipAddress",
      "os",
      "osVersion",
      "platform",
      "platformVersion",
      "cpuArchitecture",
      "isp",
      "city",
      "region",
      "country",
      "latitude",
      "longitude",
      "token",
    ])
    .orderBy("expiresAt", "desc")
    .limit(25)
    .execute();

  if (sessions.length === 0) return [];

  const currentHash = hashSessionToken(currentAuthToken);
  return sessions.map(({ token, lastUsedAt, ...rest }) => ({
    ...rest,
    lastUsed: lastUsedAt ? new Date(lastUsedAt) : null,
    isThisDevice: token === currentHash || token === currentAuthToken,
  }));
}

/**
 * Invalidate a specific session by its internal ID.
 */
export async function destroyUserDevice(uid: string | bigint, deviceId: string | bigint) {
  let targetUid: bigint;
  let targetDeviceId: bigint;
  try {
    targetUid = BigInt(uid);
    targetDeviceId = BigInt(deviceId);
  } catch {
    return false;
  }

  const existing = await db
    .selectFrom("Session")
    .select(["token"])
    .where("id", "=", Number(targetDeviceId))
    .where("userId", "=", Number(targetUid))
    .executeTakeFirst();

  const result = await db
    .updateTable("Session")
    .set({
      disabledAt: new Date(),
    })
    .where("id", "=", Number(targetDeviceId))
    .where("userId", "=", Number(targetUid))
    .executeTakeFirst();

  const updated = Number(result.numUpdatedRows ?? 0) > 0;
  if (updated && existing?.token && redis.redis.status === "ready") {
    await redis.redis.del(toSessionCacheKey(existing.token)).catch(() => {});
  }

  return updated;
}
