#!/usr/bin/env node
/**
 * Download objects from Supabase Storage bucket opportunity-images.
 * Requires: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
 */
import { createClient } from "@supabase/supabase-js";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const BUCKET = "opportunity-images";
const url = (process.env.SUPABASE_URL || "").trim();
const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const outDir = path.resolve("backups/storage", BUCKET);
await mkdir(outDir, { recursive: true });

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function listAll(prefix = "") {
  const { data, error } = await supabase.storage.from(BUCKET).list(prefix, {
    limit: 1000,
    sortBy: { column: "name", order: "asc" },
  });
  if (error) throw error;
  const files = [];
  for (const entry of data ?? []) {
    const full = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.id === null) {
      files.push(...(await listAll(full)));
    } else {
      files.push(full);
    }
  }
  return files;
}

const objects = await listAll();
const manifest = [];
for (const objectPath of objects) {
  const { data, error } = await supabase.storage.from(BUCKET).download(objectPath);
  if (error) {
    console.warn(`[skip] ${objectPath}: ${error.message}`);
    continue;
  }
  const buf = Buffer.from(await data.arrayBuffer());
  const dest = path.join(outDir, objectPath);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, buf);
  manifest.push({ path: objectPath, bytes: buf.length });
  console.log(`[ok] ${objectPath} (${buf.length})`);
}

await writeFile(
  path.resolve("backups/storage/_manifest.json"),
  JSON.stringify({ bucket: BUCKET, count: manifest.length, objects: manifest }, null, 2),
  "utf8",
);
console.log(`Downloaded ${manifest.length} objects`);
