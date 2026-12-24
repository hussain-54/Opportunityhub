import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/session.server";
import {
  contactMessageSchema,
  newsletterSubscribeSchema,
  reportSchema,
  safeParseEmail,
} from "@/lib/validators";
import { trackEvent } from "@/lib/track-event";

function pgCode(err: unknown): string | undefined {
  return (err as { code?: string } | null)?.code;
}

async function opportunityIdBySlug(slug: string): Promise<string | null> {
  const sql = getSql();
  const rows = await sql`
    select id from opportunities where slug = ${slug} limit 1
  `;
  return rows[0]?.id ? String(rows[0].id) : null;
}

export const subscribeNewsletter = createServerFn({ method: "POST" })
  .validator((data: { email: string; firstName?: string | null; source?: string; consent?: boolean }) => data)
  .handler(async ({ data }) => {
    const parsed = newsletterSubscribeSchema.safeParse({
      email: data.email,
      firstName: data.firstName,
      source: data.source,
      consent: data.consent,
    });
    if (!parsed.success) {
      return { ok: false as const, error: "Please enter a valid email address." };
    }
    if (parsed.data.consent !== true) {
      return { ok: false as const, error: "Please confirm you want to receive the briefing." };
    }
    const { email, firstName, source } = parsed.data;
    const { randomBytes } = await import("node:crypto");
    const confirmToken = randomBytes(24).toString("hex");
    const unsubscribeToken = randomBytes(24).toString("hex");
    try {
      const sql = getSql();
      const existing = await sql`
        select id, status from newsletter_subscribers where lower(email) = ${email} limit 1
      `;
      if (existing[0]) {
        const status = String(existing[0].status ?? "confirmed");
        if (status === "confirmed") return { ok: true as const, already: true, pending: false };
        await sql`
          update newsletter_subscribers
          set first_name = coalesce(${firstName ?? null}, first_name),
              source = ${source ?? "site"},
              status = 'pending',
              consent_at = now(),
              confirm_token = ${confirmToken},
              unsubscribe_token = coalesce(unsubscribe_token, ${unsubscribeToken}),
              unsubscribed_at = null
          where id = ${String(existing[0].id)}::uuid
        `;
      } else {
        await sql`
          insert into newsletter_subscribers (
            email, first_name, source, status, consent_at, confirm_token, unsubscribe_token
          ) values (
            ${email}, ${firstName ?? null}, ${source ?? "site"}, 'pending', now(),
            ${confirmToken}, ${unsubscribeToken}
          )
        `;
      }

      const { sendResendEmail } = await import("@/lib/resend");
      const { getSiteUrl } = await import("@/lib/site-url");
      const confirmUrl = `${getSiteUrl()}/subscribe/confirm?token=${confirmToken}`;
      const mail = await sendResendEmail({
        to: email,
        subject: "Confirm your FutureBridge briefing",
        html: `<p>Please confirm your FutureBridge newsletter subscription.</p><p><a href="${confirmUrl}">Confirm subscription</a></p>`,
      });
      if (mail.error) {
        return {
          ok: true as const,
          already: false,
          pending: true,
          deliveryUnavailable: true,
        };
      }
      return { ok: true as const, already: false, pending: true, deliveryUnavailable: false };
    } catch (err) {
      if (pgCode(err) === "23505") {
        return { ok: true as const, already: true, pending: false };
      }
      console.error("[newsletter] subscribe failed", err);
      return { ok: false as const, error: "Couldn't subscribe right now. Please try again." };
    }
  });

export const confirmNewsletter = createServerFn({ method: "POST" })
  .validator((data: { token: string }) => data)
  .handler(async ({ data }) => {
    const token = data.token.trim();
    if (!token) return { ok: false as const };
    try {
      const sql = getSql();
      const rows = await sql`
        update newsletter_subscribers
        set status = 'confirmed',
            confirmed_at = now(),
            confirm_token = null
        where confirm_token = ${token}
        returning id
      `;
      return { ok: rows.length > 0 };
    } catch (err) {
      console.error("[newsletter] confirm failed", err);
      return { ok: false as const };
    }
  });

