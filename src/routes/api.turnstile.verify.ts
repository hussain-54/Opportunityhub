import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { verifyTurnstileToken } from "@/lib/turnstile";

export const Route = createFileRoute("/api/turnstile/verify")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as { token?: string };
        const secretConfigured = !!(process.env.TURNSTILE_SECRET_KEY || "").trim();
        if (!secretConfigured) {
          return Response.json({ ok: true, skipped: true });
        }
        const ok = await verifyTurnstileToken(body.token);
        return Response.json({ ok }, { status: ok ? 200 : 400 });
      },
    },
  },
});
