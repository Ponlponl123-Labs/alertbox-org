import { treaty } from "@elysiajs/eden";
import type { App } from "@alertbox/api/types";
import { deleteCookie, getCookie } from "cookies-next/client";
import { orgStore, selectActiveOrg, selectActiveStreamer } from "@/stores/org";
import { getApiOrigin, resolveApiEndpoint } from "./endpoint";
import { isTrustedApiUrl, safeDecodeBase64 } from "../security/security";

const FETCH_CREDENTIALS: RequestCredentials | undefined =
  process.env.NEXT_PUBLIC_USE_COOKIE_AUTH === "true" ? "include" : undefined;

const DEFAULT_TIMEOUT_MS = 15_000;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

interface BufferedResponse {
  body: ArrayBuffer;
  status: number;
  statusText: string;
  headers: Array<[string, string]>;
}

interface DedupEntry {
  controller: AbortController;
  refCount: number;
  authenticated: boolean;
  promise: Promise<BufferedResponse>;
}

const inFlightGetRequests = new Map<string, DedupEntry>();
let onUnauthorizedHandler: (() => void) | null = null;

export function setOnUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedHandler = handler;
}

export function abortInFlightOrgRequests(): void {
  for (const [key, entry] of inFlightGetRequests.entries()) {
    if (!entry.authenticated) continue;
    entry.controller.abort();
    inFlightGetRequests.delete(key);
  }
}

export function clearInFlightRequests(): void {
  for (const entry of inFlightGetRequests.values()) {
    entry.controller.abort();
  }
  inFlightGetRequests.clear();
}

function toResponse(buf: BufferedResponse): Response {
  const isNullBodyStatus =
    buf.status === 204 || buf.status === 205 || buf.status === 304;
  return new Response(isNullBodyStatus ? null : buf.body.slice(0), {
    status: buf.status,
    statusText: buf.statusText,
    headers: buf.headers,
  });
}

function getAuthHeaderFromCookie(): string | null {
  if (typeof window === "undefined") return null;
  const raw = getCookie("USRSS");
  if (!raw) return null;
  const decoded = safeDecodeBase64(String(raw));
  if (!decoded) {
    deleteCookie("USRSS", { path: "/" });
    return null;
  }
  return `Bearer ${decoded}`;
}

function resolveRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function combineSignals(
  callerSignal: AbortSignal | null | undefined,
  timeoutMs: number,
): AbortSignal | undefined {
  const hasTimeout =
    timeoutMs > 0 &&
    typeof AbortSignal !== "undefined" &&
    typeof AbortSignal.timeout === "function";

  if (!callerSignal) {
    return hasTimeout ? AbortSignal.timeout(timeoutMs) : undefined;
  }
  if (hasTimeout && typeof AbortSignal.any === "function") {
    return AbortSignal.any([callerSignal, AbortSignal.timeout(timeoutMs)]);
  }
  return callerSignal;
}

async function fetchWithRetry(
  baseFetch: typeof fetch,
  url: string,
  init: RequestInit,
  canRetry: boolean,
): Promise<Response> {
  let attempt = 0;
  while (true) {
    try {
      const res = await baseFetch(url, init);
      if (canRetry && attempt === 0 && RETRYABLE_STATUSES.has(res.status)) {
        attempt += 1;
        await new Promise((r) => setTimeout(r, 200 + Math.random() * 150));
        if (init.signal?.aborted) {
          throw new DOMException("Aborted", "AbortError");
        }
        continue;
      }
      return res;
    } catch (err) {
      if (
        canRetry &&
        attempt === 0 &&
        !init.signal?.aborted &&
        !(err instanceof DOMException && err.name === "AbortError")
      ) {
        attempt += 1;
        await new Promise((r) => setTimeout(r, 200 + Math.random() * 150));
        if (init.signal?.aborted) {
          throw new DOMException("Aborted", "AbortError");
        }
        continue;
      }
      throw err;
    }
  }
}

export interface SecureFetcherOptions {
  authenticated?: boolean;
  token?: string;
  timeoutMs?: number;
  baseFetch?: typeof fetch;
}

