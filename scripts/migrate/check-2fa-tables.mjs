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
const tables = await sql`
  select table_name from information_schema.tables
  where table_schema='public' and table_name ilike '%factor%'
`;
console.log("tables", tables.map((t) => t.table_name));
for (const t of tables) {
  const name = t.table_name;
  const count = await sql.query(`select count(*)::int as n from "${name}"`);
  console.log(name, "count", count[0]?.n ?? count.rows?.[0]?.n);
}
const users = await sql`select id, "twoFactorEnabled" as tfa from "user"`;
console.log("users", users.map((u) => ({ id: u.id.slice(0, 8), tfa: u.tfa })));
