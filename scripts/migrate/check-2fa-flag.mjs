#!/usr/bin/env node
import { readFileSync, existsSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m || process.env[m[1]]) continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
loadEnvFile(".env");
loadEnvFile(".env.local");
const sql = neon(process.env.DATABASE_URL);
const rows = await sql`select "twoFactorEnabled" as tfa from "user"`;
console.log(JSON.stringify({ users: rows.length, flags: rows.map((r) => r.tfa) }));
const tf = await sql`select count(*)::int as n from "twoFactor"`;
console.log(JSON.stringify({ twoFactorRows: tf[0].n }));
