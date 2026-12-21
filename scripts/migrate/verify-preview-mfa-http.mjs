#!/usr/bin/env node
/**
 * Preview HTTP MFA: sign-in → UI TOTP grant → AAL2 session → dashboard counts → sign-out.
 * Uses `vercel curl` so Deployment Protection can stay on. No secrets printed.
 */
import { readFileSync, existsSync, writeFileSync, unlinkSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createOTP } from "@better-auth/utils/otp";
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
  console.error("Usage: node scripts/migrate/verify-preview-mfa-http.mjs https://<preview>.vercel.app");
  process.exit(1);
}

const work = join(tmpdir(), `fb-preview-mfa-${Date.now()}`);
mkdirSync(work, { recursive: true });
const cookieJar = join(work, "cookies.txt");
writeFileSync(cookieJar, "");

function vcurl(path, extra = []) {
  const result = spawnSync(
    "npx",
    [
      "--yes",
      "vercel",
      "curl",
      path,
      "--deployment",
      base,
      "--",
      "--silent",
      "--show-error",
      "--cookie",
      cookieJar,
      "--cookie-jar",
      cookieJar,
      "--header",
      `Origin:${base}`,
      "--header",
      `Referer:${base}/admin/login`,
      ...extra,
    ],
    { encoding: "utf8", shell: true, maxBuffer: 10 * 1024 * 1024 },
  );
  const stdout = result.stdout || "";
  // vercel curl prints a bypass notice before the body
  const jsonStart = stdout.indexOf('{"t":');
  const htmlStart = stdout.indexOf("<!DOCTYPE");
  let body = stdout;
  if (jsonStart >= 0 && (htmlStart < 0 || jsonStart < htmlStart)) body = stdout.slice(jsonStart);
  else if (htmlStart >= 0) body = stdout.slice(htmlStart);
  else {
    const brace = stdout.indexOf("{");
    if (brace >= 0) body = stdout.slice(brace);
  }
  let json = null;
  try {
    json = JSON.parse(body);
  } catch {
    /* html or mixed */
  }
  return { status: result.status, stdout, body, json, stderr: result.stderr || "" };
}

function cookieNames() {
  if (!existsSync(cookieJar)) return [];
  return readFileSync(cookieJar, "utf8")
    .split(/\r?\n/)
    .map((l) => l.replace(/^#HttpOnly_/, ""))
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const parts = l.split("\t");
      return parts[5] || parts[0];
    })
    .filter(Boolean);
}

async function freshTotp(otp) {
  const remainingMs = 30_000 - (Date.now() % 30_000);
  if (remainingMs < 12_000) {
    await new Promise((r) => setTimeout(r, remainingMs + 250));
  }
  return otp.totp();
}

function readCreds() {
  const text = readFileSync(".super-admin-credentials.local", "utf8");
  const email = /SUPER_ADMIN_EMAIL=(.+)/.exec(text)?.[1]?.trim();
  const password = /SUPER_ADMIN_TEMP_PASSWORD=(.+)/.exec(text)?.[1]?.trim();
  const totp = /E2E_TOTP_SECRET=(.+)/.exec(text)?.[1]?.trim();
  if (!email || !password || !totp) throw new Error("credentials file missing required keys");
  return { email, password, totp };
}

function cleanup() {
  for (const f of ["cookies.txt", "signin.json", "totp.json"]) {
    try {
      unlinkSync(join(work, f));
    } catch {
      /* ignore */
    }
  }
}

const { email, password, totp } = readCreds();

