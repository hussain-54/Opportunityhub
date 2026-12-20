#!/usr/bin/env node
/** Prints MFA enrollment counts only — no emails or secrets. */
import { readFileSync, existsSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    if (file.endsWith(".env.local") || !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}
loadEnvFile(".env");
loadEnvFile(".env.local");

const sql = neon(process.env.DATABASE_URL);
const admins = await sql`
  select
    count(*)::int as admin_count,
    count(*) filter (where u."twoFactorEnabled" = true)::int as with_2fa,
    count(*) filter (where p.must_change_password = true)::int as must_change
  from "user" u
  join profiles p on p.id = u.id
  where p.role in ('admin', 'super_admin')
`;
const tf = await sql`select count(*)::int as n from "twoFactor"`;
const assurance = await sql`select count(*)::int as n from session_mfa_assurance`;
console.log(
  JSON.stringify(
    {
      ...admins[0],
      twoFactorRows: tf[0]?.n ?? 0,
      sessionMfaAssuranceRows: assurance[0]?.n ?? 0,
    },
    null,
    2,
  ),
);
