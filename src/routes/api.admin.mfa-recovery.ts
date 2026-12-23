import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v3";
import { AuthzError, requirePermission } from "@/lib/authorize";
import { getSql } from "@/lib/db";

const BodySchema = z
  .object({
    hashes: z.array(z.string().regex(/^[a-f0-9]{64}$/i)).length(10),
  })
  .strict();

export const Route = createFileRoute("/api/admin/mfa-recovery")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let session;
        try {
          session = await requirePermission("blog.access", "*", request);
        } catch (err) {
          if (err instanceof AuthzError) {
            return Response.json({ error: err.message, code: err.code }, { status: err.status });
          }
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        const json = await request.json().catch(() => null);
        const parsed = BodySchema.safeParse(json);
        if (!parsed.success) {
          return Response.json({ error: "Invalid payload" }, { status: 400 });
        }

        try {
          const sql = getSql();
          await sql`delete from mfa_recovery_codes where user_id = ${session.userId}`;
          for (const codeHash of parsed.data.hashes) {
            await sql`
              insert into mfa_recovery_codes (user_id, code_hash)
              values (${session.userId}, ${codeHash})
            `;
          }
        } catch {
          return Response.json({ error: "Failed to store codes" }, { status: 500 });
        }

        return Response.json({ ok: true });
      },
    },
  },
});
