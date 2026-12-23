import { createFileRoute } from "@tanstack/react-router";
import { dbHealth } from "@/lib/db";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const databaseUrl = Boolean((process.env.DATABASE_URL || "").trim());
        const warnings: string[] = [];
        if (!databaseUrl) warnings.push("missing_database_url");

        const health = databaseUrl ? await dbHealth() : { ok: false as const };
        if (databaseUrl && !health.ok) warnings.push("database_unreachable");

        // Conventional /admin is always available at the routing layer; authz is separate.
        const ok = health.ok;
        const host = ((process.env.DATABASE_URL || "").match(/@([^/?]+)/) || [])[1] || "";
        const neonBranchHint = host.includes("ep-tiny-pine-bd8czjbe")
          ? "preview"
          : host.includes("ep-dry-meadow")
            ? "production"
            : host
              ? "other"
              : null;

        return Response.json(
          {
            ok,
            warnings,
            boot: {
              conventionalAdmin: true,
              adminBasePath: true,
              databaseUrl,
              database: health.ok,
              neonBranchHint,
              nodeEnv: process.env.NODE_ENV ?? null,
              vercel: process.env.VERCEL === "1",
              vercelEnv: process.env.VERCEL_ENV ?? null,
              hasVercelUrl: Boolean(process.env.VERCEL_URL),
              previewPasswordOnlyPolicy:
                (process.env.VERCEL_ENV || "").trim() === "preview" &&
                (process.env.PREVIEW_ADMIN_PASSWORD_ONLY || "").trim().toLowerCase() === "true",
              productionPasswordOnlyPolicy:
                (process.env.VERCEL_ENV || "").trim() === "production" &&
                (process.env.PRODUCTION_ADMIN_PASSWORD_ONLY || "").trim().toLowerCase() === "true",
            },
          },
          { status: ok ? 200 : 503 },
        );
      },
    },
  },
});
