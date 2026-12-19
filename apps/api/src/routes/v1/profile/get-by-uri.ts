import Elysia, { t } from "elysia";
import { Streamer } from "@/classes/streamer";
import { isValidUri } from "@/utils/data/regex";
import { checkRateLimit } from "@/utils/security/rate-limit";

/**
 * GET endpoint to check if a specific URI exists/has an owner.
 */
export const endpoint = new Elysia().get(
  "/:uri",
  async ({ params, set, request }) => {
    const ip = (request as any)._clientIp || "unknown";
    const rl = await checkRateLimit(`uri-check:${ip}`, 60, 60);
    if (!rl.allowed) {
      set.status = 429;
      set.headers["retry-after"] = String(rl.retryAfterSec);
      return "Too Many Requests";
    }

    const parsedUri = String(params.uri ?? "")
      .trim()
      .toLowerCase();
    if (!parsedUri || parsedUri.length >= 50 || !isValidUri(parsedUri)) {
      set.status = "Bad Request";
      return "Bad Request";
    }
    set.headers["cache-control"] = "public, max-age=15, s-maxage=30";
    if (await Streamer.getURIOwner(parsedUri)) return "OK";
    set.status = "Not Found";
    return "Not Found";
  },
  {
    detail: {
      tags: ["Public Profiles"],
      summary: "Check if a creator URI exists",
      description:
        "Checks if a custom URI handle (e.g. `ponlponl123`) exists and is claimed by an active user. Returns `200 OK` if the handle has an owner, or `404 Not Found` if it is unclaimed or available.",
    },
    params: t.Object({
      uri: t.String({
        pattern: "^[a-z0-9_]+$",
        minLength: 1,
        maxLength: 49,
        description: "The custom handle or slug to check.",
        examples: ["ponlponl123"],
      }),
    }),
    response: {
      200: t.String({
        description: "Handle exists and is owned by a creator.",
        examples: ["OK"],
      }),
      400: t.String({
        description: "Malformed URI parameter.",
        examples: ["Bad Request"],
      }),
      404: t.String({
        description: "Handle does not exist or is unclaimed.",
        examples: ["Not Found"],
      }),
      429: t.String({
        description: "Rate limit exceeded.",
        examples: ["Too Many Requests"],
      }),
    },
  },
);

export default endpoint;
