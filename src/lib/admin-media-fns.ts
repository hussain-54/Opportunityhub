import { createServerFn } from "@tanstack/react-start";
import { requirePermission } from "@/lib/authorize";
import { isR2Configured } from "@/lib/r2";
import { isR2MediaRef, resolveStoredMediaUrl } from "@/lib/media-url";

export const signAdminMediaUrl = createServerFn({ method: "GET" })
  .validator((data: { ref: string }) => data)
  .handler(async ({ data }) => {
    await requirePermission("media.upload");
    const ref = String(data.ref ?? "").trim();
    if (!ref) return { url: null as string | null, configured: isR2Configured() };
    if (isR2MediaRef(ref) && !isR2Configured()) {
      return { url: null as string | null, configured: false };
    }
    return { url: await resolveStoredMediaUrl(ref), configured: isR2Configured() };
  });
