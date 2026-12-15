#!/usr/bin/env node
/**
 * Upload local backups/storage/opportunity-images/* to Cloudflare R2.
 * Requires R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.
 */
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    if (process.env[m[1]]) continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
loadEnvFile(".env");
loadEnvFile(".env.local");

const accountId = process.env.R2_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const bucket = process.env.R2_BUCKET || "opportunity-images";
if (!accountId || !accessKeyId || !secretAccessKey) {
  console.error("Missing R2 credentials");
  process.exit(1);
}

const root = path.resolve("backups/storage/opportunity-images");
if (!existsSync(root)) {
  console.error(`Missing ${root} — run export-storage.mjs first`);
  process.exit(1);
}

const client = new S3Client({
  region: "auto",
  endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId, secretAccessKey },
});

function walk(dir, prefix = "") {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const key = prefix ? `${prefix}/${name}` : name;
    if (statSync(full).isDirectory()) out.push(...walk(full, key));
    else out.push({ full, key });
  }
  return out;
}

const files = walk(root);
let n = 0;
for (const { full, key } of files) {
  const body = readFileSync(full);
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
    }),
  );
  n += 1;
  console.log(`[ok] ${key} (${body.length})`);
}
console.log(`Uploaded ${n} objects to R2 bucket ${bucket}`);
