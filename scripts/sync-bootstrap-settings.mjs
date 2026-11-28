#!/usr/bin/env node
/**
 * Sync BOOTSTRAP_ADMIN_EMAIL + ALLOW_FIRST_USER_BOOTSTRAP into site_settings.
 * Run after migration 009 with service role.
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
function loadEnvFile() {
  const path = resolve(ROOT, ".env.local");
  const fallback = resolve(ROOT, ".env");
  for (const p of [path, fallback]) {
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq < 1) continue;
      const key = t.slice(0, eq).trim();
      let val = t.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = val;
    }
  }
}
loadEnvFile();

async function main() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Need SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
    process.exit(1);
  }
  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL || "").trim().toLowerCase();
  const allowFirst = process.env.ALLOW_FIRST_USER_BOOTSTRAP === "true" ? "true" : "false";
  if (!email) {
    console.error("BOOTSTRAP_ADMIN_EMAIL is not set (set in .env.local / Vercel only)");
    process.exit(1);
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const rows = [
    { key: "bootstrap_admin_email", value: JSON.stringify(email) },
    { key: "allow_first_user_bootstrap", value: JSON.stringify(allowFirst) },
  ];
  for (const row of rows) {
    const { error } = await supabase.from("site_settings").upsert(
      { key: row.key, value: JSON.parse(row.value), updated_at: new Date().toISOString() },
      { onConflict: "key" },
    );
    if (error) {
      console.error(row.key, error.message);
      process.exit(1);
    }
    console.log("synced", row.key);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
