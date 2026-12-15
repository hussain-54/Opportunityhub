import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v3";
import { getSql } from "@/lib/db";
import { isAdminRole } from "@/lib/roles";
import { getSessionFromRequest } from "@/lib/session";

const BodySchema = z
  .object({
    hashes: z.array(z.string().regex(/^[a-f0-9]{64}$/i)).length(10),
  })
  .strict();

export const Route = createFileRoute("/api/admin/mfa-recovery")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const session = await getSessionFromRequest(request);
        if (!session?.userId) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        if (!isAdminRole(session.role)) {
          return Response.json({ error: "Forbidden" }, { status: 403 });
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
        } catch (err) {
          const message = err instanceof Error ? err.message : "Failed to store codes";
          return Response.json({ error: message }, { status: 500 });
        }

        return Response.json({ ok: true });
      },
    },
  },
});
