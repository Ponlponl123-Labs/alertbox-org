import { db } from "@/db";
import {
  MAX_SOCIAL_LINKS_PER_OWNER,
  type SocialOwnerTypeValue,
  type SocialPlatformValue,
} from "@/consts/social";
import {
  resolveSocialPlatform,
  sanitizeSocialLabel,
  serializeSocialLink,
  validateSocialValue,
  type SerializedSocialLink,
} from "@/utils/data/social";

export interface SocialLinkInput {
  platform: number | string;
  value: string;
  label?: string | null;
  sortOrder?: number;
  disabled?: boolean;
}

export async function listSocialLinks(
  ownerType: SocialOwnerTypeValue,
  ownerId: bigint | number,
  options: { includeDisabled?: boolean } = {},
): Promise<SerializedSocialLink[]> {
  let query = db
    .selectFrom("SocialLink")
    .select(["id", "platform", "label", "value", "sortOrder", "disabledAt"])
    .where("ownerType", "=", ownerType)
    .where("ownerId", "=", Number(ownerId))
    .where("deletedAt", "is", null);

  if (!options.includeDisabled) {
    query = query.where("disabledAt", "is", null);
  }

  const rows = await query
    .orderBy("sortOrder", "asc")
    .orderBy("id", "asc")
    .execute();

  return rows.map((r) => serializeSocialLink(r, Boolean(options.includeDisabled)));
}

export async function createSocialLink(
  ownerType: SocialOwnerTypeValue,
  ownerId: bigint | number,
  input: SocialLinkInput,
): Promise<{ data?: SerializedSocialLink; error?: string; status?: number }> {
  const platform = resolveSocialPlatform(input.platform);
  if (platform === null) {
    return { error: "Invalid social platform", status: 400 };
  }

  const cleanValue = validateSocialValue(platform, input.value);
  if (!cleanValue) {
    return {
      error:
        platform === 0
          ? "Custom social link must be a valid https:// URL"
          : "Invalid social handle or https:// URL",
      status: 400,
    };
  }

  const existing = await db
    .selectFrom("SocialLink")
    .select("id")
    .where("ownerType", "=", ownerType)
    .where("ownerId", "=", Number(ownerId))
    .where("deletedAt", "is", null)
    .execute();

  if (existing.length >= MAX_SOCIAL_LINKS_PER_OWNER) {
    return {
      error: `Maximum of ${MAX_SOCIAL_LINKS_PER_OWNER} social links reached`,
      status: 400,
    };
  }

  const label = sanitizeSocialLabel(input.label);
  const sortOrder = Number.isInteger(input.sortOrder) && (input.sortOrder as number) >= 0
    ? Math.min(input.sortOrder as number, 65535)
    : existing.length;
  const disabledAt = input.disabled ? new Date() : null;

  const res = await db
    .insertInto("SocialLink")
    .values({
      ownerType,
      ownerId: Number(ownerId),
      platform,
      label,
      value: cleanValue,
      sortOrder,
      disabledAt,
      deletedAt: null,
    })
    .executeTakeFirstOrThrow();

  return {
    data: serializeSocialLink(
      {
        id: res.insertId ?? 0n,
        platform,
        label,
        value: cleanValue,
        sortOrder,
        disabledAt,
      },
      true,
    ),
  };
}

