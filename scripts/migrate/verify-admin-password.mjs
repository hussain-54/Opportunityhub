#!/usr/bin/env node
/** Verify provisioned super_admin password hash against Better Auth hasher. No HTTP. */
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import ws from "ws";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { verifyPassword } from "better-auth/crypto";

neonConfig.webSocketConstructor = ws;

function load(f) {
  if (!existsSync(f)) return;
  for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    if (f.endsWith(".env.local") || !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}
load(".env");
load(".env.local");

const credFile = path.resolve(".super-admin-credentials.local");
if (!existsSync(credFile)) {
  console.error("Missing .super-admin-credentials.local");
  process.exit(1);
}
const text = readFileSync(credFile, "utf8");
const email = /SUPER_ADMIN_EMAIL=(.+)/.exec(text)?.[1]?.trim();
const password = /SUPER_ADMIN_TEMP_PASSWORD=(.+)/.exec(text)?.[1]?.trim();
if (!email || !password) {
  console.error("Credentials file incomplete");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  const u = await pool.query(`select id, email, "twoFactorEnabled" from "user" where lower(email)=$1`, [
    email.toLowerCase(),
  ]);
  if (!u.rows[0]) throw new Error("user missing");
  const p = await pool.query(`select role, must_change_password from profiles where id=$1`, [u.rows[0].id]);
  if (p.rows[0]?.role !== "super_admin") throw new Error("role not super_admin");
  const a = await pool.query(
    `select password from account where "userId"=$1 and "providerId"='credential' limit 1`,
    [u.rows[0].id],
  );
  if (!a.rows[0]?.password) throw new Error("credential account missing");
  const ok = await verifyPassword({ hash: a.rows[0].password, password });
  if (!ok) throw new Error("password verify failed");
  console.log("ADMIN_PASSWORD_VERIFY_OK");
  console.log(`email=${email}`);
  console.log(`role=${p.rows[0].role}`);
  console.log(`must_change_password=${p.rows[0].must_change_password}`);
  console.log(`twoFactorEnabled=${u.rows[0].twoFactorEnabled}`);
} catch (err) {
  console.error(err.message || err);
  process.exit(1);
} finally {
  await pool.end();
}
