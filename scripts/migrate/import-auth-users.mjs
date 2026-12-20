#!/usr/bin/env node
/**
 * Import Supabase auth.users into Better Auth tables (preserved UUIDs).
 * Expects backups/supabase-export/auth_users.json with:
 *   { id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, ... }
 *
 * Password hashes: if bcrypt ($2a$/$2b$), stored on account.password for Better Auth.
 * If incompatible, sets profiles.must_change_password = true.
 *
 * Requires DATABASE_URL. Does not modify Supabase.
 */
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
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

const file = path.resolve("backups/supabase-export/auth_users.json");
const profilesFile = path.resolve("backups/supabase-export/profiles.json");
if (!existsSync(file)) {
  console.error(`Missing ${file}`);
  console.error("Export auth.users via service role Admin API or SQL dump into this JSON file.");
  process.exit(1);
}

const users = JSON.parse(readFileSync(file, "utf8"));
const profiles = existsSync(profilesFile) ? JSON.parse(readFileSync(profilesFile, "utf8")) : [];
const profileById = new Map(profiles.map((p) => [p.id, p]));

const pool = new Pool({ connectionString: url });
let ok = 0;
let forcedReset = 0;

try {
  for (const u of users) {
    const id = String(u.id);
    const email = String(u.email || "").toLowerCase();
    if (!email) continue;
    const name = u.raw_user_meta_data?.full_name || email.split("@")[0] || "User";
    const hash = u.encrypted_password || u.password_hash || null;
    const bcryptOk = typeof hash === "string" && /^\$2[aby]\$/.test(hash);
    const emailVerified = Boolean(u.email_confirmed_at || u.confirmed_at);

    await pool.query(
      `insert into public."user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
       values ($1,$2,$3,$4, now(), now())
       on conflict (id) do update set email = excluded.email, name = excluded.name, "emailVerified" = excluded."emailVerified"`,
      [id, name, email, emailVerified],
    );

    if (bcryptOk) {
      const existingAcct = await pool.query(
        `select id from public.account where "userId" = $1 and "providerId" = 'credential' limit 1`,
        [id],
      );
      if (existingAcct.rows[0]) {
        await pool.query(`update public.account set password = $1, "updatedAt" = now() where id = $2`, [
          hash,
          existingAcct.rows[0].id,
        ]);
      } else {
        await pool.query(
          `insert into public.account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
           values ($1,$2,'credential',$3,$4, now(), now())`,
          [randomUUID(), id, id, hash],
        );
      }
    } else {
      forcedReset += 1;
    }

    const profile = profileById.get(id) || profileById.get(u.id);
    const role = profile?.role || "user";
    await pool.query(
      `insert into public.profiles (id, email, role, full_name, must_change_password, created_at, updated_at)
       values ($1,$2,$3::public.user_role,$4,$5, now(), now())
       on conflict (id) do update set email = excluded.email, role = excluded.role, must_change_password = excluded.must_change_password`,
      [id, email, role, profile?.full_name || name, !bcryptOk],
    );
    ok += 1;
  }
  console.log(`Imported ${ok} users; forced password reset flags: ${forcedReset}`);
  console.log("NOTE: MFA factors are NOT migrated — admins must re-enroll TOTP.");
} finally {
  await pool.end();
}