export async function updateSocialLink(
  ownerType: SocialOwnerTypeValue,
  ownerId: bigint | number,
  socialId: bigint | number,
  patch: Partial<SocialLinkInput>,
): Promise<{ data?: SerializedSocialLink; error?: string; status?: number }> {
  const existing = await db
    .selectFrom("SocialLink")
    .select(["id", "platform", "label", "value", "sortOrder", "disabledAt"])
    .where("id", "=", Number(socialId))
    .where("ownerType", "=", ownerType)
    .where("ownerId", "=", Number(ownerId))
    .where("deletedAt", "is", null)
    .executeTakeFirst();

  if (!existing) {
    return { error: "Social link not found", status: 404 };
  }

  let nextPlatform = existing.platform as SocialPlatformValue;
  if (patch.platform !== undefined) {
    const resolved = resolveSocialPlatform(patch.platform);
    if (resolved === null) return { error: "Invalid social platform", status: 400 };
    nextPlatform = resolved;
  }

  let nextValue = existing.value;
  if (patch.value !== undefined || patch.platform !== undefined) {
    const validated = validateSocialValue(nextPlatform, patch.value ?? existing.value);
    if (!validated) {
      return {
        error:
          nextPlatform === 0
            ? "Custom social link must be a valid https:// URL"
            : "Invalid social handle or https:// URL",
        status: 400,
      };
    }
    nextValue = validated;
  }

  const nextLabel = patch.label !== undefined ? sanitizeSocialLabel(patch.label) : existing.label;
  const nextSortOrder =
    patch.sortOrder !== undefined && Number.isInteger(patch.sortOrder) && patch.sortOrder >= 0
      ? Math.min(patch.sortOrder, 65535)
      : existing.sortOrder;
  const nextDisabledAt =
    patch.disabled !== undefined
      ? patch.disabled
        ? existing.disabledAt ?? new Date()
        : null
      : existing.disabledAt;

  await db
    .updateTable("SocialLink")
    .set({
      platform: nextPlatform,
      label: nextLabel,
      value: nextValue,
      sortOrder: nextSortOrder,
      disabledAt: nextDisabledAt,
      updatedAt: new Date(),
    })
    .where("id", "=", Number(socialId))
    .where("ownerType", "=", ownerType)
    .where("ownerId", "=", Number(ownerId))
    .execute();

  return {
    data: serializeSocialLink(
      {
        id: existing.id,
        platform: nextPlatform,
        label: nextLabel,
        value: nextValue,
        sortOrder: nextSortOrder,
        disabledAt: nextDisabledAt,
      },
      true,
    ),
  };
}

export async function deleteSocialLink(
  ownerType: SocialOwnerTypeValue,
  ownerId: bigint | number,
  socialId: bigint | number,
): Promise<boolean> {
  const res = await db
    .updateTable("SocialLink")
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where("id", "=", Number(socialId))
    .where("ownerType", "=", ownerType)
    .where("ownerId", "=", Number(ownerId))
    .where("deletedAt", "is", null)
    .executeTakeFirst();

  return Number(res.numUpdatedRows ?? 0) > 0;
}

export async function replaceSocialLinks(
  ownerType: SocialOwnerTypeValue,
  ownerId: bigint | number,
  items: SocialLinkInput[],
): Promise<{ data?: SerializedSocialLink[]; error?: string; status?: number }> {
  if (items.length > MAX_SOCIAL_LINKS_PER_OWNER) {
    return {
      error: `Maximum of ${MAX_SOCIAL_LINKS_PER_OWNER} social links allowed`,
      status: 400,
    };
  }

  const normalized: {
    platform: SocialPlatformValue;
    label: string | null;
    value: string;
    sortOrder: number;
    disabledAt: Date | null;
  }[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const platform = resolveSocialPlatform(item.platform);
    if (platform === null) {
      return { error: `Invalid social platform at index ${i}`, status: 400 };
    }
    const cleanValue = validateSocialValue(platform, item.value);
    if (!cleanValue) {
      return {
        error:
          platform === 0
            ? `Custom social link at index ${i} must be a valid https:// URL`
            : `Invalid social handle or https:// URL at index ${i}`,
        status: 400,
      };
    }
    normalized.push({
      platform,
      label: sanitizeSocialLabel(item.label),
      value: cleanValue,
      sortOrder:
        Number.isInteger(item.sortOrder) && (item.sortOrder as number) >= 0
          ? Math.min(item.sortOrder as number, 65535)
          : i,
      disabledAt: item.disabled ? new Date() : null,
    });
  }

  const now = new Date();
  await db.transaction().execute(async (trx) => {
    await trx
      .updateTable("SocialLink")
      .set({ deletedAt: now, updatedAt: now })
      .where("ownerType", "=", ownerType)
      .where("ownerId", "=", Number(ownerId))
      .where("deletedAt", "is", null)
      .execute();

    if (normalized.length > 0) {
      await trx
        .insertInto("SocialLink")
        .values(
          normalized.map((n) => ({
            ownerType,
            ownerId: Number(ownerId),
            platform: n.platform,
            label: n.label,
            value: n.value,
            sortOrder: n.sortOrder,
            disabledAt: n.disabledAt,
            deletedAt: null,
          })),
        )
        .execute();
    }
  });

  const data = await listSocialLinks(ownerType, ownerId, { includeDisabled: true });
  return { data };
}