export const unsubscribeNewsletter = createServerFn({ method: "POST" })
  .validator((data: { email?: string; token?: string }) => data)
  .handler(async ({ data }) => {
    const email = data.email ? safeParseEmail(data.email) : null;
    const token = data.token?.trim() || null;
    if (!email && !token) {
      return { ok: false as const, error: "Enter a valid email address." };
    }
    try {
      const sql = getSql();
      const rows = token
        ? await sql`
            update newsletter_subscribers
            set status = 'unsubscribed', unsubscribed_at = now()
            where unsubscribe_token = ${token}
            returning id
          `
        : await sql`
            update newsletter_subscribers
            set status = 'unsubscribed', unsubscribed_at = now()
            where lower(email) = ${email}
            returning id
          `;
      return { ok: true as const, removed: rows.length > 0 };
    } catch (err) {
      console.error("[newsletter] unsubscribe failed", err);
      return { ok: false as const, error: "Could not unsubscribe right now." };
    }
  });

export const submitContactMessage = createServerFn({ method: "POST" })
  .validator((data: {
    name: string;
    email: string;
    subject?: string | null;
    message: string;
  }) => data)
  .handler(async ({ data }) => {
    const parsed = contactMessageSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false as const, error: "Name, email, and message are required." };
    }
    try {
      const sql = getSql();
      await sql`
        insert into contact_messages (name, email, subject, message, status)
        values (
          ${parsed.data.name},
          ${parsed.data.email},
          ${parsed.data.subject ?? null},
          ${parsed.data.message},
          'open'
        )
      `;
      return { ok: true as const };
    } catch (err) {
      console.error("[contact] insert failed", err);
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "Could not send message.",
      };
    }
  });

export const submitOpportunitySuggestion = createServerFn({ method: "POST" })
  .validator((data: {
    title: string;
    organization: string;
    category_slug?: string | null;
    country?: string | null;
    deadline?: string | null;
    funding?: string | null;
    official_url?: string | null;
    summary: string;
    submitter_email: string;
  }) => data)
  .handler(async ({ data }) => {
    const title = data.title.trim();
    const organization = data.organization.trim();
    const summary = data.summary.trim();
    const submitter_email = safeParseEmail(data.submitter_email);
    if (title.length < 3 || organization.length < 2 || summary.length < 20) {
      return { ok: false as const, error: "Please complete all required fields with enough detail." };
    }
    if (!submitter_email) {
      return { ok: false as const, error: "Please enter a valid contact email." };
    }
    try {
      const sql = getSql();
      await sql`
        insert into opportunity_submissions (
          title, organization, category_slug, country, deadline,
          funding, official_url, summary, submitter_email
        )
        values (
          ${title},
          ${organization},
          ${data.category_slug?.trim() || null},
          ${data.country?.trim() || null},
          ${data.deadline?.trim() || null},
          ${data.funding?.trim() || null},
          ${data.official_url?.trim() || null},
          ${summary},
          ${submitter_email}
        )
      `;
      return { ok: true as const };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (/relation .* does not exist/i.test(message) || pgCode(err) === "42P01") {
        return {
          ok: false as const,
          error:
            "Submission storage is not set up on this database yet. Apply the app schema migrations, then try again.",
        };
      }
      console.error("[submit] insert failed", err);
      return { ok: false as const, error: message || "Submission failed. Please try again later." };
    }
  });

export const submitListingReport = createServerFn({ method: "POST" })
  .validator((data: { slug: string; reason: string; details?: string | null }) => data)
  .handler(async ({ data }) => {
    const parsed = reportSchema.safeParse({
      reason: data.reason,
      details: data.details,
    });
    if (!parsed.success) {
      return { ok: false as const, error: "Please describe the issue." };
    }
    try {
      const session = await getSessionFromRequest();
      const opportunityId = await opportunityIdBySlug(data.slug.trim());
      const sql = getSql();
      await sql`
        insert into reports (
          opportunity_id, reporter_id, reporter_email, reason, details, status
        )
        values (
          ${opportunityId},
          ${session?.userId ?? null},
          ${session?.email ?? null},
          ${parsed.data.reason},
          ${parsed.data.details ?? null},
          'open'
        )
      `;
      return { ok: true as const };
    } catch (err) {
      console.error("[report] insert failed", err);
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "Could not send report.",
      };
    }
  });

export const trackOpportunityEvent = createServerFn({ method: "POST" })
  .validator((data: {
    slug: string;
    type: string;
    meta?: Record<string, unknown> | null;
  }) => data)
  .handler(async ({ data }) => {
    const opportunityId = await opportunityIdBySlug(data.slug.trim()).catch(() => null);
    await trackEvent({
      type: data.type,
      entity: "opportunity",
      entityId: opportunityId,
      meta: data.meta ?? null,
    });
    return { ok: true as const };
  });

