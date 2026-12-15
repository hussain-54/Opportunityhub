import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { requireAdminFromRequest } from "@/lib/require-admin-request";
import { sendResendEmail } from "@/lib/resend";
import { loadSiteSettings } from "@/lib/site-settings";

export const Route = createFileRoute("/api/newsletters/test-send")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await requireAdminFromRequest(request, { action: "settings.write" });
        if (auth instanceof Response) return auth;

        let body: { to?: string; subject?: string; html?: string };
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "Invalid JSON body" }, { status: 400 });
        }

        const to = (body.to || "").trim().toLowerCase();
        const subject = (body.subject || "").trim();
        const html = body.html || "";
        if (!to || !subject) {
          return Response.json({ error: "to and subject are required" }, { status: 400 });
        }

        const settings = await loadSiteSettings();
        const from = settings.newsletter_from || undefined;

        const result = await sendResendEmail({
          to,
          subject: `[Test] ${subject}`,
          html: html || "<p>Empty newsletter body.</p>",
          from,
        });

        if (result.error) {
          return Response.json({ error: result.error }, { status: 502 });
        }
        return Response.json({ ok: true, id: result.id });
      },
    },
  },
});
