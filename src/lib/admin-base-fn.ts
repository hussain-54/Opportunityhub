import { createServerFn } from "@tanstack/react-start";
import { resolveAdminBasePath } from "@/lib/admin-path";

/**
 * RPC-safe admin base path for loaders/components.
 * Must NOT live in a `*.server.*` module — createServerFn needs a client stub,
 * and TanStack Start import-protection blocks `*.server.*` in the client graph.
 */
export const fetchAdminBasePath = createServerFn({ method: "GET" }).handler(async () => {
  return resolveAdminBasePath();
});
