import Elysia from "elysia";
import { auth } from "@/core/auth";
import { setConnection } from "@/classes/streamer";
import { verifyOAuthState } from "@/utils/security/oauth-state";
import {
  authorizeIntegrationManage,
  getExistingIntegrationSecret,
  logConnectionAudit,
  integrationParamsSchema,
  stripeConnectSchema,
} from "../common";
import { okResponseSchema, standardErrors } from "../../schemas";
import { logger } from "@/utils/infra/log";

export const connectEndpoint = new Elysia()
  .use(auth)
  .post(
    "/stripe",
    async ({ getAuthenticatedUser, params, body, set }) => {
      const { error, ctx, user } = await authorizeIntegrationManage(
        getAuthenticatedUser,
        params.orgId,
        params.streamerId,
        set,
      );
      if (error) return error;
      const { orgId, streamerId } = ctx!;

      const existing = await getExistingIntegrationSecret(streamerId, "stripe");
      const wasConfigured = Boolean(existing?.secret);

      const validState = await verifyOAuthState(body.state, streamerId, orgId, user!.data.id, "stripe");
      if (!validState) {
        set.status = "Bad Request";
        return "Invalid or expired OAuth state";
      }
      const exchange = await fetch("https://api.stripe.com/v1/oauth/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${btoa(`${process.env.STRIPE_API_KEY}:`)}`,
        },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: body.code,
        }),
        signal: AbortSignal.timeout(8000),
      });

      const data = await exchange.json();
      logger.verbose("Stripe authorization code exchange", data);
      if (!exchange.ok || !data.access_token) {
        set.status = "Bad Request";
        return data.error_description || "Failed to exchange Stripe authorization code";
      }

      await setConnection(streamerId, orgId, "stripe", {
        username: data.stripe_publishable_key,
        secret: data.access_token,
        secretType: data.token_type,
        token: data.stripe_user_id || null,
        refreshToken: data.refresh_token || null,
        payload: data,
      });

      await logConnectionAudit(orgId, user!.data.id, streamerId, "stripe", wasConfigured, {
        username: data.stripe_user_id,
      });

      return "OK";
    },
    {
      params: integrationParamsSchema,
      detail: {
        tags: ["Streamer Integrations"],
        summary: "Set Stripe connection",
        description: "Links or updates Stripe payment provider credentials.",
      },
      body: stripeConnectSchema,
      response: {
        200: okResponseSchema,
        ...standardErrors,
      },
    },
  );

export default connectEndpoint;
