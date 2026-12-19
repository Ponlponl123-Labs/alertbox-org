"use client";

import { useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";
import { isSafePathSegment } from "@/lib/security/security";
import { useStore } from "zustand";
import { coreStore } from "@/stores/core";
import { useUserContext } from "@/contexts/user";

interface ConnectionOAuthRedirectProps {
  provider: "streamlabs" | "stripe" | (string & {});
}

function ConnectionOAuthRedirectHandler({ provider }: ConnectionOAuthRedirectProps) {
  const lang = useStore(coreStore, (s) => s.lang);
  const { organizations } = useUserContext();
  const router = useRouter();
  const searchParams = useSearchParams();

  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const { targetUrl, isInvalid } = (() => {
    if (code && state) {
      const parts = state.split(".");
      if (parts.length >= 2) {
        const [streamerId, orgId] = parts;
        if (isSafePathSegment(orgId) && isSafePathSegment(streamerId)) {
          const org = organizations.find((o) => o.id === orgId);
          const streamer = org?.streamers.find((s) => s.id === streamerId);
          if (org && streamer) {
            return {
              targetUrl: `/app/${encodeURIComponent(org.slug)}/${encodeURIComponent(streamer.name)}/connections/${encodeURIComponent(provider)}?${searchParams.toString()}`,
              isInvalid: false,
            };
          }
          return { targetUrl: null, isInvalid: true };
        }
      }
    }
    return { targetUrl: "/app", isInvalid: false };
  })();

  useEffect(() => {
    if (targetUrl) router.replace(targetUrl);
  }, [router, targetUrl]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
      {isInvalid ? (
        <p className="text-sm text-destructive">{lang.data.app.connections.redirect.invalid_state}</p>
      ) : (
        <>
          <Spinner className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{lang.data.app.connections.redirect.redirecting_streamer}</p>
        </>
      )}
    </div>
  );
}

export default function ConnectionOAuthRedirect({ provider }: ConnectionOAuthRedirectProps) {
  const lang = useStore(coreStore, (s) => s.lang);
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
          <Spinner className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{lang.data.common.loading_ellipsis}</p>
        </div>
      }
    >
      <ConnectionOAuthRedirectHandler provider={provider} />
    </Suspense>
  );
}
