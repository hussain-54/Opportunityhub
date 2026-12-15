#!/usr/bin/env node
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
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

const files = process.argv.slice(2);
const targets =
  files.length > 0
    ? files.map((f) => path.resolve(f))
    : [path.resolve("db/migrations/001_app_schema.sql")];
const pool = new Pool({ connectionString: url });

try {
  for (const file of targets) {
    const ddl = readFileSync(file, "utf8");
    await pool.query(ddl);
    console.log(`Applied ${path.basename(file)}`);
  }
  const tables = await pool.query(
    `select table_name from information_schema.tables where table_schema = 'public' order by table_name`,
  );
  const ver = await pool.query(`select version()`);
  console.log(`Schema applied. Tables: ${tables.rows.map((t) => t.table_name).join(", ")}`);
  console.log(`Postgres: ${String(ver.rows[0].version).split(",")[0]}`);
} catch (err) {
  console.error(err?.message || err);
  process.exit(1);
} finally {
  await pool.end();
}
