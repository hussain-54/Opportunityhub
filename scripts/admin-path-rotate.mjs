#!/usr/bin/env node
/**
 * Optional legacy ADMIN_BASE_PATH helper.
 * Staff console entry is conventional /admin/login; this only generates a
 * legacy secret segment for temporary 301 redirects if still configured.
 */
import { randomBytes } from "node:crypto";

function generate() {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = randomBytes(24);
  let out = "fb";
  for (let i = 0; i < 16; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

const path = generate();
console.log("");
console.log("Legacy ADMIN_BASE_PATH (optional — /admin/login is the real entry):");
console.log(`  ${path}`);
console.log("");
console.log("If set in Vercel, requests to /${path}/* permanently redirect to /admin/*.");
console.log("Preferred: use https://<domain>/admin/login and leave ADMIN_BASE_PATH unset.");
console.log("");
