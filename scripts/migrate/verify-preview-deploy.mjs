#!/usr/bin/env node
/** Preview smoke via `vercel curl` (bypasses deployment protection). No secrets printed. */
import { readFileSync, existsSync, writeFileSync, unlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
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

const base = (process.argv[2] || "").replace(/\/$/, "");
if (!base.startsWith("https://")) {
  console.error("Usage: node scripts/migrate/verify-preview-deploy.mjs https://<preview>.vercel.app");
  process.exit(1);
}

function vcurl(path, extra = []) {
  const result = spawnSync(
    "npx",
    ["--yes", "vercel", "curl", path, "--deployment", base, "--", ...extra],
    { encoding: "utf8", shell: true, maxBuffer: 10 * 1024 * 1024 },
  );
  return {
    status: result.status,
    stdout: result.stdout || "",
    stderr: result.stderr || "",
  };
}

const health = vcurl("/api/health");
const healthOk = health.stdout.includes('"ok":true') && health.stdout.includes('"vercelEnv":"preview"');
console.log(`HEALTH ${healthOk ? "PASS" : "FAIL"}`);

const login = vcurl("/admin/login");
const loginOk = login.stdout.includes("Admin sign in");
console.log(`ADMIN_LOGIN_PAGE ${loginOk ? "PASS" : "FAIL"}`);

const creds = readFileSync(".super-admin-credentials.local", "utf8");
const email = /SUPER_ADMIN_EMAIL=(.+)/.exec(creds)?.[1]?.trim();
const password = /SUPER_ADMIN_TEMP_PASSWORD=(.+)/.exec(creds)?.[1]?.trim();
const bodyFile = join(tmpdir(), `fb-preview-signin-${Date.now()}.json`);
writeFileSync(bodyFile, JSON.stringify({ email, password }));
const signIn = vcurl("/api/auth/sign-in/email", [
  "--request",
  "POST",
  "--header",
  "content-type:application/json",
  "--data-binary",
  `@${bodyFile}`,
]);
try {
  unlinkSync(bodyFile);
} catch {
  /* ignore */
}
const twoFactor = /twoFactorRedirect":\s*true/.test(signIn.stdout);
const signInHttp = twoFactor || /"user"\s*:/.test(signIn.stdout);
console.log(`ADMIN_SIGN_IN ${signInHttp && twoFactor ? "PASS" : "FAIL"} twoFactor=${twoFactor}`);

const sql = neon(process.env.DATABASE_URL);
const slug = `preview-deploy-${Date.now()}`;
const cat = await sql`select slug from categories limit 1`;
await sql`
  insert into opportunities (slug, title, excerpt, category_slug, status, published, published_at)
  values (${slug}, ${"Preview Deploy Opportunity"}, ${"Preview visibility check"}, ${cat[0].slug}, 'published', true, now())
`;
const list = vcurl("/opportunities?verified=false", ["--location"]);
const detail = vcurl(`/opportunity/${slug}`, ["--location"]);
const listOk = list.stdout.includes("Preview Deploy Opportunity") || list.stdout.includes(slug);
const detailOk = detail.stdout.includes("Preview Deploy Opportunity");
console.log(`PUBLIC_LIST ${listOk ? "PASS" : "FAIL"}`);
console.log(`PUBLIC_DETAIL ${detailOk ? "PASS" : "FAIL"}`);
await sql`update opportunities set published = false, status = 'draft' where slug = ${slug}`;
const hidden = vcurl(`/opportunity/${slug}`);
const hiddenOk = /404|not found|Page not found/i.test(hidden.stdout);
console.log(`UNPUBLISHED_DETAIL ${hiddenOk ? "PASS" : "FAIL"}`);
await sql`delete from opportunities where slug = ${slug}`;

if (!(healthOk && loginOk && signInHttp && twoFactor && listOk && detailOk && hiddenOk)) {
  process.exit(1);
}
console.log("PREVIEW_SMOKE_OK");
