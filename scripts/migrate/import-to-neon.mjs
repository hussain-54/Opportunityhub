#!/usr/bin/env node
/**
 * Import JSON exports from backups/supabase-export into Neon.
 * Preserves IDs. Requires DATABASE_URL.
 * Run export-supabase.mjs first (needs SUPABASE_SERVICE_ROLE_KEY).
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import ws from "ws";
import { Pool, neonConfig } from "@neondatabase/serverless";

neonConfig.webSocketConstructor = ws;

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    if (process.env[m[1]]) continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
loadEnvFile(".env");
loadEnvFile(".env.local");

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL missing");
  process.exit(1);
}

const dir = path.resolve("backups/supabase-export");
if (!existsSync(dir)) {
  console.error(`Missing ${dir} — run scripts/migrate/export-supabase.mjs first`);
  process.exit(1);
}

const ORDER = [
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
  "site_settings",
  "redirects",
  "ad_slots",
  "partners",
  "newsletters",
  "contact_messages",
  "events",
  "reports",
  "audit_logs",
  "bookmarks",
  "mfa_recovery_codes",
];

const pool = new Pool({ connectionString: url });

async function upsertTable(table, rows) {
  if (!rows.length) {
    console.log(`[empty] ${table}`);
    return 0;
  }
  const cols = Object.keys(rows[0]);
  let n = 0;
  for (const row of rows) {
    const values = cols.map((c) => row[c]);
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
    const colList = cols.map((c) => `"${c}"`).join(", ");
    const updates = cols
      .filter((c) => c !== "id")
      .map((c) => `"${c}" = excluded."${c}"`)
      .join(", ");
    const sql = updates
      ? `insert into public."${table}" (${colList}) values (${placeholders}) on conflict (id) do update set ${updates}`
      : `insert into public."${table}" (${colList}) values (${placeholders}) on conflict do nothing`;
    try {
      await pool.query(sql, values);
      n += 1;
    } catch (err) {
      console.warn(`[fail] ${table}: ${err.message}`);
    }
  }
  console.log(`[ok] ${table}: ${n}/${rows.length}`);
  return n;
}

try {
  // Users/profiles require Better Auth import (password hashes) — handled separately.
  for (const table of ORDER) {
    const file = path.join(dir, `${table}.json`);
    if (!existsSync(file)) {
      console.log(`[skip] ${table}: no export file`);
      continue;
    }
    const rows = JSON.parse(readFileSync(file, "utf8"));
    await upsertTable(table, rows);
  }
  console.log("Import complete (app tables). Import auth users via import-auth-users.mjs");
} finally {
  await pool.end();
}
