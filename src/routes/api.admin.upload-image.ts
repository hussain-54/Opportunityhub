import { createFileRoute } from "@tanstack/react-router";
import { AuthzError, requirePermission } from "@/lib/authorize";
import { uploadImage } from "@/lib/admin-utils";

/**
 * POST /api/admin/upload-image (multipart)
 * Admin + session MFA required. Never trusts client identity fields.
 */
export const Route = createFileRoute("/api/admin/upload-image")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const session = await requirePermission("media.upload", "*", request);
          const form = await request.formData();
          const file = form.get("file");
          if (!(file instanceof File)) {
            return Response.json({ error: "file required" }, { status: 400 });
          }
          const alt = form.get("alt");
          const uploaded = await uploadImage(file, {
            alt: typeof alt === "string" ? alt : undefined,
            userId: session.userId,
          });
          // `ref` is the durable DB value (r2:key); `url` is a short-lived signed preview.
          return Response.json({
            ok: true,
            key: uploaded.key,
            ref: uploaded.ref,
            url: uploaded.url,
          });
        } catch (err) {
          if (err instanceof AuthzError) {
            return Response.json({ error: err.message, code: err.code }, { status: err.status });
          }
          const message = err instanceof Error ? err.message : "Upload failed";
          // Do not leak stack / SQL
          return Response.json({ error: message }, { status: 400 });
        }
      },
    },
  },
});
