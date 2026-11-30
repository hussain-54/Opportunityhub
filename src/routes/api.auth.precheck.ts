import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v3";
import { rateLimit } from "@/lib/redis";
import { createHash } from "node:crypto";

const BodySchema = z
  .object({
    email: z.string().email().max(320),
    action: z.enum(["login", "signup", "reset"]).default("login"),
  })
  .strict();

function clientIp(request: Request): string {
  const xf = request.headers.get("x-forwarded-for");
  if (xf) return xf.split(",")[0]?.trim() || "unknown";
  return request.headers.get("cf-connecting-ip") || "unknown";
}

function hashId(value: string): string {
  return createHash("sha256").update(value.toLowerCase()).digest("hex").slice(0, 32);
}

export const Route = createFileRoute("/api/auth/precheck")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const json = await request.json().catch(() => null);
        const parsed = BodySchema.safeParse(json);
        if (!parsed.success) {
          return Response.json({ error: "Invalid request" }, { status: 400 });
        }

        const ip = clientIp(request);
        const emailKey = hashId(parsed.data.email);
        const ipLimit = await rateLimit({
          key: `auth:ip:${parsed.data.action}:${hashId(ip)}`,
          limit: 20,
          windowSec: 15 * 60,
          authRoute: true,
        });
        if (!ipLimit.success) {
          return Response.json(
            { error: "Too many attempts. Try again later." },
            { status: 429, headers: { "Retry-After": "900" } },
          );
        }

        const acctLimit = await rateLimit({
          key: `auth:acct:${parsed.data.action}:${emailKey}`,
          limit: 5,
          windowSec: 15 * 60,
          authRoute: true,
        });
        if (!acctLimit.success) {
          return Response.json(
            { error: "Too many attempts. Try again later." },
            { status: 429, headers: { "Retry-After": "900" } },
          );
        }

        return Response.json({ ok: true, remaining: Math.min(ipLimit.remaining, acctLimit.remaining) });
      },
    },
  },
});
