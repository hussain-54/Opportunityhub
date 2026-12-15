#!/usr/bin/env node
/**
 * Secure Super Admin provisioning (server-side only).
 *
 * Reads credentials from environment / .env.local — never hardcodes secrets.
 *
 * Required:
 *   SUPABASE_URL (or VITE_SUPABASE_URL)
 *   SUPABASE_SERVICE_ROLE_KEY
 *   SUPER_ADMIN_EMAIL
 *
 * For new accounts (or when SUPER_ADMIN_RESET_PASSWORD=true):
 *   SUPER_ADMIN_TEMP_PASSWORD  — if unset, a one-time password is generated and
 *   written ONLY to .super-admin-credentials.local (gitignored).
 *
 * Usage:
 *   node scripts/provision-super-admin.mjs
 *   SUPER_ADMIN_EMAIL=a@b.com SUPER_ADMIN_TEMP_PASSWORD=... node scripts/provision-super-admin.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, chmodSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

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
      } else if (val.startsWith('"') || val.startsWith("'")) {
        // Tolerate unbalanced quotes from hand-edited env files
        val = val.replace(/^['"]+|['"]+$/g, "");
      }
      // Prefer file values when process env is unset or blank (common on Windows shells)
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
    "# Delete this file after the admin completes first login + password change.",
    "",
  ].join("\n");
  writeFileSync(CRED_FILE, body, { encoding: "utf8", flag: "w" });
  try {
    chmodSync(CRED_FILE, 0o600);
  } catch {
    /* Windows may ignore mode */
  }
}

async function findUserByEmail(admin, email) {
  const normalized = email.toLowerCase();
  // Prefer listUsers pagination (Admin API has no guaranteed get-by-email on all versions)
  let page = 1;
  const perPage = 200;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(`listUsers failed: ${error.message}`);
    const users = data?.users ?? [];
    const hit = users.find((u) => (u.email || "").toLowerCase() === normalized);
    if (hit) return hit;
    if (users.length < perPage) return null;
    page += 1;
    if (page > 50) throw new Error("listUsers exceeded page limit while searching");
  }
}

