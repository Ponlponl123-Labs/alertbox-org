import Elysia from "elysia";
import { Me } from "@/classes/me";
import type { AuthenticatedMe } from "@/classes/me";
import type { PureUser, UserSelect } from "@/types/me.types";
import { extractRequestTokenWithSource } from "@/utils/security/bearer-token";
import { isAllowedAuthOrigin } from "@/utils/security/security";
import { ip } from "elysia-ip";
import { basicUserSelect } from "@/consts/session";
import { VIOLATION_BLOCK_LEVEL } from "@/consts/violation";

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export type GetAuthenticatedUser = <const S extends UserSelect = typeof basicUserSelect>(
  select?: S,
) => Promise<AuthenticatedMe<S>>;

export class UnauthorizedError extends Error {
  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class BadRequestError extends Error {
  constructor(message = "Bad Request") {
    super(message);
    this.name = "BadRequestError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export const auth = new Elysia({ name: "auth" })
  .use(ip({ headersFirst: true }))
  .derive({ as: "global" }, ({ headers, cookie, request, ip }) => {
    const getAuthenticatedUser: GetAuthenticatedUser = async <
      const S extends UserSelect = typeof basicUserSelect,
    >(
      select?: S,
    ): Promise<AuthenticatedMe<S>> => {
      const { token, source } = extractRequestTokenWithSource(headers, cookie);
      if (!token) {
        throw new BadRequestError("Bad Request");
      }
      if (source === "cookie") {
        const origin = headers.origin;
        const referer = headers.referer;
        if (
          (origin && !isAllowedAuthOrigin(origin)) ||
          (MUTATION_METHODS.has(request.method) &&
            (headers["sec-fetch-site"] === "cross-site" ||
              (referer && !isAllowedAuthOrigin(referer))))
        ) {
          throw new UnauthorizedError("Invalid origin");
        }
      }
      const user = await new Me().use(token, ip, (select ?? basicUserSelect) as S);
      if (!user || !user.data) {
        throw new UnauthorizedError("Unauthorized");
      }
      const violationLevel = (user.data as Partial<PureUser>).violationLevel;
      if (
        MUTATION_METHODS.has(request.method) &&
        Number(violationLevel ?? 0) >= VIOLATION_BLOCK_LEVEL
      ) {
        throw new ForbiddenError("Account action blocked due to policy violations");
      }
      return user;
    };

    return { getAuthenticatedUser };
  });
