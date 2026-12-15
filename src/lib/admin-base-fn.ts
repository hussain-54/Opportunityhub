import { createServerFn } from "@tanstack/react-start";
import { PUBLIC_ADMIN_SEGMENT } from "@/lib/admin-path";

/**
 * RPC-safe public admin base segment for loaders/components.
 * Always returns the conventional "admin" segment (browser URLs under /admin).
 * Must NOT live in a `*.server.*` module — createServerFn needs a client stub.
 */
export const fetchAdminBasePath = createServerFn({ method: "GET" }).handler(async () => {
  return PUBLIC_ADMIN_SEGMENT;
});
