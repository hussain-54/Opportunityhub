#!/usr/bin/env node
/**
 * Compare backups/supabase-export/_summary.json counts to Neon public tables.
 * Requires DATABASE_URL and a prior export. Does not modify data.
 */
import { readFileSync, existsSync } from "node:fs";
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

const summaryPath = path.resolve("backups/supabase-export/_summary.json");
if (!existsSync(summaryPath)) {
  console.error(`Missing ${summaryPath} — run export-supabase.mjs first`);
  process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL missing");
  process.exit(1);
}

const summary = JSON.parse(readFileSync(summaryPath, "utf8"));
const pool = new Pool({ connectionString: url });
let mismatches = 0;
try {
  for (const [table, meta] of Object.entries(summary)) {
    if (meta.error != null) {
      console.log(`[export-error] ${table}: ${meta.error}`);
      continue;
    }
    const expected = meta.count ?? 0;
    try {
      const res = await pool.query(`select count(*)::int as n from public."${table}"`);
      const actual = res.rows[0].n;
      const ok = actual === expected;
      if (!ok) mismatches += 1;
      console.log(`${ok ? "[ok]" : "[DIFF]"} ${table}: export=${expected} neon=${actual}`);
    } catch (err) {
      mismatches += 1;
      console.log(`[fail] ${table}: ${err.message}`);
    }
  }
  console.log(mismatches === 0 ? "COUNTS_MATCH" : `COUNTS_MISMATCH ${mismatches}`);
  process.exit(mismatches === 0 ? 0 : 1);
} finally {
  await pool.end();
}
