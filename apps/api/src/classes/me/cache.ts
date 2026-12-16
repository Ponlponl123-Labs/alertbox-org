import { redis } from "@/core/redis";
import { day } from "@/consts/time";
import type { FullUserData, PureUser, SelectedUserData, UserSelect } from "@/types/me.types";

export async function getCachedUser(uid: string | bigint): Promise<PureUser | "deleted" | null> {
  const userKey = String(uid);
  const cachedData = await redis.redis.get("user:" + userKey + ":info");
  if (!cachedData) return null;
  if (cachedData === "deleted") return "deleted";

  try {
    const parsed = JSON.parse(cachedData) as PureUser;
    if (parsed && parsed.id != null) {
      parsed.id = BigInt(parsed.id);
    }
    return parsed;
  } catch {
    return null;
  }
}

export type CacheableUserInput = Omit<PureUser, "id" | "type" | "displayName" | "avatar" | "violationLevel" | "disabledAt" | "deletedAt"> & {
  id: bigint | number | string;
  type?: PureUser["type"];
  displayName?: string | null;
  avatar?: string | null;
  violationLevel?: number;
  disabledAt?: Date | string | null;
  deletedAt?: Date | string | null;
};

export async function setCachedUser(
  uid: string | bigint | number,
  user: CacheableUserInput,
): Promise<PureUser> {
  const userKey = String(uid);
  const pureUser: PureUser = {
    id: BigInt(user.id),
    type: user.type ?? "REGULAR",
    email: user.email,
    name: user.name,
    displayName: user.displayName ?? user.name ?? null,
    avatar: user.avatar ?? null,
    createWith: user.createWith,
    createdAt: user.createdAt,
    violationLevel: Number(user.violationLevel ?? 0),
    disabledAt: user.disabledAt ?? null,
    deletedAt: user.deletedAt ?? null,
  };
  
  await redis.redis.setex(
    "user:" + userKey + ":info",
    day,
    JSON.stringify(pureUser),
  );

  return pureUser;
}

export function filterUserSelection<const S extends UserSelect>(
  user: Partial<FullUserData> & Pick<PureUser, "id">,
  select?: S,
): SelectedUserData<S> {
  if (!select) return user as SelectedUserData<S>;

  const filtered: Record<string, unknown> = { id: user.id };
  for (const key in select) {
    if (select[key as keyof UserSelect] && key in user) {
      filtered[key] = user[key as keyof typeof user];
    }
  }
  return filtered as SelectedUserData<S>;
}
