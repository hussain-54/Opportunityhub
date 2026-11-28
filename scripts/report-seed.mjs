#!/usr/bin/env node
/**
 * Print seed/report counts from opportunities.
 *
 * Usage:
 *   node scripts/report-seed.mjs
 *   node scripts/report-seed.mjs --test-only
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
function loadEnvFile() {
  const path = resolve(ROOT, ".env");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}
loadEnvFile();

function tally(rows, keyFn) {
  const map = new Map();
  for (const row of rows) {
    const k = keyFn(row) || "(none)";
    map.set(k, (map.get(k) || 0) + 1);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

async function main() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (add the service role key to .env)");
    process.exit(1);
  }
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  let q = supabase
    .from("opportunities")
    .select(
      "slug,category_slug,funding_type,deadline_confidence,status,published,is_test_data,is_verified,needs_verification,official_url_is_placeholder",
    );
  if (process.argv.includes("--test-only")) q = q.eq("is_test_data", true);
  const { data, error } = await q;
  if (error) {
    console.error(error.message);
    process.exit(1);
  }
  const rows = data || [];
  console.log(`Total rows: ${rows.length}`);
  console.log(`Test data: ${rows.filter((r) => r.is_test_data).length}`);
  console.log(`Published: ${rows.filter((r) => r.published || r.status === "published").length}`);
  console.log(`Needs verification: ${rows.filter((r) => r.needs_verification).length}`);
  console.log(`Verified: ${rows.filter((r) => r.is_verified).length}`);
  console.log(`Placeholder URLs: ${rows.filter((r) => r.official_url_is_placeholder).length}`);

  console.log("\nBy category:");
  for (const [k, n] of tally(rows, (r) => r.category_slug)) console.log(`  ${k}: ${n}`);
  console.log("\nBy funding_type:");
  for (const [k, n] of tally(rows, (r) => r.funding_type)) console.log(`  ${k}: ${n}`);
  console.log("\nBy deadline_confidence:");
  for (const [k, n] of tally(rows, (r) => r.deadline_confidence)) console.log(`  ${k}: ${n}`);
  console.log("\nBy status:");
  for (const [k, n] of tally(rows, (r) => r.status)) console.log(`  ${k}: ${n}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
