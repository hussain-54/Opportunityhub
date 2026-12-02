import { createServerFn } from "@tanstack/react-start";
import { resolveAdminBasePath, tryGetAdminBasePath, isBuildTime } from "@/lib/admin-path";

/**
 * RPC-safe admin base path for loaders/components.
 * Must NOT live in a `*.server.*` module — createServerFn needs a client stub,
 * and TanStack Start import-protection blocks `*.server.*` in the client graph.
 *
 * Production without ADMIN_BASE_PATH returns "" (admin UI cannot open a secret path).
 * Never falls back to the predictable DEV path on live traffic.
 */
export const fetchAdminBasePath = createServerFn({ method: "GET" }).handler(async () => {
  const fromEnv = tryGetAdminBasePath();
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV !== "production" || isBuildTime()) {
    return resolveAdminBasePath();
  }
  return "";
});