async function main() {
  loadEnvFile();

  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const email = (
    process.env.SUPER_ADMIN_EMAIL ||
    process.env.BOOTSTRAP_ADMIN_EMAIL ||
    ""
  )
    .trim()
    .toLowerCase();
  const resetPassword = process.env.SUPER_ADMIN_RESET_PASSWORD === "true";
  let tempPassword = (process.env.SUPER_ADMIN_TEMP_PASSWORD || "").trim();

  if (!url || !serviceKey) {
    const missing = [
      ...(!url ? ["SUPABASE_URL"] : []),
      ...(!serviceKey ? ["SUPABASE_SERVICE_ROLE_KEY"] : []),
    ];
    console.error(
      `Missing ${missing.join(", ")} (set in .env.local — never commit; never VITE_*).`,
    );
    process.exit(1);
  }
  if (!email || !email.includes("@")) {
    console.error("SUPER_ADMIN_EMAIL (or BOOTSTRAP_ADMIN_EMAIL) is required.");
    process.exit(1);
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  console.log(`Looking up auth user for ${email}…`);
  const existing = await findUserByEmail(admin, email);

  let userId;
  let action;
  let passwordWasSet = false;

  if (existing) {
    userId = existing.id;
    action = "updated_existing";
    console.log(`Found existing user id=${userId}`);

    if (resetPassword) {
      if (!tempPassword) {
        tempPassword = generateTempPassword();
        writeOneTimeCredentials({ email, password: tempPassword, userId, action: "reset_password" });
        console.log(`Generated temp password → ${CRED_FILE}`);
      }
      if (tempPassword.length < MIN_PASSWORD_LEN) {
        console.error(`SUPER_ADMIN_TEMP_PASSWORD must be at least ${MIN_PASSWORD_LEN} chars.`);
        process.exit(1);
      }
      const prevMeta = existing.app_metadata && typeof existing.app_metadata === "object"
        ? existing.app_metadata
        : {};
      const { error: updErr } = await admin.auth.admin.updateUserById(userId, {
        password: tempPassword,
        email_confirm: true,
        app_metadata: { ...prevMeta, must_change_password: true },
      });
      if (updErr) {
        console.error("Failed to reset password:", updErr.message);
        process.exit(1);
      }
      passwordWasSet = true;
      console.log("Password reset authorized via SUPER_ADMIN_RESET_PASSWORD=true; must_change_password set.");
    } else {
      const prevMeta = existing.app_metadata && typeof existing.app_metadata === "object"
        ? existing.app_metadata
        : {};
      if (prevMeta.must_change_password !== true) {
        const { error: metaErr } = await admin.auth.admin.updateUserById(userId, {
          app_metadata: { ...prevMeta, must_change_password: true },
        });
        if (metaErr) {
          console.error("Failed to set must_change_password:", metaErr.message);
          process.exit(1);
        }
      }
      if (tempPassword) {
        console.log(
          "Existing account: password NOT overwritten (set SUPER_ADMIN_RESET_PASSWORD=true to authorize).",
        );
      }
      console.log("Existing account: role grant only; password left unchanged.");
    }
  } else {
    action = "created";
    if (!tempPassword) {
      tempPassword = generateTempPassword();
    }
    if (tempPassword.length < MIN_PASSWORD_LEN) {
      console.error(`SUPER_ADMIN_TEMP_PASSWORD must be at least ${MIN_PASSWORD_LEN} chars.`);
      process.exit(1);
    }

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      app_metadata: { must_change_password: true },
    });
    if (createErr || !created?.user?.id) {
      console.error("createUser failed:", createErr?.message || "no user returned");
      process.exit(1);
    }
    userId = created.user.id;
    passwordWasSet = true;
    writeOneTimeCredentials({ email, password: tempPassword, userId, action });
    console.log(`Created user id=${userId}; one-time credentials → ${CRED_FILE}`);
  }

  // Grant Super Admin via profiles (service_role bypasses RLS + role trigger)
  const { data: profileBefore } = await admin
    .from("profiles")
    .select("id, email, role")
    .eq("id", userId)
    .maybeSingle();

  const previousRole = profileBefore?.role ?? null;

  const { error: profileErr } = await admin.from("profiles").upsert(
    {
      id: userId,
      email,
      role: TARGET_ROLE,
      updated_at: nowIso(),
    },
    { onConflict: "id" },
  );
  if (profileErr) {
    console.error("Failed to set profiles.role:", profileErr.message);
    process.exit(1);
  }

  // Mark bootstrap complete so email-string bootstrap cannot re-fire for others
  const settings = [
    { key: "bootstrap_admin_email", value: email },
    { key: "bootstrap_done", value: true },
    { key: "allow_first_user_bootstrap", value: false },
  ];
  for (const row of settings) {
    const { error: settingsErr } = await admin.from("site_settings").upsert(
      { key: row.key, value: row.value, updated_at: nowIso() },
      { onConflict: "key" },
    );
    if (settingsErr) {
      console.error(`Failed to upsert site_settings.${row.key}:`, settingsErr.message);
      process.exit(1);
    }
  }

  const { error: auditErr } = await admin.from("audit_logs").insert({
    actor_id: userId,
    action:
      action === "created"
        ? "provision.super_admin_created"
        : "provision.super_admin_granted",
    entity: "profile",
    entity_id: userId,
    diff: {
      email,
      previous_role: previousRole,
      new_role: TARGET_ROLE,
      password_set: passwordWasSet,
      must_change_password: true,
      via: "scripts/provision-super-admin.mjs",
    },
  });
  if (auditErr) {
    console.error("Audit log insert failed:", auditErr.message);
    process.exit(1);
  }

  // Verify against Supabase
  const { data: profileAfter, error: verifyErr } = await admin
    .from("profiles")
    .select("id, email, role")
    .eq("id", userId)
    .maybeSingle();
  if (verifyErr || !profileAfter || profileAfter.role !== TARGET_ROLE) {
    console.error("VERIFICATION FAILED: profile role is not super_admin.");
    process.exit(1);
  }

  const verifiedUser = await findUserByEmail(admin, email);
  const mustChange = verifiedUser?.app_metadata?.must_change_password === true;

  console.log("");
  console.log("=== VERIFIED ===");
  console.log(`action: ${action}`);
  console.log(`user_id: ${userId}`);
  console.log(`email: ${profileAfter.email}`);
  console.log(`role: ${profileAfter.role}`);
  console.log(`must_change_password: ${mustChange}`);
  console.log(`password_mutated: ${passwordWasSet}`);
  console.log("MFA: enroll required at admin MFA route after first login (aal2 gated).");
  console.log("Admin path: use ADMIN_BASE_PATH (never /admin).");
  if (passwordWasSet) {
    console.log(`Temp password stored only in: ${CRED_FILE}`);
  }
  console.log("");
}

function nowIso() {
  return new Date().toISOString();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
