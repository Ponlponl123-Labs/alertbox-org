import Elysia, { t } from "elysia";
import v1Router from "./v1/route";

export const availableVersions = ["v1"];

const healthRoute = new Elysia().get(
  "/health",
  ({ set }) => {
    set.headers["cache-control"] = "public, max-age=5, s-maxage=10, stale-while-revalidate=5";
    return { status: "ok" };
  },
  {
    detail: {
      tags: ["System"],
      summary: "System health check",
      description: "Returns 200 OK status for load balancers and orchestrator liveness probes.",
    },
    response: {
      200: t.Object(
        { status: t.String({ description: "Liveness status", examples: ["ok"] }) },
        { description: "Service health status" },
      ),
    },
  },
);

export const router = new Elysia()
  .use(healthRoute)
  .use(v1Router)
  .group("/api", (app) => app.use(healthRoute).use(v1Router));

export type App = typeof router;

export default router;