export function createSecureFetcher(options: SecureFetcherOptions = {}): typeof fetch {
  const {
    authenticated = true,
    token,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = options;

  const secureFetch = async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    const baseFetch = options.baseFetch ?? globalThis.fetch;
    const url = resolveRequestUrl(input);
    const trustedOrigin = getApiOrigin();

    if (!isTrustedApiUrl(url, trustedOrigin)) {
      throw new Error("Refused API request to untrusted origin");
    }

    const method = (
      init?.method ||
      (input instanceof Request ? input.method : "GET")
    ).toUpperCase();

    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined),
    );

    let orgId = "";
    let streamerId = "";

    if (authenticated) {
      if (!headers.has("authorization")) {
        const authHeader = token ? `Bearer ${token}` : getAuthHeaderFromCookie();
        if (authHeader) {
          headers.set("authorization", authHeader);
        }
      }

      if (typeof window !== "undefined") {
        const storeState = orgStore.getState();
        const activeOrgNow = selectActiveOrg(storeState);
        const activeStreamerNow = selectActiveStreamer(storeState);
        if (activeOrgNow) {
          orgId = activeOrgNow.id;
          if (!headers.has("x-org-id")) headers.set("x-org-id", orgId);
        }
        if (activeStreamerNow) {
          streamerId = activeStreamerNow.id;
          if (!headers.has("x-streamer-id")) headers.set("x-streamer-id", streamerId);
        }
      }
    }

    const credentials =
      init?.credentials ?? (authenticated ? FETCH_CREDENTIALS : undefined);

    if (method === "GET") {
      const callerSignal = init?.signal;
      if (callerSignal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }

      const authTag = authenticated ? (headers.get("authorization") ? "a" : "n") : "p";
      const key = `${authTag}::${url}::${orgId}::${streamerId}`;
      let entry = inFlightGetRequests.get(key);
      if (entry?.controller.signal.aborted) {
        entry = undefined;
      }

      if (!entry) {
        const controller = new AbortController();
        const combinedSignal = combineSignals(controller.signal, timeoutMs);
        const fetchPromise = fetchWithRetry(
          baseFetch,
          url,
          {
            ...init,
            method: "GET",
            headers,
            ...(credentials ? { credentials } : {}),
            ...(combinedSignal ? { signal: combinedSignal } : {}),
          },
          true,
        )
          .then(async (res): Promise<BufferedResponse> => {
            if (authenticated && res.status === 401 && onUnauthorizedHandler) {
              onUnauthorizedHandler();
            }
            const body = await res.arrayBuffer();
            return {
              body,
              status: res.status,
              statusText: res.statusText,
              headers: Array.from(res.headers.entries()),
            };
          })
          .finally(() => {
            if (inFlightGetRequests.get(key)?.controller === controller) {
              inFlightGetRequests.delete(key);
            }
          });

        entry = { controller, refCount: 0, authenticated, promise: fetchPromise };
        inFlightGetRequests.set(key, entry);
      }

      entry.refCount += 1;
      const activeEntry = entry;

      return await new Promise<Response>((resolve, reject) => {
        let settled = false;

        const cleanup = () => {
          callerSignal?.removeEventListener("abort", onCallerAbort);
        };

        const onCallerAbort = () => {
          if (settled) return;
          settled = true;
          cleanup();
          activeEntry.refCount -= 1;
          if (activeEntry.refCount <= 0) {
            if (inFlightGetRequests.get(key) === activeEntry) {
              inFlightGetRequests.delete(key);
            }
            activeEntry.controller.abort();
          }
          reject(new DOMException("Aborted", "AbortError"));
        };

        if (callerSignal) {
          callerSignal.addEventListener("abort", onCallerAbort, { once: true });
        }

        activeEntry.promise.then(
          (buffered) => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve(toResponse(buffered));
          },
          (err) => {
            if (settled) return;
            settled = true;
            cleanup();
            reject(err);
          },
        );
      });
    }

    const signal = combineSignals(init?.signal, timeoutMs);
    const res = await fetchWithRetry(
      baseFetch,
      url,
      {
        ...init,
        method,
        headers,
        ...(credentials ? { credentials } : {}),
        ...(signal ? { signal } : {}),
      },
      false,
    );

    if (authenticated && res.status === 401 && onUnauthorizedHandler) {
      onUnauthorizedHandler();
    }
    return res;
  };

  return secureFetch as typeof fetch;
}

export const edenFetch = createSecureFetcher({ authenticated: true });
export const publicFetch = createSecureFetcher({ authenticated: false });

function getBaseDomain(): string {
  return resolveApiEndpoint().replace(/\/$/, "");
}

export const createApiClient = (token?: string) =>
  treaty<App>(getBaseDomain(), {
    parseDate: false,
    fetcher: token ? createSecureFetcher({ authenticated: true, token }) : edenFetch,
  });

export const createPublicApiClient = () =>
  treaty<App>(getBaseDomain(), {
    parseDate: false,
    fetcher: publicFetch,
  });

export const eden = createApiClient();
export const publicEden = createPublicApiClient();
export const api = eden;

export class EdenApiError extends Error {
  public readonly status: number;
  public readonly value: unknown;

  constructor(status: number, value: unknown, fallback = "Request failed") {
    super(getEdenErrorMessage({ status, value }, fallback));
    this.name = "EdenApiError";
    this.status = status;
    this.value = value;
  }
}

export function getEdenErrorMessage(
  error: { status?: unknown; value?: unknown } | null | undefined,
  fallback = "Request failed",
): string {
  if (!error) return fallback;
  const val = error.value;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (trimmed) return trimmed;
  }
  if (val && typeof val === "object") {
    const obj = val as Record<string, unknown>;
    if (typeof obj.message === "string" && obj.message.trim()) return obj.message.trim();
    if (typeof obj.error === "string" && obj.error.trim()) return obj.error.trim();
    if (typeof obj.summary === "string" && obj.summary.trim()) return obj.summary.trim();
  }
  return fallback;
}

export function unwrapEden<T>(
  result: { data: T; error: null } | { data: null; error: { status: unknown; value: unknown } },
  fallback = "Request failed",
): NonNullable<T> {
  if (result.error) {
    throw new EdenApiError(Number(result.error.status) || 500, result.error.value, fallback);
  }
  return result.data as NonNullable<T>;
}
