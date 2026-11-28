#!/usr/bin/env node
/**
 * Print a new ADMIN_BASE_PATH and remind to update Vercel + redeploy.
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
console.log("New ADMIN_BASE_PATH:");
console.log(`  ${path}`);
console.log("");
console.log("Next steps:");
console.log("  1. Set ADMIN_BASE_PATH in Vercel project env (Production + Preview).");
console.log("  2. Set the same value in local .env.local (never commit it).");
console.log("  3. Redeploy production.");
console.log("  4. Update bookmarks / password manager entry for the admin URL.");
console.log("  5. Confirm /admin and /internal-admin still return 404.");
console.log("");
