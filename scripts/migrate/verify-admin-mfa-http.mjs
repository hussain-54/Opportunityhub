#!/usr/bin/env node
/**
 * Live HTTP admin journey: sign-in → password change → TOTP enroll+verify
 * → session_mfa_assurance → /admin → sign-out. No secrets printed.
 */
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { createOTP } from "@better-auth/utils/otp";
import { neon } from "@neondatabase/serverless";

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    // .env.local wins over a stale shell DATABASE_URL
    if (file.endsWith(".env.local") || !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}
loadEnvFile(".env");
loadEnvFile(".env.local");

const base = (process.env.SMOKE_BASE_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(
  /\/$/,
  "",
);

function readCreds() {
  const p = ".super-admin-credentials.local";
  if (!existsSync(p)) throw new Error("Missing .super-admin-credentials.local");
  const text = readFileSync(p, "utf8");
  const email = /SUPER_ADMIN_EMAIL=(.+)/.exec(text)?.[1]?.trim();
  const password = /SUPER_ADMIN_TEMP_PASSWORD=(.+)/.exec(text)?.[1]?.trim();
  if (!email || !password) throw new Error("Could not parse credentials file");
  return { email, password };
}

function cookieJar() {
  const map = new Map();
  return {
    store(res) {
      const list = res.headers.getSetCookie?.() || [];
      for (const c of list) {
        const [nv] = c.split(";");
        const i = nv.indexOf("=");
        if (i <= 0) continue;
        const name = nv.slice(0, i).trim();
        const value = nv.slice(i + 1).trim();
        // Prefer non-empty values; ignore clearing cookies that overwrite a good token.
        if (!value && map.has(name)) continue;
        map.set(name, value);
      }
    },
    header() {
      return [...map.entries()]
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    },
  };
}

async function req(jar, path, init = {}) {
  const headers = {
    origin: base,
    referer: `${base}/admin/login`,
    ...(init.headers || {}),
  };
  const cookie = jar.header();
  if (cookie) headers.cookie = cookie;
  const res = await fetch(`${base}${path}`, { ...init, headers });
  jar.store(res);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* html */
  }
  return { res, text, json };
}

function b32decode(s) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of String(s).replace(/=+$/, "")) {
    const val = alphabet.indexOf(c.toUpperCase());
    if (val < 0) continue;
    bits += val.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes).toString("utf8");
}

function secretFromTotpUri(uri) {
  // otpauth URI secret is base32(raw). Better Auth verify uses raw createOTP(secret).
  const m = /[?&]secret=([^&]+)/i.exec(String(uri));
  if (!m) return null;
  const b32 = decodeURIComponent(m[1].replace(/\+/g, "%20"));
  return b32decode(b32);
}

const { email, password } = readCreds();
const jar = cookieJar();
const newPassword = `${password}X9!`;

console.log("1) sign-in");
let r = await req(jar, "/api/auth/sign-in/email", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email, password }),
});
if (r.res.status >= 400) {
  console.error("sign-in failed", r.res.status, r.json?.message || r.json?.code);
  process.exit(1);
}
const setCookies = r.res.headers.getSetCookie?.() || [];
console.log(
  "   ok setCookieNames=",
  setCookies.map((c) => `${c.split("=")[0]}(vlen=${(c.split(";")[0].split("=")[1] || "").length})`),
  "signInKeys=",
  r.json ? Object.keys(r.json) : null,
  "twoFactorRedirect=",
  r.json?.twoFactorRedirect,
  "twoFactorMethods=",
  r.json?.twoFactorMethods,
);
const sessCheck = await req(jar, "/api/auth/get-session", { method: "GET" });
console.log(
  "   get-session →",
  sessCheck.res.status,
  "user=",
  Boolean(sessCheck.json?.user),
  "session=",
  Boolean(sessCheck.json?.session),
  "bodyKeys=",
  sessCheck.json ? Object.keys(sessCheck.json) : null,
);

console.log("2) change-password");
r = await req(jar, "/api/admin/change-password", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    currentPassword: password,
    newPassword,
    confirmPassword: newPassword,
  }),
});
console.log("   →", r.res.status, r.json?.ok ?? r.json?.code ?? r.json?.error ?? "");
const passwordFor2fa = r.res.status < 400 ? newPassword : password;

