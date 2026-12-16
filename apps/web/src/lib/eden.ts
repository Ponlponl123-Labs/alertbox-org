import { treaty } from "@elysiajs/eden";
import type { App } from "@alertbox/api/types";
import { resolveApiEndpoint } from "./api";

export const createApiClient = (token?: string) =>
  treaty<App>(resolveApiEndpoint().replace(/\/$/, ""), {
    fetch: { credentials: "include" },
    headers: token ? { authorization: `Bearer ${token}` } : undefined,
  });

export const api = createApiClient();
