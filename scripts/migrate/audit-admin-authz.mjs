#!/usr/bin/env node
/** Static audit: every internal-admin createServerFn must call requireAdminMfa / requirePermission / assertAdmin. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const dir = path.resolve("src/routes");
const files = readdirSync(dir).filter((f) => f.startsWith("internal-admin.") && f.endsWith(".tsx"));
let fail = 0;
const rows = [];

for (const f of files) {
  const s = readFileSync(path.join(dir, f), "utf8");
  const handlers = [...s.matchAll(/\.handler\(async/g)].length;
  if (handlers === 0) {
    rows.push({ file: f, handlers: 0, status: "NO_HANDLERS" });
    continue;
  }
  const gated =
    (s.match(/await requireAdminMfa\(/g) || []).length +
    (s.match(/await requirePermission\(/g) || []).length +
    (s.match(/await assertAdmin\(/g) || []).length;
  // assertAdmin must itself call requireAdminMfa
  const assertOk = !s.includes("async function assertAdmin") || s.includes("requireAdminMfa()");
  const ok = gated >= handlers && assertOk;
  if (!ok) fail += 1;
  rows.push({ file: f, handlers, gatedCalls: gated, assertOk, status: ok ? "PASS" : "FAIL" });
  console.log(`${ok ? "PASS" : "FAIL"} ${f} handlers=${handlers} gates=${gated}`);
}

console.log(fail === 0 ? "ADMIN_AUTHZ_AUDIT_OK" : `ADMIN_AUTHZ_AUDIT_FAIL ${fail}`);
process.exit(fail === 0 ? 0 : 1);
