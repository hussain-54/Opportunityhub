#!/usr/bin/env node
/**
 * Live HTTP: admin password sign-in against a running server.
 * Does not print secrets. Uses .super-admin-credentials.local + .env.local.
 */
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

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

const base = (process.env.SMOKE_BASE_URL || process.env.BETTER_AUTH_URL || "http://127.0.0.1:3000").replace(
  /\/$/,
  "",
);

function readCreds() {
  const p = ".super-admin-credentials.local";
  if (!existsSync(p)) throw new Error("Missing .super-admin-credentials.local — run provisioner first");
  const raw = readFileSync(p, "utf8");
  const email = (raw.match(/email:\s*(.+)/i) || raw.match(/EMAIL=(.+)/i) || [])[1]?.trim();
  const password = (raw.match(/password:\s*(.+)/i) || raw.match(/PASSWORD=(.+)/i) || [])[1]?.trim();
  if (!email || !password) throw new Error("Could not parse email/password from credentials file");
  return { email, password };
}

const { email, password } = readCreds();

async function main() {
  const loginPage = await fetch(`${base}/admin/login`, { redirect: "manual" });
  console.log(`GET /admin/login → ${loginPage.status}`);

  const signIn = await fetch(`${base}/api/auth/sign-in/email`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: base,
      referer: `${base}/admin/login`,
    },
    body: JSON.stringify({ email, password }),
    redirect: "manual",
  });
  const body = await signIn.text();
  const setCookie = signIn.headers.getSetCookie?.() || [];
  console.log(`POST /api/auth/sign-in/email → ${signIn.status}`);
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    parsed = { raw: body.slice(0, 200) };
  }
  const twoFactor = Boolean(parsed?.twoFactorRedirect || parsed?.redirect === true);
  console.log(`twoFactorRedirect=${twoFactor} cookies=${setCookie.length} user=${Boolean(parsed?.user)}`);

  const mfaPage = await fetch(`${base}/admin/mfa`, {
    headers: setCookie.length ? { cookie: setCookie.map((c) => c.split(";")[0]).join("; ") } : {},
    redirect: "manual",
  });
  console.log(`GET /admin/mfa → ${mfaPage.status}`);

  if (signIn.status >= 400) {
    console.error("ADMIN_LOGIN_HTTP_FAIL", parsed);
    process.exit(1);
  }
  console.log("ADMIN_LOGIN_HTTP_OK");
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
