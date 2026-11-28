#!/usr/bin/env node
/**
 * Delete only opportunities where is_test_data = true.
 *
 * Usage:
 *   node scripts/remove-seed.mjs --confirm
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

async function main() {
  if (!process.argv.includes("--confirm")) {
    console.error("Refusing to delete without --confirm");
    console.error("Usage: node scripts/remove-seed.mjs --confirm");
    process.exit(1);
  }
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (add the service role key to .env)");
    process.exit(1);
  }
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { data: rows, error: listErr } = await supabase
    .from("opportunities")
    .select("id,slug")
    .eq("is_test_data", true);
  if (listErr) {
    console.error(listErr.message);
    process.exit(1);
  }
  if (!rows?.length) {
    console.log("No test rows to remove.");
    return;
  }
  const { error } = await supabase.from("opportunities").delete().eq("is_test_data", true);
  if (error) {
    console.error(error.message);
    process.exit(1);
  }
  console.log(`Removed ${rows.length} test opportunities:`);
  for (const r of rows) console.log(`  - ${r.slug}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
