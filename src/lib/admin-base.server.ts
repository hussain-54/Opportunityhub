import { createServerFn } from "@tanstack/react-start";
import { resolveAdminBasePath } from "@/lib/admin-path";

/** Server-only: public admin base segment for link building (never in static client env). */
export const fetchAdminBasePath = createServerFn({ method: "GET" }).handler(async () => {
  return resolveAdminBasePath();
});
