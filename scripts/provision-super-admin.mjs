#!/usr/bin/env node
/**
 * Secure Super Admin provisioning for Neon + Better Auth (CLI only).
 *
 * Never a public HTTP endpoint. Never hardcodes passwords.
 * Never assigns roles from browser input.
 *
 * Required:
 *   DATABASE_URL
 *   SUPER_ADMIN_EMAIL (or BOOTSTRAP_ADMIN_EMAIL)
 *
 * Optional:
 *   SUPER_ADMIN_TEMP_PASSWORD — if unset, generated once
 *   SUPER_ADMIN_FORCE=true — allow when another admin already exists
 *   SUPER_ADMIN_RESET_PASSWORD=true — reset password for existing user
 *
 * Writes one-time credentials ONLY to .super-admin-credentials.local (gitignored).
 *
 * Usage:
 *   node scripts/provision-super-admin.mjs
 */
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, chmodSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import ws from "ws";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { hashPassword } from "better-auth/crypto";

neonConfig.webSocketConstructor = ws;

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CRED_FILE = resolve(ROOT, ".super-admin-credentials.local");
const TARGET_ROLE = "super_admin";
const MIN_PASSWORD_LEN = 12;

function loadEnvFile() {
  for (const name of [".env.local", ".env"]) {
    const path = resolve(ROOT, name);
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq < 1) continue;
      const key = t.slice(0, eq).trim();
      let val = t.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      } else {
        val = val.replace(/^['"]+|['"]+$/g, "");
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

function generateTempPassword() {
  const alphabet =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_";
  const bytes = randomBytes(24);
  let out = "";
  for (let i = 0; i < 24; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

function writeOneTimeCredentials({ email, password, userId, action }) {
  const body = [
    "# ONE-TIME Super Admin credentials — DO NOT COMMIT",
    `# generated_at=${new Date().toISOString()}`,
    `# action=${action}`,
    `# user_id=${userId}`,
    `SUPER_ADMIN_EMAIL=${email}`,
    `SUPER_ADMIN_TEMP_PASSWORD=${password}`,
    "",
    "# 1. Sign in at /admin/login",
    "# 2. Change password when prompted",
    "# 3. Enroll MFA (TOTP) — enrollment alone is not enough; verify this session",
    "# 4. Delete this file after first successful MFA-verified dashboard access",
    "",
  ].join("\n");
  writeFileSync(CRED_FILE, body, { encoding: "utf8", flag: "w" });
  try {
    chmodSync(CRED_FILE, 0o600);
  } catch {
    /* Windows may ignore mode */
  }
}

async function main() {
  loadEnvFile();

  const databaseUrl = (process.env.DATABASE_URL || "").trim();
  const email = (
    process.env.SUPER_ADMIN_EMAIL ||
    process.env.BOOTSTRAP_ADMIN_EMAIL ||
    ""
  )
    .trim()
    .toLowerCase();
  const force = process.env.SUPER_ADMIN_FORCE === "true";
  const resetPassword = process.env.SUPER_ADMIN_RESET_PASSWORD === "true";
  let tempPassword = (process.env.SUPER_ADMIN_TEMP_PASSWORD || "").trim();

  if (!databaseUrl) {
    console.error("DATABASE_URL is required.");
    process.exit(1);
  }
  if (!email || !email.includes("@")) {
    console.error("SUPER_ADMIN_EMAIL (or BOOTSTRAP_ADMIN_EMAIL) is required.");
    process.exit(1);
  }

  const pool = new Pool({ connectionString: databaseUrl });

  try {
    const existingAdmins = await pool.query(
      `select id, email, role from profiles where role in ('super_admin','admin')`,
    );
    const byEmail = await pool.query(
      `select id, email, name, "emailVerified", "twoFactorEnabled" from "user" where lower(email) = $1 limit 1`,
      [email],
    );
    const existingUser = byEmail.rows[0] || null;

    if (existingAdmins.rows.length > 0 && !existingUser && !force) {
      console.error(
        `Abort: ${existingAdmins.rows.length} admin profile(s) already exist. Set SUPER_ADMIN_FORCE=true to create another.`,
      );
      process.exit(1);
    }

    let userId;
    let action;
    let passwordWasSet = false;

    if (existingUser) {
      userId = existingUser.id;
      action = "updated_existing";
      console.log(`Found Better Auth user id=${userId}`);

      if (resetPassword) {
        if (!tempPassword) {
          tempPassword = generateTempPassword();
        }
        if (tempPassword.length < MIN_PASSWORD_LEN) {
          console.error(`Password must be at least ${MIN_PASSWORD_LEN} chars.`);
          process.exit(1);
        }
        const hash = await hashPassword(tempPassword);
        const acct = await pool.query(
          `select id from account where "userId" = $1 and "providerId" = 'credential' limit 1`,
          [userId],
        );
        if (acct.rows[0]) {
          await pool.query(`update account set password = $1, "updatedAt" = now() where id = $2`, [
            hash,
            acct.rows[0].id,
          ]);
        } else {
          await pool.query(
            `insert into account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
             values ($1,$2,'credential',$3,$4, now(), now())`,
            [randomUUID(), userId, userId, hash],
          );
        }
        passwordWasSet = true;
        writeOneTimeCredentials({ email, password: tempPassword, userId, action: "reset_password" });
        console.log(`Password reset; credentials → ${CRED_FILE}`);
      } else {
        console.log("Existing account: password unchanged (set SUPER_ADMIN_RESET_PASSWORD=true to reset).");
      }
    } else {
      action = "created";
      if (!tempPassword) tempPassword = generateTempPassword();
      if (tempPassword.length < MIN_PASSWORD_LEN) {
        console.error(`Password must be at least ${MIN_PASSWORD_LEN} chars.`);
        process.exit(1);
      }
      userId = randomUUID();
      const hash = await hashPassword(tempPassword);
      const name = email.split("@")[0] || "Admin";

      await pool.query(
        `insert into "user" (id, name, email, "emailVerified", "twoFactorEnabled", "createdAt", "updatedAt")
         values ($1,$2,$3,true,false, now(), now())`,
        [userId, name, email],
      );
      await pool.query(
        `insert into account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
         values ($1,$2,'credential',$3,$4, now(), now())`,
        [randomUUID(), userId, userId, hash],
      );
      passwordWasSet = true;
      writeOneTimeCredentials({ email, password: tempPassword, userId, action });
      console.log(`Created user id=${userId}; credentials → ${CRED_FILE}`);
    }

    await pool.query(
      `insert into profiles (id, email, role, full_name, must_change_password, created_at, updated_at)
       values ($1,$2,$3::public.user_role,$4,true, now(), now())
       on conflict (id) do update set
         email = excluded.email,
         role = excluded.role,
         must_change_password = true,
         updated_at = now()`,
      [userId, email, TARGET_ROLE, email.split("@")[0]],
    );

    await pool.query(
      `insert into site_settings (key, value, updated_at)
       values ('bootstrap_admin_email', to_jsonb($1::text), now())
       on conflict (key) do update set value = excluded.value, updated_at = now()`,
      [email],
    );
    await pool.query(
      `insert into site_settings (key, value, updated_at)
       values ('bootstrap_done', 'true'::jsonb, now())
       on conflict (key) do update set value = excluded.value, updated_at = now()`,
    );
    await pool.query(
      `insert into site_settings (key, value, updated_at)
       values ('allow_first_user_bootstrap', 'false'::jsonb, now())
       on conflict (key) do update set value = excluded.value, updated_at = now()`,
    );

    await pool.query(
      `insert into audit_logs (actor_id, action, entity, entity_id, diff)
       values ($1,$2,'profile',$3,$4::jsonb)`,
      [
        userId,
        action === "created" ? "provision.super_admin_created" : "provision.super_admin_granted",
        userId,
        JSON.stringify({
          email,
          new_role: TARGET_ROLE,
          password_set: passwordWasSet,
          must_change_password: true,
          via: "scripts/provision-super-admin.mjs",
        }),
      ],
    );

    const verify = await pool.query(
      `select id, email, role, must_change_password from profiles where id = $1`,
      [userId],
    );
    const profile = verify.rows[0];
    if (!profile || profile.role !== TARGET_ROLE) {
      console.error("VERIFICATION FAILED: profile role is not super_admin.");
      process.exit(1);
    }

    console.log("");
    console.log("=== VERIFIED ===");
    console.log(`action: ${action}`);
    console.log(`user_id: ${userId}`);
    console.log(`email: ${profile.email}`);
    console.log(`role: ${profile.role}`);
    console.log(`must_change_password: ${profile.must_change_password}`);
    console.log(`password_mutated: ${passwordWasSet}`);
    console.log("MFA: enroll + verify via /admin/mfa (session_mfa_assurance required).");
    console.log("Admin entry: /admin/login");
    if (passwordWasSet) {
      console.log(`Temp password stored only in: ${CRED_FILE}`);
    }
    console.log("");
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
