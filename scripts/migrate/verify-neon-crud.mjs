#!/usr/bin/env node
/** Disposable CRUD smoke against Neon. Does not touch real content tables permanently. */
import { readFileSync, existsSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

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

const sql = neon(url);
const ver = await sql`select version() as v`;
console.log("CONNECT", ver[0].v.split(",")[0]);

const slug = `migration-smoke-${Date.now()}`;
await sql`insert into categories (slug, label, blurb) values (${slug}, ${"Smoke"}, ${"temp"})`;
const rows = await sql`select slug, label from categories where slug = ${slug}`;
console.log("SELECT", rows[0]);
await sql`update categories set label = ${"Smoke2"} where slug = ${slug}`;
const updated = await sql`select label from categories where slug = ${slug}`;
console.log("UPDATE", updated[0].label);
await sql`delete from categories where slug = ${slug}`;
const gone = await sql`select count(*)::int as n from categories where slug = ${slug}`;
console.log("DELETE", gone[0].n === 0 ? "ok" : "FAIL");

const tables = await sql`
  select count(*)::int as n from information_schema.tables where table_schema='public'
`;
console.log("TABLE_COUNT", tables[0].n);
console.log("CRUD_OK");