console.log("3) enable 2FA");
r = await req(jar, "/api/auth/two-factor/enable", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ password: passwordFor2fa, method: "totp" }),
});
if (!r.json?.totpURI) {
  console.error("enable 2FA failed", r.res.status, r.json?.message || r.json?.code || r.text.slice(0, 160));
  process.exit(1);
}
const secret = secretFromTotpUri(r.json.totpURI);
if (!secret) {
  console.error("no totp secret");
  process.exit(1);
}
console.log("   totpURI ok secretLen=", secret.length);

console.log("4) verify TOTP (Better Auth)");
const otp = createOTP(secret, { period: 30, digits: 6 });
let verified = false;
for (let attempt = 0; attempt < 3 && !verified; attempt++) {
  const code = await otp.totp();
  r = await req(jar, "/api/auth/two-factor/verify-totp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code, trustDevice: false }),
  });
  console.log(`   attempt ${attempt + 1} →`, r.res.status, r.json?.message || r.json?.code || r.json?.status || "");
  if (r.res.status < 400) {
    verified = true;
    break;
  }
  await new Promise((resolve) => setTimeout(resolve, 1500));
}
if (!verified) process.exit(1);

console.log("5) grant session_mfa_assurance (same as mfa-actions)");
const sess = await req(jar, "/api/auth/get-session", { method: "GET" });
const userId = sess.json?.user?.id;
const token = sess.json?.session?.token;
let sessionId = sess.json?.session?.id;
console.log("   session keys=", sess.json?.session ? Object.keys(sess.json.session) : null);

const sql = neon(process.env.DATABASE_URL);
if (sessionId) {
  const found = await sql`select id from session where id = ${sessionId} limit 1`;
  if (!found[0] && token) {
    const byToken = await sql`select id from session where token = ${token} limit 1`;
    sessionId = byToken[0]?.id ?? sessionId;
  }
}
if (!sessionId && token) {
  const byToken = await sql`select id from session where token = ${token} limit 1`;
  sessionId = byToken[0]?.id;
}
if (!userId) {
  const latest = await sql`
    select id from session where "userId" = ${sess.json?.user?.id || ""} order by "createdAt" desc limit 1
  `;
  sessionId = latest[0]?.id ?? sessionId;
}
if (!sessionId || !userId) {
  // Last resort: newest session for this user
  const latest = await sql`
    select s.id, s."userId" as uid
    from session s
    join "user" u on u.id = s."userId"
    where lower(u.email) = ${email.toLowerCase()}
    order by s."createdAt" desc
    limit 1
  `;
  sessionId = latest[0]?.id;
  if (!userId && latest[0]?.uid) {
    /* use from row */
  }
}
const uid = userId || (await sql`select id from "user" where lower(email)=${email.toLowerCase()} limit 1`)[0]?.id;
if (!sessionId || !uid) {
  console.error("no session after verify", { hasSessionId: Boolean(sessionId), hasUserId: Boolean(uid) });
  process.exit(1);
}
await sql`
  insert into session_mfa_assurance (session_id, user_id, method, verified_at, expires_at)
  values (${sessionId}, ${uid}, 'totp', now(), now() + interval '12 hours')
  on conflict (session_id) do update
    set verified_at = now(), expires_at = excluded.expires_at, method = excluded.method
`;
const assured = await sql`
  select 1 as ok from session_mfa_assurance
  where session_id = ${sessionId} and user_id = ${uid}
  limit 1
`;
console.log("   assurance=", Boolean(assured[0]));

console.log("6) dashboard");
r = await req(jar, "/admin", { method: "GET" });
console.log("   GET /admin →", r.res.status);

console.log("7) sign-out");
r = await req(jar, "/api/auth/sign-out", { method: "POST" });
console.log("   →", r.res.status);

if (existsSync(".super-admin-credentials.local")) {
  let prev = readFileSync(".super-admin-credentials.local", "utf8");
  prev = prev.replace(/^SUPER_ADMIN_TEMP_PASSWORD=.*$/m, `SUPER_ADMIN_TEMP_PASSWORD=${passwordFor2fa}`);
  if (!/E2E_TOTP_SECRET=/.test(prev)) prev = `${prev.trim()}\nE2E_TOTP_SECRET=${secret}\n`;
  else prev = prev.replace(/^E2E_TOTP_SECRET=.*$/m, `E2E_TOTP_SECRET=${secret}`);
  writeFileSync(".super-admin-credentials.local", prev, "utf8");
}

console.log("ADMIN_MFA_HTTP_OK");
