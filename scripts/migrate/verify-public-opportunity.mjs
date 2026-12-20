#!/usr/bin/env node
/** Publish a disposable opportunity, fetch public listing/detail, then delete. */
import { readFileSync, existsSync } from "node:fs";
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

const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const sql = neon(process.env.DATABASE_URL);
const slug = `ops-preview-${Date.now()}`;

const cat = await sql`select slug from categories limit 1`;
if (!cat[0]?.slug) {
  console.error("NO_CATEGORY");
  process.exit(1);
}

const inserted = await sql`
  insert into opportunities (
    slug, title, excerpt, category_slug, status, published, published_at
  ) values (
    ${slug},
    ${"Ops Preview Opportunity"},
    ${"Disposable publish visibility check"},
    ${cat[0].slug},
    'published',
    true,
    now()
  )
  returning id, slug, published
`;
console.log("INSERTED", inserted[0]?.slug, "published=", inserted[0]?.published);

const list = await fetch(`${base}/opportunities`);
const listHtml = await list.text();
console.log("LIST", list.status, "containsSlug=", listHtml.includes(slug) || listHtml.includes("Ops Preview Opportunity"));

const detail = await fetch(`${base}/opportunity/${slug}`);
const detailHtml = await detail.text();
console.log("DETAIL", detail.status, "containsTitle=", detailHtml.includes("Ops Preview Opportunity"));

await sql`update opportunities set published = false, status = 'draft' where slug = ${slug}`;
const hidden = await fetch(`${base}/opportunity/${slug}`);
const hiddenHtml = await hidden.text();
console.log("UNPUBLISHED DETAIL", hidden.status, "stillTitle=", hiddenHtml.includes("Ops Preview Opportunity"));

await sql`delete from opportunities where slug = ${slug}`;
console.log("PUBLIC_OPP_CHECK_DONE");
