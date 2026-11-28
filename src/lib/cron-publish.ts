import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { getSupabaseEnv } from "@/integrations/supabase/fetch";
import { createSupabaseFetch } from "@/integrations/supabase/fetch";
import { sendResendEmail, buildUnsubscribeUrl } from "@/lib/resend";
import { getSiteUrl } from "@/lib/site-url";

function adminClient() {
  const { url, anonKey } = getSupabaseEnv();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || anonKey;
  if (!url || !key) throw new Error("Supabase env missing for cron");
  return createClient<Database>(url, key, {
    global: { fetch: createSupabaseFetch(key) },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type CronResult = {
  published: number;
  archived: number;
  newslettersSent: number;
  errors: string[];
};

export async function runPublishCron(): Promise<CronResult> {
  const supabase = adminClient();
  const errors: string[] = [];
  const nowIso = new Date().toISOString();

  let published = 0;
  const { data: scheduled, error: schedErr } = await supabase
    .from("opportunities")
    .select("id, slug, title")
    .eq("status", "scheduled")
    .lte("scheduled_for", nowIso);

  if (schedErr) errors.push(`schedule query: ${schedErr.message}`);
  else if (scheduled?.length) {
    for (const row of scheduled) {
      const { error } = await supabase
        .from("opportunities")
        .update({
          status: "published",
          published: true,
          published_at: nowIso,
        })
        .eq("id", row.id);
      if (error) errors.push(`publish ${row.slug}: ${error.message}`);
      else published += 1;
    }
  }

  // Also publish blog posts scheduled via published=false + published_at in future is not a Phase 2 field;
  // keep opportunities-focused.

  let archived = 0;
  const { data: expired, error: expErr } = await supabase
    .from("opportunities")
    .select("id, slug")
    .eq("published", true)
    .eq("deadline_is_rolling", false)
    .not("deadline", "is", null)
    .lt("deadline", nowIso.slice(0, 10))
    .neq("status", "archived");

  if (expErr) errors.push(`expiry query: ${expErr.message}`);
  else if (expired?.length) {
    for (const row of expired) {
      const { error } = await supabase
        .from("opportunities")
        .update({ status: "archived" })
        .eq("id", row.id);
      if (error) errors.push(`archive ${row.slug}: ${error.message}`);
      else archived += 1;
    }
  }

  let newslettersSent = 0;
  const { data: dueNewsletters, error: newsErr } = await supabase
    .from("newsletters")
    .select("*")
    .eq("status", "scheduled")
    .lte("scheduled_for", nowIso)
    .limit(3);

  if (newsErr) errors.push(`newsletter query: ${newsErr.message}`);
  else if (dueNewsletters?.length) {
    for (const campaign of dueNewsletters) {
      await supabase.from("newsletters").update({ status: "sending" }).eq("id", campaign.id);

      const { data: subs, error: subErr } = await supabase
        .from("newsletter_subscribers")
        .select("email")
        .limit(500);

      if (subErr) {
        errors.push(`subscribers: ${subErr.message}`);
        await supabase
          .from("newsletters")
          .update({ status: "failed", error_message: subErr.message })
          .eq("id", campaign.id);
        continue;
      }

      const { data: siteSetting } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "site")
        .maybeSingle();
      const newsletterFrom =
        siteSetting?.value &&
        typeof siteSetting.value === "object" &&
        typeof (siteSetting.value as { newsletter_from?: unknown }).newsletter_from === "string"
          ? (siteSetting.value as { newsletter_from: string }).newsletter_from
          : undefined;

      const emails = (subs ?? []).map((s) => s.email).filter(Boolean);
      let sentCount = 0;
      for (const email of emails) {
        const unsub = buildUnsubscribeUrl(email);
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
        await supabase
          .from("newsletters")
          .update({
            status: "sent",
            sent_at: nowIso,
            recipient_count: sentCount,
            error_message: null,
          })
          .eq("id", campaign.id);
        newslettersSent += 1;
      } else {
        await supabase
          .from("newsletters")
          .update({
            status: "failed",
            error_message: errors.slice(-1)[0] || "No emails sent",
          })
          .eq("id", campaign.id);
      }
    }
  }

  // Auto-draft weekly digest if none scheduled and env flag set
  if (process.env.CRON_AUTO_DIGEST === "1") {
    const site = getSiteUrl();
    const { data: closing } = await supabase
      .from("opportunities")
      .select("title, slug, deadline, excerpt")
      .eq("published", true)
      .eq("deadline_is_rolling", false)
      .gte("deadline", nowIso.slice(0, 10))
      .order("deadline", { ascending: true })
      .limit(8);

    if (closing?.length) {
      const items = closing
        .map(
          (o) =>
            `<li><a href="${site}/opportunity/${o.slug}">${escapeHtml(o.title)}</a> — deadline ${o.deadline}</li>`,
        )
        .join("");
      const subject = `FutureBridge weekly digest — ${new Date().toISOString().slice(0, 10)}`;
      const { data: existing } = await supabase
        .from("newsletters")
        .select("id")
        .eq("subject", subject)
        .maybeSingle();
      if (!existing) {
        await supabase.from("newsletters").insert({
          subject,
          preview_text: "Closing soon opportunities this week",
          content_html: `<h1>Closing soon</h1><ul>${items}</ul>`,
          status: "draft",
        });
      }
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
