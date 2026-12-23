import { createFileRoute } from "@tanstack/react-router";
import { APIError } from "better-auth/api";
import { z } from "zod/v3";
import { auth } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { writeAuditLog } from "@/lib/ops";
import { isPasswordPwned, validatePasswordShape } from "@/lib/password";
import { isStaffRole } from "@/lib/roles";
import { getSessionFromRequest } from "@/lib/session.server";

const BodySchema = z
  .object({
    currentPassword: z.string().min(1).max(256),
    newPassword: z.string().min(12).max(256),
    confirmPassword: z.string().min(12).max(256),
  })
  .strict();

/**
 * POST /api/admin/change-password
 * Forced first-login password change only.
 * Clears profiles.must_change_password after Better Auth verifies the current password.
 * Never logs password values.
 */
export const Route = createFileRoute("/api/admin/change-password")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const session = await getSessionFromRequest(request);
        if (!session?.userId || !session.email) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        if (!isStaffRole(session.role) || session.suspended) {
          return Response.json({ error: "Forbidden" }, { status: 403 });
        }

        if (!session.mustChangePassword) {
          return Response.json(
            { error: "password_change_not_required", code: "password_change_not_required" },
            { status: 409 },
          );
        }

        const json = await request.json().catch(() => null);
        const parsed = BodySchema.safeParse(json);
        if (!parsed.success) {
          return Response.json({ error: "Invalid payload" }, { status: 400 });
        }

        const { currentPassword, newPassword, confirmPassword } = parsed.data;
        if (newPassword !== confirmPassword) {
          return Response.json({ error: "Passwords do not match." }, { status: 400 });
        }
        if (newPassword === currentPassword) {
          return Response.json(
            { error: "New password must be different from the temporary password." },
            { status: 400 },
          );
        }

        const shape = validatePasswordShape(newPassword);
        if (!shape.ok) {
          return Response.json({ error: shape.error }, { status: 400 });
        }

        try {
          if (await isPasswordPwned(newPassword)) {
            return Response.json(
              { error: "That password appears in a known breach list. Choose another." },
              { status: 400 },
            );
          }
        } catch {
          return Response.json(
            { error: "Could not verify password against breach list. Try again." },
            { status: 503 },
          );
        }

        try {
          await auth.api.changePassword({
            body: { currentPassword, newPassword },
            headers: request.headers,
          });
        } catch (err) {
          if (err instanceof APIError) {
            return Response.json({ error: "Current password is incorrect." }, { status: 400 });
          }
          return Response.json({ error: "Password update failed." }, { status: 500 });
        }

        try {
          const sql = getSql();
          await sql`
            update profiles
            set must_change_password = false, updated_at = now()
            where id = ${session.userId}
          `;
        } catch {
          return Response.json({ error: "Password update failed." }, { status: 500 });
        }

        await writeAuditLog({
          actorId: session.userId,
          action: "auth.password_changed_forced",
          entity: "auth",
          diff: { must_change_password: false, userId: session.userId },
        });

        return Response.json({ ok: true });
      },
    },
  },
});
