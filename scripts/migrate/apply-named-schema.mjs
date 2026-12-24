#!/usr/bin/env node
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import ws from "ws";
import { Pool, neonConfig } from "@neondatabase/serverless";

neonConfig.webSocketConstructor = ws;

function loadEnvFile(file, override = false) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    if (!override && process.env[m[1]]) continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const target = (process.argv[2] || "preview").toLowerCase();
const files = process.argv.slice(3);
if (files.length === 0) {
  console.error("Usage: node scripts/migrate/apply-named-schema.mjs <preview|production> <sql files...>");
  process.exit(1);
}

if (target === "production") {
  loadEnvFile(".env", true);
} else {
  loadEnvFile(".env.local", true);
}

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL missing");
  process.exit(1);
}

const host = new URL(url.replace(/^postgres(ql)?:/, "https:")).hostname;
const hint = host.includes("tiny-pine")
  ? "preview"
  : host.includes("dry-meadow")
    ? "production"
    : "unknown";
if (target === "preview" && hint === "production") {
  console.error("Refusing to apply Preview migrations against a Production host.");
  process.exit(1);
}
if (target === "production" && hint === "preview") {
  console.error("Refusing to apply Production migrations against a Preview host.");
  process.exit(1);
}

const pool = new Pool({ connectionString: url });
try {
  console.log(`Applying to ${target} host hint=${hint}`);
  for (const file of files) {
    const ddl = readFileSync(path.resolve(file), "utf8");
    await pool.query(ddl);
    console.log(`Applied ${path.basename(file)}`);
  }
} catch (err) {
  console.error(err?.message || err);
  process.exit(1);
} finally {
  await pool.end();
}
