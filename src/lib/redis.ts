import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

type MemoryBucket = { timestamps: number[] };
const memoryStore = new Map<string, MemoryBucket>();

function memoryLimit(key: string, limit: number, windowMs: number): { success: boolean; remaining: number } {
  const now = Date.now();
  const bucket = memoryStore.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);
  if (bucket.timestamps.length >= limit) {
    memoryStore.set(key, bucket);
    return { success: false, remaining: 0 };
  }
  bucket.timestamps.push(now);
  memoryStore.set(key, bucket);
  return { success: true, remaining: Math.max(0, limit - bucket.timestamps.length) };
}

export function getRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

/** Production hard dependency: throw if Redis env missing when NODE_ENV=production. */
export function assertRedisInProduction() {
  if (process.env.NODE_ENV !== "production") return;
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    throw new Error(
      "UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required in production",
    );
  }
}

export type RateLimitResult = {
  success: boolean;
  remaining: number;
  /** When Redis is required and unavailable */
  failClosed?: boolean;
};

/**
 * Sliding-window rate limit.
 * Auth routes: fail closed if Redis down in production.
 * Dev: in-memory fallback when NODE_ENV !== production.
 */
export async function rateLimit(opts: {
  key: string;
  limit: number;
  windowSec: number;
  /** If true, Redis outage denies the request in production */
  authRoute?: boolean;
}): Promise<RateLimitResult> {
  const redis = getRedis();
  const windowMs = opts.windowSec * 1000;

  if (!redis) {
    // Dev always; production only while Redis not yet configured (Phase A → B)
    if (process.env.NODE_ENV !== "production" || process.env.REQUIRE_UPSTASH !== "true") {
      return memoryLimit(opts.key, opts.limit, windowMs);
    }
    if (opts.authRoute) {
      return { success: false, remaining: 0, failClosed: true };
    }
    return { success: false, remaining: 0, failClosed: true };
  }

  try {
    const limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(opts.limit, `${opts.windowSec} s`),
      prefix: "fb",
    });
    const result = await limiter.limit(opts.key);
    return { success: result.success, remaining: result.remaining };
  } catch {
    if (opts.authRoute || process.env.NODE_ENV === "production") {
      return { success: false, remaining: 0, failClosed: true };
    }
    return memoryLimit(opts.key, opts.limit, windowMs);
  }
}

/** Simple circuit breaker state in Redis (or memory in dev). */
export async function withCircuitBreaker<T>(
  name: string,
  fn: () => Promise<T>,
  opts?: { failureThreshold?: number; coolDownSec?: number },
): Promise<T> {
  const threshold = opts?.failureThreshold ?? 5;
  const coolDownSec = opts?.coolDownSec ?? 60;
  const redis = getRedis();
  const openKey = `cb:open:${name}`;
  const failKey = `cb:fail:${name}`;

  if (redis) {
    const open = await redis.get<string>(openKey);
    if (open) {
      throw new Error(`${name} temporarily unavailable`);
    }
  }

  try {
    const value = await fn();
    if (redis) await redis.del(failKey);
    return value;
  } catch (err) {
    if (redis) {
      const failures = (await redis.incr(failKey)) as number;
      if (failures === 1) await redis.expire(failKey, coolDownSec * 5);
      if (failures >= threshold) {
        await redis.set(openKey, "1", { ex: coolDownSec });
      }
    }
    throw err;
  }
}
