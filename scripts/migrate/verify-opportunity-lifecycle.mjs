#!/usr/bin/env node
/**
 * Disposable opportunity lifecycle against Neon (no mocks).
 * Creates draft → publish → verify public filter → unpublish → delete.
 */
import { readFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import ws from "ws";
import { Pool, neonConfig } from "@neondatabase/serverless";

neonConfig.webSocketConstructor = ws;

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

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL missing");
  process.exit(1);
}

const pool = new Pool({ connectionString: url });
const slug = `phase2b-opp-${Date.now()}`;
const id = randomUUID();

try {
  let cat = await pool.query(`select slug from categories limit 1`);
  if (!cat.rows[0]) {
    await pool.query(
      `insert into categories (slug, label, blurb) values ('phase2b-cat','Phase2B','temp') on conflict (slug) do nothing`,
    );
    cat = await pool.query(`select slug from categories where slug = 'phase2b-cat'`);
  }
  const categorySlug = cat.rows[0].slug;

  await pool.query(
    `insert into opportunities (
      id, slug, title, excerpt, image, category_slug, country, funding, organizer,
      eligibility, benefits, documents, process, overview, official_url,
      featured, trending, published, status, published_at
    ) values (
      $1::uuid, $2, $3, $4, '', $5, 'Testland', 'fully_funded', 'Phase2B Org',
      '{}', '{}', '{}', '{}', '{}', 'https://example.com',
      false, false, false, 'draft'::content_status, null
    )`,
    [id, slug, "Phase2B Disposable Opportunity", "Lifecycle test", categorySlug],
  );
  console.log("DRAFT_OK", slug);

  await pool.query(
    `update opportunities set published = true, status = 'published'::content_status, published_at = now() where id = $1::uuid`,
    [id],
  );
  const pub = await pool.query(
    `select slug from opportunities where published = true and slug = $1`,
    [slug],
  );
  if (!pub.rows[0]) throw new Error("published row not visible");
  console.log("PUBLISH_OK");

  await pool.query(
    `update opportunities set title = $2, published = true where id = $1::uuid`,
    [id, "Phase2B Disposable Opportunity Edited"],
  );
  const edited = await pool.query(`select title from opportunities where slug = $1`, [slug]);
  if (edited.rows[0]?.title !== "Phase2B Disposable Opportunity Edited") {
    throw new Error("edit did not persist");
  }
  console.log("EDIT_OK");

  await pool.query(
    `update opportunities set published = false, status = 'draft'::content_status where id = $1::uuid`,
    [id],
  );
  const gone = await pool.query(
    `select count(*)::int as n from opportunities where published = true and slug = $1`,
    [slug],
  );
  if (gone.rows[0].n !== 0) throw new Error("still public after unpublish");
  console.log("UNPUBLISH_OK");

  await pool.query(`delete from opportunities where id = $1::uuid`, [id]);
  const del = await pool.query(`select count(*)::int as n from opportunities where id = $1::uuid`, [
    id,
  ]);
  if (del.rows[0].n !== 0) throw new Error("delete failed");
  console.log("DELETE_OK");
  console.log("OPPORTUNITY_LIFECYCLE_OK");
} catch (err) {
  console.error(err?.message || err);
  try {
    await pool.query(`delete from opportunities where id = $1::uuid`, [id]);
  } catch {
    /* ignore */
  }
  process.exit(1);
} finally {
  await pool.end();
}