export const listMediaLibrary = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { requirePermission } = await import("@/lib/authorize");
    const { isAdminRole } = await import("@/lib/roles");
    const session = await requirePermission("media.upload");
    const sql = getSql();
    const admin = isAdminRole(session.role) || session.role === "editor";
    const rows = await sql`
      select id, url, alt_text, created_at
      from media
      where (${admin} = true or uploaded_by = ${session.userId})
      order by created_at desc
      limit 48
    `;
    return {
      ok: true as const,
      rows: rows.map((r) => ({
        id: String(r.id),
        url: String(r.url),
        alt_text: r.alt_text == null ? null : String(r.alt_text),
        created_at: String(r.created_at),
      })),
    };
  } catch (err) {
    console.error("[media] list failed", err);
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Could not load media.",
      rows: [] as { id: string; url: string; alt_text: string | null; created_at: string }[],
    };
  }
});

export const fetchCloudBookmarkState = createServerFn({ method: "GET" })
  .validator((data: { slug: string }) => data)
  .handler(async ({ data }) => {
    const session = await getSessionFromRequest();
    if (!session) return { saved: false, authenticated: false };
    try {
      const sql = getSql();
      const rows = await sql`
        select 1
        from bookmarks b
        join opportunities o on o.id = b.opportunity_id
        where b.user_id = ${session.userId}
          and o.slug = ${data.slug}
        limit 1
      `;
      return { saved: rows.length > 0, authenticated: true };
    } catch {
      return { saved: false, authenticated: true };
    }
  });

export const fetchCloudSavedSlugs = createServerFn({ method: "GET" }).handler(async () => {
  const session = await getSessionFromRequest();
  if (!session) return [] as string[];
  try {
    const sql = getSql();
    const rows = await sql`
      select o.slug
      from bookmarks b
      join opportunities o on o.id = b.opportunity_id
      where b.user_id = ${session.userId}
    `;
    return rows.map((r) => String(r.slug)).filter(Boolean);
  } catch {
    return [] as string[];
  }
});

export const toggleBookmarkBySlug = createServerFn({ method: "POST" })
  .validator((data: { slug: string }) => data)
  .handler(async ({ data }) => {
    const session = await getSessionFromRequest();
    if (!session) {
      return { ok: false as const, error: "Sign in to save to your list.", cloud: false as const };
    }
    const opportunityId = await opportunityIdBySlug(data.slug.trim());
    if (!opportunityId) {
      return { ok: false as const, error: "Opportunity not found.", cloud: false as const };
    }
    const sql = getSql();
    const existing = await sql`
      select opportunity_id
      from bookmarks
      where user_id = ${session.userId}
        and opportunity_id = ${opportunityId}
      limit 1
    `;
    if (existing.length > 0) {
      await sql`
        delete from bookmarks
        where user_id = ${session.userId}
          and opportunity_id = ${opportunityId}
      `;
      return { ok: true as const, saved: false, cloud: true as const };
    }
    await sql`
      insert into bookmarks (user_id, opportunity_id)
      values (${session.userId}, ${opportunityId})
    `;
    return { ok: true as const, saved: true, cloud: true as const };
  });

export const syncLocalBookmarks = createServerFn({ method: "POST" })
  .validator((data: { slugs: string[] }) => data)
  .handler(async ({ data }) => {
    const session = await getSessionFromRequest();
    if (!session) return { ok: true as const, synced: 0 };
    const slugs = [...new Set(data.slugs.filter((s) => typeof s === "string" && s.trim()))];
    if (!slugs.length) return { ok: true as const, synced: 0 };
    try {
      const sql = getSql();
      const rows = await sql`
        select id, slug
        from opportunities
        where slug = any(${slugs})
      `;
      const cloudRows = await sql`
        select o.slug
        from bookmarks b
        join opportunities o on o.id = b.opportunity_id
        where b.user_id = ${session.userId}
      `;
      const cloud = new Set(cloudRows.map((r) => String(r.slug)));
      let synced = 0;
      for (const row of rows) {
        const slug = String(row.slug);
        const id = String(row.id);
        if (cloud.has(slug)) continue;
        await sql`
          insert into bookmarks (user_id, opportunity_id)
          values (${session.userId}, ${id})
          on conflict (user_id, opportunity_id) do nothing
        `;
        synced += 1;
      }
      return { ok: true as const, synced };
    } catch {
      return { ok: false as const, synced: 0 };
    }
  });
