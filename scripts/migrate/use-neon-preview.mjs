#!/usr/bin/env node
/**
 * Point local .env.local DATABASE_URL at Neon branch `preview` (pooled).
 * Does not print connection strings.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const projectId = process.env.NEON_PROJECT_ID || "damp-water-55901110";
const branch = process.argv[2] || "preview";

const result = spawnSync(
  "npx",
  [
    "--yes",
    "neonctl@2",
    "connection-string",
    branch,
    "--project-id",
    projectId,
    "--pooled",
    "-o",
    "json",
  ],
  { encoding: "utf8", shell: true },
);

if (result.status !== 0) {
  console.error("Failed to fetch connection string");
  console.error(result.stderr || result.stdout);
  process.exit(1);
}

let uri;
try {
  const parsed = JSON.parse(result.stdout.trim());
  uri = typeof parsed === "string" ? parsed : parsed.connection_uri || parsed[0];
} catch {
  uri = result.stdout.trim().split(/\r?\n/).filter(Boolean).pop();
}

if (!uri || !uri.startsWith("postgresql://")) {
  console.error("Could not parse connection URI from neonctl");
  process.exit(1);
}

const envPath = ".env.local";
if (!existsSync(envPath)) {
  console.error(".env.local missing");
  process.exit(1);
}

let text = readFileSync(envPath, "utf8");
const lines = text.split(/\r?\n/);
let sawDb = false;
const next = lines.map((line) => {
  if (/^DATABASE_URL=/.test(line)) {
    sawDb = true;
    return `DATABASE_URL=${uri}`;
  }
  if (/^NEON_BRANCH=/.test(line)) {
    return `NEON_BRANCH=${branch}`;
  }
  if (/^NEON_BRANCH_ID=/.test(line) && branch === "preview") {
    return `NEON_BRANCH_ID=br-morning-heart-bdlz2hfq`;
  }
  return line;
});
if (!sawDb) next.push(`DATABASE_URL=${uri}`);
if (!next.some((l) => /^NEON_BRANCH=/.test(l))) next.push(`NEON_BRANCH=${branch}`);

writeFileSync(envPath, next.join("\n"), "utf8");
console.log(`Updated .env.local DATABASE_URL → Neon branch '${branch}' (pooled). Secrets not printed.`);
