#!/usr/bin/env node
/**
 * Start Vite with env loaded from .env.local only (clears stale shell DATABASE_URL).
 */
import { spawn } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const env = { ...process.env };
delete env.DATABASE_URL;
delete env.DATABASE_URL_UNPOOLED;

function load(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
load(path.join(root, ".env"));
load(path.join(root, ".env.local"));

const host = (env.DATABASE_URL || "").match(/@([^/?]+)/)?.[1] || "missing";
console.log(`[start-dev-preview] NEON_BRANCH=${env.NEON_BRANCH || "?"} dbHost=${host}`);

const child = spawn(
  process.execPath,
  [path.join(root, "node_modules/vite/bin/vite.js"), "--host", "0.0.0.0", "--port", "3000"],
  { cwd: root, env, stdio: "inherit" },
);
child.on("exit", (code) => process.exit(code ?? 1));
