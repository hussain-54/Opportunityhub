import { readFileSync, existsSync } from "node:fs";
import ws from "ws";
import { Pool, neonConfig } from "@neondatabase/serverless";
neonConfig.webSocketConstructor = ws;
function load(f) {
  if (!existsSync(f)) return;
  for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    if (process.env[m[1]]) continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
load(".env");
load(".env.local");
const p = new Pool({ connectionString: process.env.DATABASE_URL });
const r = await p.query(
  `select table_name from information_schema.tables where table_schema='public' and table_name ilike '%two%'`,
);
console.log(r.rows);
await p.end();