try {
  const signinFile = join(work, "signin.json");
  writeFileSync(signinFile, JSON.stringify({ email, password }));
  const signIn = vcurl("/api/auth/sign-in/email", [
    "--request",
    "POST",
    "--header",
    "content-type:application/json",
    "--data-binary",
    `@${signinFile}`,
  ]);
  try {
    unlinkSync(signinFile);
  } catch {
    /* ignore */
  }
  const twoFactor = Boolean(signIn.json?.twoFactorRedirect);
  console.log(`SIGN_IN ${twoFactor ? "PASS" : "FAIL"} twoFactor=${twoFactor} cookies=${cookieNames().join(",") || "none"}`);
  if (!twoFactor) {
    console.error("sign-in body keys", signIn.json ? Object.keys(signIn.json) : signIn.body.slice(0, 120));
    process.exit(1);
  }

  // Production Preview builds hash server-fn IDs; these values come from the live Preview JS.
  const MFA_FN = "/_serverFn/638a356b1bf99ab279fd617a5082223efabefcd2791394853e7bcf8cefd238ba";
  const SESSION_FN = "/_serverFn/c982b72be894fe92ba10f883c0d569f691926d84d2497fefd3be70f98898ff58";
  const DASH_FN = "/_serverFn/4e71455b8a6f849260219d4db9c73b3abcfad7f4e2613aae73cf5f2844458a98";

  const otp = createOTP(totp, { period: 30, digits: 6 });
  let verified = false;
  for (let attempt = 0; attempt < 6 && !verified; attempt++) {
    const code = await freshTotp(otp);
    const totpFile = join(work, "totp.json");
    writeFileSync(
      totpFile,
      JSON.stringify({
        t: { t: 10, i: 0, p: { k: ["data"], v: [{ t: 10, i: 1, p: { k: ["code"], v: [{ t: 1, s: code }] }, o: 0 }] }, o: 0 },
        f: 127,
        m: [],
      }),
    );
    const verify = vcurl(MFA_FN, [
      "--request",
      "POST",
      "--header",
      "content-type:application/json",
      "--header",
      "x-tsr-serverFn:true",
      "--data-binary",
      `@${totpFile}`,
    ]);
    try {
      unlinkSync(totpFile);
    } catch {
      /* ignore */
    }
    // Seroval encodes booleans as {t:2,s:2}=true and {t:2,s:3}=false.
    const ok =
      /"k":\["ok","mfaVerified","twoFactorEnabled"\],"v":\[\{"t":2,"s":2\},\{"t":2,"s":2\}/.test(verify.body) ||
      /"ok":true/.test(verify.body);
    const redacted = verify.body.replace(/\d{6}/g, "******").replace(/\s+/g, " ").slice(0, 220);
    console.log(
      `MFA_FN_ATTEMPT_${attempt + 1} status=${verify.status} ok=${ok} jarBytes=${existsSync(cookieJar) ? readFileSync(cookieJar).length : 0} body=${redacted}`,
    );
    if (ok) {
      verified = true;
      break;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  console.log(`MFA_GRANT ${verified ? "PASS" : "FAIL"}`);
  if (!verified) process.exit(1);

  const sess = vcurl("/api/auth/get-session");
  const hasUser = Boolean(sess.json?.user?.id);
  const sessionId = sess.json?.session?.id;
  console.log(`SESSION ${hasUser && sessionId ? "PASS" : "FAIL"} user=${hasUser}`);

  const sql = neon(process.env.DATABASE_URL);
  let assurance = false;
  if (sessionId) {
    const rows = await sql`
      select 1 as ok from session_mfa_assurance
      where session_id = ${sessionId}
      limit 1
    `;
    assurance = Boolean(rows[0]);
  }
  console.log(`AAL2_ASSURANCE ${assurance ? "PASS" : "FAIL"}`);

  const appSess = vcurl(SESSION_FN, ["--header", "x-tsr-serverFn:true"]);
  const mfaVerified =
    /mfaVerified":true/.test(appSess.body) ||
    /"mfaVerified"/.test(appSess.body) && /"s":2/.test(appSess.body);
  console.log(`APP_SESSION_MFA ${mfaVerified ? "PASS" : "FAIL"}`);

  const dash = vcurl(DASH_FN, ["--header", "x-tsr-serverFn:true"]);
  const dashOk =
    dash.status === 0 &&
    !/mfa_required|Unauthorized|Forbidden|This page didn't load/i.test(dash.body) &&
    /"t":/.test(dash.body);
  console.log(`DASHBOARD_COUNTS ${dashOk ? "PASS" : "FAIL"}`);

  const signOutFile = join(work, "signout.json");
  writeFileSync(signOutFile, "{}");
  const out = vcurl("/api/auth/sign-out", [
    "--request",
    "POST",
    "--header",
    "content-type:application/json",
    "--data-binary",
    `@${signOutFile}`,
  ]);
  try {
    unlinkSync(signOutFile);
  } catch {
    /* ignore */
  }
  const after = vcurl("/api/auth/get-session");
  const signedOut = !after.json?.user;
  console.log(`SIGN_OUT ${signedOut ? "PASS" : "FAIL"} http=${out.status}`);

  if (!(twoFactor && verified && hasUser && assurance && mfaVerified && dashOk && signedOut)) process.exit(1);
  console.log("PREVIEW_MFA_HTTP_OK");
} finally {
  cleanup();
}
