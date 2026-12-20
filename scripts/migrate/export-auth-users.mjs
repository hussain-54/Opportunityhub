#!/usr/bin/env node
/**
 * Export Supabase auth.users via Admin API into backups/supabase-export/auth_users.json.
 * Requires SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY. Read-only.
 */
import { createClient } from "@supabase/supabase-js";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const url = (process.env.SUPABASE_URL || "").trim();
const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const outDir = path.resolve("backups/supabase-export");
await mkdir(outDir, { recursive: true });

const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const users = [];
let page = 1;
const perPage = 200;
for (;;) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
  if (error) {
    console.error(error.message);
    process.exit(1);
  }
  const batch = data?.users ?? [];
  for (const u of batch) {
    users.push({
      id: u.id,
      email: u.email,
      encrypted_password: u.encrypted_password ?? null,
      email_confirmed_at: u.email_confirmed_at ?? u.confirmed_at ?? null,
      raw_user_meta_data: u.user_metadata ?? {},
      created_at: u.created_at,
    });
  }
  if (batch.length < perPage) break;
  page += 1;
  if (page > 500) break;
}

const out = path.join(outDir, "auth_users.json");
await writeFile(out, JSON.stringify(users, null, 2), "utf8");
console.log(`[ok] auth_users: ${users.length} → ${out}`);
console.log("NOTE: encrypted_password may be null via Admin API; use SQL dump if hashes missing.");
