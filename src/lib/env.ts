import { z } from "zod/v3";
import { AdminBasePathSchema, isBuildTime } from "@/lib/admin-path";

const ServerEnvSchema = z.object({
  DATABASE_URL: z.string().min(1).optional(),
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  BETTER_AUTH_URL: z.string().url().optional(),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  CRON_SECRET: z.string().min(16).optional(),
  CRON_SECRET_PREVIOUS: z.string().min(16).optional(),
  ADMIN_BASE_PATH: AdminBasePathSchema.optional(),
  BOOTSTRAP_ADMIN_EMAIL: z.string().email().optional(),
  ALLOW_FIRST_USER_BOOTSTRAP: z
    .enum(["true", "false"])
    .optional()
    .default("false"),
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(8).optional(),
  RESEND_API_KEY: z.string().optional(),
  TURNSTILE_SECRET_KEY: z.string().optional(),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

let cached: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = ServerEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid server env: ${parsed.error.message}`);
  }
  cached = parsed.data;
  return cached;
}

/** Production boot checks (does not abort public SSR for missing optional keys). */
export function assertProductionSecurityEnv(opts?: { requireRedis?: boolean }) {
  if (isBuildTime()) return;
  if (process.env.NODE_ENV !== "production") return;

  if (!process.env.DATABASE_URL) {
    console.error("[security] DATABASE_URL missing — database features will fail.");
  }
  if (!(process.env.BETTER_AUTH_SECRET || "").trim()) {
    console.error("[security] BETTER_AUTH_SECRET missing — auth will fail.");
  }

  const env = getServerEnv();
  if (opts?.requireRedis) {
    if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
      throw new Error(
        "UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required in production",
      );
    }
  }
}

export function assertDevAdminPathIfSet() {
  const raw = process.env.ADMIN_BASE_PATH;
  if (!raw?.trim()) return;
  AdminBasePathSchema.parse(raw.trim());
}
