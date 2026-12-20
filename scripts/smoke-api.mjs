#!/usr/bin/env node
/** Hit local endpoints with hard timeouts. Exit 1 if any hang or non-OK. */
const base = process.env.SMOKE_BASE_URL || "http://127.0.0.1:3000";
const timeoutMs = Number(process.env.SMOKE_TIMEOUT_MS || 15000);

async function hit(path, init = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  const started = Date.now();
  try {
    const res = await fetch(`${base}${path}`, { ...init, signal: ctrl.signal });
    const text = await res.text();
    const ms = Date.now() - started;
    console.log(`${init.method || "GET"} ${path} → ${res.status} (${ms}ms) ${text.slice(0, 120).replace(/\s+/g, " ")}`);
    return { ok: res.status < 500, status: res.status, ms };
  } catch (err) {
    const ms = Date.now() - started;
    console.error(`${init.method || "GET"} ${path} → FAIL (${ms}ms) ${err.name}: ${err.message}`);
    return { ok: false, status: 0, ms };
  } finally {
    clearTimeout(t);
  }
}

const results = [];
results.push(await hit("/api/health"));
results.push(await hit("/api/health/deep"));
results.push(await hit("/api/auth/ok"));
results.push(
  await hit("/api/auth/precheck", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "smoke@example.com", action: "login" }),
  }),
);
results.push(await hit("/api/admin/upload-image", { method: "POST", body: new FormData() }));

const failed = results.filter((r) => !r.ok);
if (failed.length) {
  console.error(`SMOKE_FAIL ${failed.length}/${results.length}`);
  process.exit(1);
}
console.log(`SMOKE_OK ${results.length}/${results.length}`);
