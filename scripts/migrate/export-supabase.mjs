#!/usr/bin/env node
/**
 * Export public app tables from Supabase via service role (paginated).
 * Requires: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
 * Does not delete or modify production data.
 */
import { createClient } from "@supabase/supabase-js";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const PAGE = 1000;

const TABLES = [
  "profiles",
  "categories",
  "regions",
  "countries",
  "degree_levels",
  "fields_of_study",
  "organizations",
  "opportunities",
  "opportunity_levels",
  "opportunity_fields",
  "opportunity_countries",
  "opportunity_faqs",
  "blog_posts",
  "pages",
  "newsletter_subscribers",
  "opportunity_submissions",
  "media",
  "bookmarks",
  "reports",
  "ad_slots",
  "partners",
  "site_settings",
  "redirects",
  "audit_logs",
  "newsletters",
  "contact_messages",
  "events",
  "mfa_recovery_codes",
];

const url = (process.env.SUPABASE_URL || "").trim();
const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const outDir = path.resolve("backups/supabase-export");
await mkdir(outDir, { recursive: true });

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function fetchAll(table) {
  const rows = [];
  let from = 0;
  for (;;) {
    const to = from + PAGE - 1;
    const { data, error } = await supabase.from(table).select("*").range(from, to);
    if (error) throw new Error(error.message);
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE) break;
    from += PAGE;
  }
  return rows;
}

const summary = {};
for (const table of TABLES) {
  try {
    const rows = await fetchAll(table);
    summary[table] = { count: rows.length };
    await writeFile(path.join(outDir, `${table}.json`), JSON.stringify(rows, null, 2), "utf8");
    console.log(`[ok] ${table}: ${rows.length}`);
  } catch (err) {
    console.warn(`[skip] ${table}: ${err.message}`);
    summary[table] = { error: err.message };
  }
}

await writeFile(path.join(outDir, "_summary.json"), JSON.stringify(summary, null, 2), "utf8");
console.log(`Wrote ${outDir}`);
