import { getSql } from "@/lib/db";
import { sendResendEmail, buildUnsubscribeUrl } from "@/lib/resend";
import { getSiteUrl } from "@/lib/site-url";

export type CronResult = {
  published: number;
  archived: number;
  newslettersSent: number;
  errors: string[];
};

type OppRow = {
  id: string;
  slug: string;
  title?: string;
  deadline?: string | null;
  excerpt?: string | null;
};
type NewsletterRow = {
  id: string;
  subject: string;
  content_html: string;
};
type SiteSettingRow = { value: unknown };

export async function runPublishCron(): Promise<CronResult> {
  const sql = getSql();
  const errors: string[] = [];
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);

  let published = 0;
  try {
    const scheduled = (await sql`
      select id, slug, title
      from opportunities
      where status = 'scheduled'
        and scheduled_for <= ${nowIso}::timestamptz
    `) as OppRow[];

    for (const row of scheduled) {
      try {
        await sql`
          update opportunities
          set status = 'published',
              published = true,
              published_at = ${nowIso}::timestamptz
          where id = ${row.id}::uuid
        `;
        published += 1;
      } catch (err) {
        errors.push(`publish ${row.slug}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  } catch (err) {
    errors.push(`schedule query: ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    const scheduledPosts = (await sql`
      select id, slug
      from blog_posts
      where status = 'scheduled'
        and scheduled_for <= ${nowIso}::timestamptz
    `) as { id: string; slug: string }[];
    for (const row of scheduledPosts) {
      try {
        await sql`
          update blog_posts
          set status = 'published',
              published = true,
              published_at = ${nowIso}::timestamptz,
              scheduled_for = null,
              updated_at = now()
          where id = ${row.id}::uuid
        `;
        published += 1;
      } catch (err) {
        errors.push(`blog publish ${row.slug}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  } catch (err) {
    errors.push(`blog schedule query: ${err instanceof Error ? err.message : String(err)}`);
  }

  let archived = 0;
  try {
    const expired = (await sql`
      select id, slug
      from opportunities
      where published = true
        and deadline_is_rolling = false
        and deadline is not null
        and deadline < ${today}::date
        and status <> 'archived'
    `) as OppRow[];

    for (const row of expired) {
      try {
        await sql`
          update opportunities
          set status = 'archived',
              published = false
          where id = ${row.id}::uuid
        `;
        archived += 1;
      } catch (err) {
        errors.push(`archive ${row.slug}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  } catch (err) {
    errors.push(`expiry query: ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    await sql`
      update opportunities
      set published = false
      where published = true
        and status <> 'published'
    `;
  } catch (err) {
    errors.push(`hide unpublished: ${err instanceof Error ? err.message : String(err)}`);
  }

  let newslettersSent = 0;
  try {
    const dueNewsletters = (await sql`
      select id, subject, content_html
      from newsletters
      where status = 'scheduled'
        and scheduled_for <= ${nowIso}::timestamptz
      limit 3
    `) as NewsletterRow[];

    for (const campaign of dueNewsletters) {
      await sql`update newsletters set status = 'sending' where id = ${campaign.id}::uuid`;

      let emails: { email: string; unsubscribe_token?: string | null }[] = [];
      try {
        emails = (await sql`
          select email, unsubscribe_token from newsletter_subscribers
          where coalesce(status, 'confirmed') = 'confirmed'
            and unsubscribed_at is null
        `) as { email: string; unsubscribe_token?: string | null }[];
        emails = emails.filter((s) => s.email);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push(`subscribers: ${message}`);
        await sql`
          update newsletters
          set status = 'failed', error_message = ${message}
          where id = ${campaign.id}::uuid
        `;
        continue;
      }

      let newsletterFrom: string | undefined;
      try {
        const siteRows = (await sql`
          select value from site_settings where key = 'site' limit 1
        `) as SiteSettingRow[];
        const value = siteRows[0]?.value;
        if (
          value &&
          typeof value === "object" &&
          typeof (value as { newsletter_from?: unknown }).newsletter_from === "string"
        ) {
          newsletterFrom = (value as { newsletter_from: string }).newsletter_from;
        }
      } catch {
        /* optional setting */
      }

      let sentCount = 0;
      for (const sub of emails) {
        const email = sub.email;
        const unsub = sub.unsubscribe_token
          ? `${buildUnsubscribeUrl(email)}&token=${encodeURIComponent(sub.unsubscribe_token)}`
          : buildUnsubscribeUrl(email);
        const html = `${campaign.content_html}<hr/><p style="font-size:12px;color:#666"><a href="${unsub}">Unsubscribe</a></p>`;
        const result = await sendResendEmail({
          to: email,
          subject: campaign.subject,
          html,
          from: newsletterFrom,
        });
        if (result.error) {
          errors.push(`send ${email}: ${result.error}`);
          // Don't fail entire campaign on one email if Resend not configured for all
          if (result.error.includes("RESEND_API_KEY")) break;
        } else {
          sentCount += 1;
        }
      }

      if (sentCount > 0 || emails.length === 0) {
        await sql`
          update newsletters
          set status = 'sent',
              sent_at = ${nowIso}::timestamptz,
              recipient_count = ${sentCount},
              error_message = null
          where id = ${campaign.id}::uuid
        `;
        newslettersSent += 1;
      } else {
        const failMsg = errors.slice(-1)[0] || "No emails sent";
        await sql`
          update newsletters
          set status = 'failed',
              error_message = ${failMsg}
          where id = ${campaign.id}::uuid
        `;
      }
    }
  } catch (err) {
    errors.push(`newsletter query: ${err instanceof Error ? err.message : String(err)}`);
  }

  // Auto-draft weekly digest if none scheduled and env flag set
  if (process.env.CRON_AUTO_DIGEST === "1") {
    try {
      const site = getSiteUrl();
      const closing = (await sql`
        select title, slug, deadline, excerpt
        from opportunities
        where published = true
          and status = 'published'
          and deadline_is_rolling = false
          and deadline >= ${today}::date
        order by deadline asc
        limit 8
      `) as OppRow[];

      if (closing.length) {
        const items = closing
          .map(
            (o) =>
              `<li><a href="${site}/opportunity/${o.slug}">${escapeHtml(o.title ?? "")}</a> — deadline ${o.deadline}</li>`,
          )
          .join("");
        const subject = `FutureBridge weekly digest — ${today}`;
        const existing = (await sql`
          select id from newsletters where subject = ${subject} limit 1
        `) as { id: string }[];
        if (!existing.length) {
          await sql`
            insert into newsletters (subject, preview_text, content_html, status)
            values (
              ${subject},
              ${"Closing soon opportunities this week"},
              ${`<h1>Closing soon</h1><ul>${items}</ul>`},
              'draft'
            )
          `;
        }
      }
    } catch (err) {
      errors.push(`digest: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return { published, archived, newslettersSent, errors };
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
