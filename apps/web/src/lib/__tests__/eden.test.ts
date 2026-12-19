import { afterEach, describe, expect, it } from "bun:test";
import {
  clearInFlightRequests,
  createSecureFetcher,
  EdenApiError,
  getEdenErrorMessage,
  setOnUnauthorizedHandler,
  unwrapEden,
} from "../api/eden";
import { getApiUrl } from "../api/endpoint";

describe("Eden Treaty Secure Transport Layer", () => {
  afterEach(() => {
    clearInFlightRequests();
    setOnUnauthorizedHandler(null);
  });

  it("refuses requests to untrusted origins", async () => {
    const fetcher = createSecureFetcher({ authenticated: true, token: "secret-tok" });
    await expect(fetcher("https://evil.example.com/v1/me")).rejects.toThrow(
      "Refused API request to untrusted origin",
    );
  });

  it("attaches Bearer token on explicit token override, sends credentials: include on cookie auth, and strips auth on public requests", async () => {
    const seenHeaders: Array<string | null> = [];
    const seenCredentials: Array<RequestCredentials | undefined> = [];
    const mockFetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      seenHeaders.push(new Headers(init?.headers).get("authorization"));
      seenCredentials.push(init?.credentials);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    const authFetcher = createSecureFetcher({
      authenticated: true,
      token: "my-session-token",
      baseFetch: mockFetch,
    });
    const cookieFetcher = createSecureFetcher({
      authenticated: true,
      baseFetch: mockFetch,
    });
    const pubFetcher = createSecureFetcher({
      authenticated: false,
      baseFetch: mockFetch,
    });

    await authFetcher(getApiUrl("/v1/me"));
    await cookieFetcher(getApiUrl("/v1/me"));
    await pubFetcher(getApiUrl("/v1/instance"));

    expect(seenHeaders).toEqual(["Bearer my-session-token", null, null]);
    expect(seenCredentials).toEqual(["include", "include", undefined]);
  });

  it("deduplicates concurrent identical GET requests and clones response bodies", async () => {
    let calls = 0;
    const mockFetch = (async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 25));
      return new Response(JSON.stringify({ count: calls }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as unknown as typeof fetch;

    const fetcher = createSecureFetcher({
      authenticated: true,
      token: "tok",
      baseFetch: mockFetch,
    });
    const url = getApiUrl("/v1/org");

    const [r1, r2, r3] = await Promise.all([fetcher(url), fetcher(url), fetcher(url)]);
    expect(calls).toBe(1);
    expect(await r1.json()).toEqual({ count: 1 });
    expect(await r2.json()).toEqual({ count: 1 });
    expect(await r3.json()).toEqual({ count: 1 });
  });

  it("only aborts shared GET upstream when all subscribers abort", async () => {
    let upstreamAborted = false;
    const mockFetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      return await new Promise<Response>((resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          upstreamAborted = true;
          reject(new DOMException("Aborted", "AbortError"));
        });
        setTimeout(() => resolve(new Response("ok", { status: 200 })), 40);
      });
    }) as typeof fetch;

    const fetcher = createSecureFetcher({
      authenticated: true,
      token: "tok",
      baseFetch: mockFetch,
    });
    const url = getApiUrl("/v1/me");
    const c1 = new AbortController();
    const c2 = new AbortController();

    const p1 = fetcher(url, { signal: c1.signal });
    const p2 = fetcher(url, { signal: c2.signal });

    c1.abort();
    await expect(p1).rejects.toThrow();
    expect(upstreamAborted).toBe(false);

    const res2 = await p2;
    expect(res2.status).toBe(200);
    expect(await res2.text()).toBe("ok");
  });

  it("retries once on 503 for GET, never retries POST", async () => {
    let getCalls = 0;
    let postCalls = 0;
    const mockFetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        postCalls += 1;
        return new Response("down", { status: 503 });
      }
      getCalls += 1;
      if (getCalls === 1) return new Response("busy", { status: 503 });
      return new Response("recovered", { status: 200 });
    }) as typeof fetch;

    const fetcher = createSecureFetcher({
      authenticated: false,
      baseFetch: mockFetch,
    });

    const getRes = await fetcher(getApiUrl("/health"));
    expect(getCalls).toBe(2);
    expect(getRes.status).toBe(200);

    const postRes = await fetcher(getApiUrl("/v1/auth/discord"), { method: "POST" });
    expect(postCalls).toBe(1);
    expect(postRes.status).toBe(503);
  });

  it("invokes onUnauthorizedHandler on 401 for authenticated requests", async () => {
    let unauthorizedCount = 0;
    setOnUnauthorizedHandler(() => {
      unauthorizedCount += 1;
    });

    const mockFetch = (async () => new Response("Unauthorized", { status: 401 })) as unknown as typeof fetch;
    const fetcher = createSecureFetcher({
      authenticated: true,
      token: "expired",
      baseFetch: mockFetch,
    });

    const res = await fetcher(getApiUrl("/v1/me"));
    expect(res.status).toBe(401);
    expect(unauthorizedCount).toBe(1);
  });

  it("extracts Eden error messages and unwraps typed results cleanly", () => {
    expect(getEdenErrorMessage({ status: 400, value: "Bad input" })).toBe("Bad input");
    expect(getEdenErrorMessage({ status: 422, value: { summary: "Invalid field" } })).toBe(
      "Invalid field",
    );
    expect(getEdenErrorMessage({ status: 500, value: { message: "Boom" } })).toBe("Boom");
    expect(getEdenErrorMessage({ status: 500, value: null }, "Fallback")).toBe("Fallback");

    expect(unwrapEden({ data: { id: "1" }, error: null })).toEqual({ id: "1" });
    expect(() =>
      unwrapEden({ data: null, error: { status: 403, value: "Forbidden" } }),
    ).toThrow(EdenApiError);
  });
});
