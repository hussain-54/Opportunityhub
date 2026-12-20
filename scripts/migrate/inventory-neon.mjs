#!/usr/bin/env node
/** Inventory Neon public tables, FKs, indexes. Read-only. */
import { readFileSync, existsSync, writeFileSync } from "node:fs";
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

const REQUIRED = [
  "user",
  "session",
  "account",
  "verification",
  "twoFactor",
  "session_mfa_assurance",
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

const pool = new Pool({ connectionString: url });
try {
  const ver = await pool.query("select version() as v");
  const tables = await pool.query(`
    select table_name from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
    order by table_name
  `);
  const names = tables.rows.map((r) => r.table_name);
  const missing = REQUIRED.filter((t) => !names.includes(t));
  const fks = await pool.query(`
    select count(*)::int as n from information_schema.table_constraints
    where constraint_type = 'FOREIGN KEY' and table_schema = 'public'
  `);
  const idxs = await pool.query(`
    select count(*)::int as n from pg_indexes where schemaname = 'public'
  `);
  const admins = await pool.query(`
    select id, email, role from profiles
    where role in ('super_admin','admin')
    order by role, email
  `);
  const baUsers = await pool.query(`select count(*)::int as n from "user"`);
  const camel = await pool.query(`
    select column_name from information_schema.columns
    where table_schema='public' and table_name='user'
    order by ordinal_position
  `);
  const assurance = await pool.query(`
    select count(*)::int as n from information_schema.tables
    where table_schema='public' and table_name='session_mfa_assurance'
  `);

  const report = {
    postgres: String(ver.rows[0].v).split(",")[0],
    tableCount: names.length,
    tables: names,
    requiredMissing: missing,
    foreignKeys: fks.rows[0].n,
    indexes: idxs.rows[0].n,
    betterAuthUserColumns: camel.rows.map((r) => r.column_name),
    sessionMfaAssurance: assurance.rows[0].n === 1,
    betterAuthUserCount: baUsers.rows[0].n,
    admins: admins.rows.map((r) => ({
      id: r.id,
      email: r.email,
      role: r.role,
    })),
  };

  const out = path.resolve("docs/_phase2b_neon_inventory.json");
  writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  console.log(`Wrote ${out}`);
  if (missing.length) {
    console.error("MISSING_REQUIRED_TABLES", missing.join(","));
    process.exit(1);
  }
  console.log("INVENTORY_OK");
} finally {
  await pool.end();
}
