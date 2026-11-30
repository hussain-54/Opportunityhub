import { z } from "zod/v3";
import {
  AdminBasePathSchema,
  assertAdminPathEnvForProduction,
  isBuildTime,
} from "@/lib/admin-path";

const ServerEnvSchema = z.object({
  SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  VITE_SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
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

/** Call at boot / build in production (Phase A: admin path; Phase B adds Redis). */
export function assertProductionSecurityEnv(opts?: { requireRedis?: boolean }) {
  if (isBuildTime()) {
    assertAdminPathEnvForProduction();
    return;
  }
  assertAdminPathEnvForProduction();
  if (process.env.NODE_ENV !== "production") return;

  const env = getServerEnv();
  if (!env.ADMIN_BASE_PATH) {
    throw new Error("ADMIN_BASE_PATH is required in production");
  }
  // Phase B sets requireRedis: true (production hard dependency)
  if (opts?.requireRedis) {
    if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
      throw new Error(
        "UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required in production",
      );
    }
  }
}

/** Dev-friendly: require admin path when set; allow missing Redis outside production. */
export function assertDevAdminPathIfSet() {
  const raw = process.env.ADMIN_BASE_PATH;
  if (!raw?.trim()) {
    if (process.env.NODE_ENV === "production" && !isBuildTime()) {
      throw new Error("ADMIN_BASE_PATH is required in production");
    }
    return;
  }
  AdminBasePathSchema.parse(raw.trim());
}
