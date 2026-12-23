import { createServerFn } from "@tanstack/react-start";
import { writeAuditLog } from "@/lib/ops";

const AUTH_AUDIT_ACTIONS = [
  "auth.login_failure",
  "auth.login_denied_role",
  "auth.login_success",
] as const;

type AuthAuditAction = (typeof AUTH_AUDIT_ACTIONS)[number];

function isAuthAuditAction(value: string): value is AuthAuditAction {
  return (AUTH_AUDIT_ACTIONS as readonly string[]).includes(value);
}

/** Server-only auth audit writer. The login page must never import db/ops directly. */
export const recordAuthAudit = createServerFn({ method: "POST" })
  .validator(
    (data: {
      action: string;
      actorId?: string | null;
      entityId?: string | null;
      reason?: string | null;
    }) => data,
  )
  .handler(async ({ data }) => {
    if (!isAuthAuditAction(data.action)) {
      throw new Error("Unsupported auth audit action.");
    }

    if (data.action === "auth.login_success") {
      const { requireSession } = await import("@/lib/authorize");
      const session = await requireSession();
      if (data.actorId && data.actorId !== session.userId) {
        throw new Error("Unauthorized.");
      }
      await writeAuditLog({
        actorId: session.userId,
        action: data.action,
        entity: "auth",
        entityId: session.userId,
      });
      return { ok: true as const };
    }

    await writeAuditLog({
      actorId: data.actorId ?? null,
      action: data.action,
      entity: "auth",
      entityId: data.entityId ?? null,
      diff: data.reason ? { reason: data.reason } : null,
    });
    return { ok: true as const };
  });
