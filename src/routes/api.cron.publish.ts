import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { runPublishCron } from "@/lib/cron-publish";
import { timingSafeEqualString } from "@/lib/timing-safe";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET || "";
  const previous = process.env.CRON_SECRET_PREVIOUS || "";
  if (!secret) return false;
  const header = request.headers.get("authorization") || "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const query = new URL(request.url).searchParams.get("secret") || "";
  const candidate = bearer || query;
  if (!candidate) return false;
  if (timingSafeEqualString(candidate, secret)) return true;
  if (previous && timingSafeEqualString(candidate, previous)) return true;
  return false;
}

export const Route = createFileRoute("/api/cron/publish")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!authorized(request)) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        try {
          const result = await runPublishCron();
          return Response.json({ ok: true, ...result });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : "Cron failed";
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
      POST: async ({ request }) => {
        if (!authorized(request)) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        try {
          const result = await runPublishCron();
          return Response.json({ ok: true, ...result });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : "Cron failed";
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
    },
  },
});
