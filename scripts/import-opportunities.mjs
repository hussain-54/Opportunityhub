#!/usr/bin/env node
/**
 * Bulk-import opportunities from CSV or JSON.
 *
 * Usage:
 *   node scripts/import-opportunities.mjs ./data/opportunities.json
 *   node scripts/import-opportunities.mjs ./data/opportunities.csv
 *
 * Requires SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in env.
 * Rows are inserted as unpublished drafts (status=draft, published=false).
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { extname } from "node:path";

function slugify(input) {
  return String(input || "")
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = line.split(",").map((c) => c.trim());
    const row = {};
    headers.forEach((h, i) => {
      row[h] = cols[i] ?? "";
    });
    return row;
  });
}

function normalizeRow(row) {
  const title = row.title || row.Title;
  if (!title) return null;
  const overview = String(row.overview || row.summary || row.excerpt || "")
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    slug: row.slug || slugify(title),
    title,
    excerpt: (row.excerpt || overview[0] || "").slice(0, 280),
    image: row.image || "",
    category_slug: row.category_slug || row.category || "scholarships",
    country: row.country || "",
    deadline: row.deadline || null,
    funding: row.funding || "",
    organizer: row.organizer || row.organization || "",
    overview,
    eligibility: [],
    benefits: [],
    documents: [],
    process: [],
    official_url: row.official_url || row.url || "",
    featured: false,
    trending: false,
    published: false,
    status: "draft",
    reading_minutes: Number(row.reading_minutes) || 5,
    published_at: new Date().toISOString(),
  };
}

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node scripts/import-opportunities.mjs <file.json|file.csv>");
    process.exit(1);
  }
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
    process.exit(1);
  }

  const raw = readFileSync(file, "utf8");
  const rows = extname(file).toLowerCase() === ".csv" ? parseCsv(raw) : JSON.parse(raw);
  const list = (Array.isArray(rows) ? rows : []).map(normalizeRow).filter(Boolean);
  if (!list.length) {
    console.error("No rows to import");
    process.exit(1);
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  let ok = 0;
  for (const row of list) {
    const { error } = await supabase.from("opportunities").upsert(row, { onConflict: "slug" });
    if (error) console.error(`Fail ${row.slug}: ${error.message}`);
    else {
      ok += 1;
      console.log(`Imported draft: ${row.slug}`);
    }
  }
  console.log(`Done. ${ok}/${list.length} imported as drafts.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
