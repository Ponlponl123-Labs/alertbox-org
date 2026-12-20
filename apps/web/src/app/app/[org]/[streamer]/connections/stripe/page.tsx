"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { useUserContext } from "@/contexts/user";
import { coreStore } from "@/stores/core";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { eden } from "@/lib/api/eden";
import { toast } from "@/components/custom-ui/toast";
import { XIcon, CheckIcon, LinkBreakIcon } from "@phosphor-icons/react";
import { Stripe } from "@thesvg/react";
import { Connections } from "@/types/user.types";
import { canAccessStreamer } from "@/lib/security/rbac";
import { StreamerPerm, OrgPerm } from "@/consts/domain/permission";
import { isSafePathSegment } from "@/lib/security/security";
import { motion } from "motion/react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";

function StripePageContent() {
  const lang = useStore(coreStore, (state) => state.lang);
  const { userInfo, logout, activeOrg, activeStreamer } = useUserContext();
  const router = useRouter();
  const routeParams = useParams();
  const params = useSearchParams();
  const code = params.get("code");
  const user_id = params.get("user_id");
  const account_id = params.get("account_id");
  const stripe_user_id = params.get("stripe_user_id");
  const state = params.get("state");

  const canManageIntegrations = canAccessStreamer(
    activeOrg,
    activeStreamer,
    StreamerPerm.STREAMER_INTEGRATION_MANAGE,
    OrgPerm.INTEGRATION_MANAGE,
  );

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [oauthStatus, setOauthStatus] = useState<"connecting" | "success" | "failed">(
    "connecting",
  );
  const [connections, setConnections] = useState<Connections | null>(null);
  const stSetup = lang.data.app.connections.stripe_setup;

  const oauthExchangedRef = useRef(false);
  const routeOrg = routeParams?.org as string | undefined;
  const routeStreamer = routeParams?.streamer as string | undefined;
  const targetOrg = String(routeOrg || activeOrg?.id || activeOrg?.slug || "");
  const targetStreamer = String(routeStreamer || activeStreamer?.id || activeStreamer?.name || "");
  const safeOrg = isSafePathSegment(targetOrg) ? targetOrg : null;
  const safeStreamer = isSafePathSegment(targetStreamer) ? targetStreamer : null;

  const backHref =
    safeOrg && safeStreamer
      ? `/app/${encodeURIComponent(safeOrg)}/${encodeURIComponent(safeStreamer)}/connections`
      : "/app/connections";

  useEffect(() => {
    if (!code || !state || !userInfo || oauthExchangedRef.current) return;
    oauthExchangedRef.current = true;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const parts = state.split(".");
    const rawOrgId = parts.length >= 2 ? parts[1] : activeOrg?.id;
    const rawStreamerId = parts.length >= 2 ? parts[0] : activeStreamer?.id;

    if (!isSafePathSegment(rawOrgId) || !isSafePathSegment(rawStreamerId)) {
      queueMicrotask(() => setOauthStatus("failed"));
      timer = setTimeout(() => router.push(backHref), 2400);
      return () => {
        if (timer) clearTimeout(timer);
      };
    }

    eden.v1
      .org({ orgId: String(rawOrgId) })
      .streamers({ streamerId: String(rawStreamerId) })
      .integration.stripe.post({
        code,
        state,
        ...(user_id ? { user_id } : {}),
        ...(account_id ? { account_id } : {}),
        ...(stripe_user_id ? { stripe_user_id } : {}),
      } as any)
      .then(({ error }) => {
        if (error) throw new Error("Failed to connect");
        setOauthStatus("success");
        timer = setTimeout(() => router.push(backHref), 2400);
      })
      .catch(() => {
        setOauthStatus("failed");
        timer = setTimeout(() => router.push(backHref), 2400);
      });

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [code, state, router, userInfo, backHref, activeOrg?.id, activeStreamer?.id, user_id, account_id, stripe_user_id]);

  useEffect(() => {
    if ((code && state) || !userInfo || !safeOrg || !safeStreamer) {
      if (!code && !state && (!safeOrg || !safeStreamer)) {
        queueMicrotask(() => setIsLoading(false));
      }
      return;
    }

    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) setIsLoading(true);
    });

    eden.v1
      .org({ orgId: safeOrg })
      .streamers({ streamerId: safeStreamer })
      .integration.get({ fetch: { signal: controller.signal } })
      .then(({ data, error, status }) => {
        if (controller.signal.aborted) return;
        if (status === 401) {
          logout();
          return;
        }
        if (!error && data) {
          setConnections(data as unknown as Connections);
        }
      })
      .catch(() => { })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [code, state, logout, userInfo, safeOrg, safeStreamer]);

  const handleDisconnect = async () => {
    if (!canManageIntegrations || !safeOrg || !safeStreamer || isSaving) return;
    setIsSaving(true);
    try {
      const { error } = await eden.v1
        .org({ orgId: safeOrg })
        .streamers({ streamerId: safeStreamer })
        .integration({ provider: "stripe" })
        .delete();
      if (!error) {
        toast.success(lang.data.app.connections.streamlabs_setup.success_disconnect);
        setConnections((prev) => (prev ? { ...prev, stripe: null } : null));
      } else {
        toast.error(lang.data.app.connections.toasts.disconnect_failed);
      }
    } catch {
      toast.error(lang.data.app.connections.toasts.disconnect_network);
    } finally {
      setIsSaving(false);
    }
  };

  if (code && state) {
    return (
      <div className="w-full flex flex-col min-h-0 mt-6 flex-1 gap-1.5 font-sans select-none">
        <div className="w-full flex flex-col items-center justify-center min-h-0 py-6 flex-1">
          <div className="flex items-center justify-center gap-4">
            <Image
              src="/favicon.ico"
              width={64}
              height={64}
              alt="Alertbox.org"
              className="-ml-4.25"
            />
            {oauthStatus === "connecting" ? (
              <Spinner className="size-4 text-foreground/40" />
            ) : oauthStatus === "success" ? (
              <div className="text-emerald-500 animate-scale-in">
                <CheckIcon weight="bold" size={16} />
              </div>
            ) : (
              <div className="text-rose-500 animate-scale-in">
                <XIcon weight="bold" size={16} />
              </div>
            )}
            <Stripe className="size-12 ml-2" />
          </div>
          <h1 className="text-lg font-semibold mt-3">
            {oauthStatus === "connecting"
              ? stSetup.connecting_title
              : oauthStatus === "success"
                ? stSetup.connected_title
                : stSetup.failed_title}
          </h1>
          <p className="text-xs text-foreground/40 mt-3 text-center font-sans leading-relaxed">
            {oauthStatus === "connecting"
              ? stSetup.connecting_desc
              : oauthStatus === "success"
                ? stSetup.connected_desc
                : stSetup.failed_desc}
          </p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="w-full flex items-center justify-center min-h-100">
        <Spinner className="size-8 text-foreground/40" />
      </div>
    );
  }

  const isConnected = Boolean(connections?.stripe);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full mx-auto max-w-384 px-4 pt-6 sm:px-8 sm:pt-10 lg:px-12 lg:pt-12 flex flex-col gap-6 z-10 min-h-0 flex-1"
    >
      <div className="flex items-center w-full justify-between gap-4 mb-8 font-sans">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl xl:text-5xl font-medium tracking-tight text-foreground my-3">
            {lang.data.app.connections.providers.stripe.name}
          </h1>
          <p className="text-sm font-sans text-muted-foreground mt-3">
            {stSetup.gateway_desc}
          </p>
        </div>
        <div className="p-3">
          <Stripe className="size-12" />
        </div>
      </div>
      {isConnected && canManageIntegrations && (
        <div>
          <Button
            type="button"
            variant="destructive"
            disabled={isSaving}
            onClick={handleDisconnect}
            className="rounded-xl gap-2"
          >
            {isSaving ? <Spinner className="size-4" /> : <LinkBreakIcon size={16} />}
            {lang.data.app.connections.kofi_setup.btn_disconnect}
          </Button>
        </div>
      )}
    </motion.div>
  );
}

export default function StripePage() {
  return (
    <Suspense
      fallback={
        <div className="w-full flex items-center justify-center min-h-100">
          <Spinner className="size-8 text-foreground/40" />
        </div>
      }
    >
      <StripePageContent />
    </Suspense>
  );
}
