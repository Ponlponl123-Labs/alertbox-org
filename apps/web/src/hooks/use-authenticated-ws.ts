"use client";

import { useEffect, useRef, useState } from "react";
import { getApiUrl } from "@/lib/api/endpoint";
import { eden } from "@/lib/api/eden";

export type WsStatus = "connected" | "connecting" | "disconnected";

interface UseAuthenticatedWsOptions {
  wsPath: string | null;
  enabled?: boolean;
  onMessage: (data: unknown) => void;
  heartbeatMs?: number;
  maxRetries?: number;
}

const AUTH_CLOSE_CODES = new Set([1008, 4001, 4003, 4401, 4403]);

function buildWsBaseUrl(): { protocol: string; host: string } {
  const apiEndpoint = process.env.NEXT_PUBLIC_API_ENDPOINT?.trim() || getApiUrl("/");
  if (apiEndpoint.includes("://")) {
    try {
      const parsed = new URL(apiEndpoint);
      return {
        protocol: parsed.protocol === "https:" ? "wss:" : "ws:",
        host: parsed.host,
      };
    } catch {}
  }
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const host =
    window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
      ? `${window.location.hostname}:3001`
      : window.location.host;
  return { protocol, host };
}

export function useAuthenticatedWebSocket({
  wsPath,
  enabled = true,
  onMessage,
  heartbeatMs = 25000,
  maxRetries = 8,
}: UseAuthenticatedWsOptions): WsStatus {
  const [status, setStatus] = useState<WsStatus>("disconnected");
  const onMessageRef = useRef(onMessage);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    if (!enabled || !wsPath) {
      return;
    }

    let ws: WebSocket | null = null;
    let pingInterval: ReturnType<typeof setInterval> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let ticketController: AbortController | null = null;
    let disposed = false;
    let attempts = 0;

    const clearTimers = () => {
      if (pingInterval) {
        clearInterval(pingInterval);
        pingInterval = null;
      }
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (ticketController) {
        ticketController.abort();
        ticketController = null;
      }
    };

    const scheduleReconnect = () => {
      if (disposed || attempts >= maxRetries) return;
      const baseDelay = Math.min(30000, 1000 * 2 ** attempts);
      const jitter = Math.random() * 500;
      attempts += 1;
      reconnectTimer = setTimeout(() => {
        void connect();
      }, baseDelay + jitter);
    };

    const connect = async () => {
      if (disposed) return;
      if (typeof document !== "undefined" && document.hidden) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setStatus("disconnected");
        return;
      }

      setStatus("connecting");

      ticketController?.abort();
      ticketController = new AbortController();
      let ticket = "";
      try {
        const { data, error, status: httpStatus } = await eden.v1.auth["ws-ticket"].post(undefined, {
          fetch: { signal: ticketController.signal },
        });
        if (disposed) return;
        if (httpStatus === 401 || httpStatus === 403) {
          setStatus("disconnected");
          return;
        }
        if (error || !data?.ticket) {
          setStatus("disconnected");
          scheduleReconnect();
          return;
        }
        ticket = data.ticket;
      } catch {
        if (disposed) return;
        setStatus("disconnected");
        scheduleReconnect();
        return;
      }

      if (disposed) return;
      const { protocol, host } = buildWsBaseUrl();
      const wsUrl = `${protocol}//${host}${wsPath}?ticket=${encodeURIComponent(ticket)}`;

      try {
        ws = new WebSocket(wsUrl);
      } catch {
        setStatus("disconnected");
        return;
      }

      ws.onopen = () => {
        if (disposed) {
          ws?.close();
          return;
        }
        attempts = 0;
        setStatus("connected");
        clearTimers();
        if (heartbeatMs > 0) {
          pingInterval = setInterval(() => {
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: "ping" }));
            }
          }, heartbeatMs);
        }
      };

      ws.onmessage = (event) => {
        try {
          const parsed: unknown = JSON.parse(String(event.data));
          onMessageRef.current(parsed);
        } catch {}
      };

      ws.onerror = () => {
        ws?.close();
      };

      ws.onclose = (event) => {
        clearTimers();
        if (disposed) return;
        setStatus("disconnected");
        if (AUTH_CLOSE_CODES.has(event.code)) return;
        scheduleReconnect();
      };
    };

    const onVisibility = () => {
      if (disposed) return;
      if (document.hidden) {
        clearTimers();
        if (ws) {
          ws.onclose = null;
          ws.close();
          ws = null;
        }
        setStatus("disconnected");
      } else if (!ws || ws.readyState === WebSocket.CLOSED) {
        attempts = 0;
        connect();
      }
    };

    const onOnline = () => {
      if (disposed || document.hidden) return;
      if (!ws || ws.readyState === WebSocket.CLOSED) {
        attempts = 0;
        connect();
      }
    };

    connect();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);

    return () => {
      disposed = true;
      clearTimers();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        ws.close();
      }
    };
  }, [wsPath, enabled, heartbeatMs, maxRetries]);

  return enabled && wsPath ? status : "disconnected";
}
