#!/usr/bin/env node
/**
 * Import FutureBridge seed opportunities (published test data).
 *
 * Usage:
 *   node scripts/import-seed.mjs [path/to/seed.json]
 *
 * Env: SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) + SUPABASE_SERVICE_ROLE_KEY
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  SeedFileSchema,
  trimDeep,
  labelFromSlug,
  slugify,
  fundingTypeFromSeed,
  fundingLabel,
  levelSlug,
  levelName,
  ISO2_META,
  buildContentHtml,
  buildFaqs,
  clip,
} from "./seed-lib.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const DEFAULT_FILE = resolve(__dirname, "data/futurebridge-seed-opportunities.json");

function loadEnvFile() {
  const path = resolve(ROOT, ".env");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadEnvFile();

function getClient() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (add the service role key to .env)");
    process.exit(1);
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

async function ensureRegion(supabase, slug, name) {
  const { data } = await supabase.from("regions").select("id").eq("slug", slug).maybeSingle();
  if (data?.id) return data.id;
  const { data: created, error } = await supabase
    .from("regions")
    .insert({ slug, name: name || labelFromSlug(slug), sort_order: 99 })
    .select("id")
    .single();
  if (error) throw new Error(`region ${slug}: ${error.message}`);
  return created.id;
}

async function ensureCountry(supabase, iso2) {
  const code = String(iso2 || "XX").toUpperCase();
  const { data } = await supabase.from("countries").select("id,name").eq("iso2", code).maybeSingle();
  if (data?.id) return data;
  const meta = ISO2_META[code] || { name: code, region: "global" };
  const regionId = await ensureRegion(supabase, meta.region, labelFromSlug(meta.region));
  const { data: created, error } = await supabase
    .from("countries")
    .insert({
      name: meta.name,
      slug: slugify(meta.name),
      iso2: code,
      region_id: regionId,
    })
    .select("id,name")
    .single();
  if (error) {
    // race / unique
    const again = await supabase.from("countries").select("id,name").eq("iso2", code).maybeSingle();
    if (again.data?.id) return again.data;
    throw new Error(`country ${code}: ${error.message}`);
  }
  return created;
}

async function ensureCategory(supabase, slug) {
  const { data } = await supabase.from("categories").select("slug").eq("slug", slug).maybeSingle();
  if (data?.slug) return;
  const { error } = await supabase.from("categories").insert({
    slug,
    label: labelFromSlug(slug),
    icon: "Sparkles",
    blurb: `${labelFromSlug(slug)} opportunities on FutureBridge.`,
    sort_order: 50,
  });
  if (error && !error.message.includes("duplicate")) {
    throw new Error(`category ${slug}: ${error.message}`);
  }
}

async function ensureLevel(supabase, slug) {
  const { data } = await supabase.from("degree_levels").select("id").eq("slug", slug).maybeSingle();
  if (data?.id) return data.id;
  const { data: created, error } = await supabase
    .from("degree_levels")
    .insert({ slug, name: levelName(slug), sort_order: 50 })
    .select("id")
    .single();
  if (error) {
    const again = await supabase.from("degree_levels").select("id").eq("slug", slug).maybeSingle();
    if (again.data?.id) return again.data.id;
    throw new Error(`level ${slug}: ${error.message}`);
  }
  return created.id;
}

async function ensureOrganization(supabase, name, officialUrl, isPlaceholder) {
  const slug = slugify(name);
  const website = isPlaceholder ? null : officialUrl;
  const { data: existing } = await supabase
    .from("organizations")
    .select("id,name")
    .eq("slug", slug)
    .maybeSingle();
  if (existing?.id) {
    if (website) {
      await supabase
        .from("organizations")
        .update({ website_url: website, is_active: true, updated_at: new Date().toISOString() })
        .eq("id", existing.id);
    }
    return existing;
  }
  const { data: byName } = await supabase.from("organizations").select("id,name").eq("name", name).maybeSingle();
  if (byName?.id) return byName;
  const { data: created, error } = await supabase
    .from("organizations")
    .insert({
      name,
      slug,
      website_url: website,
      is_active: true,
    })
    .select("id,name")
    .single();
  if (error) throw new Error(`org ${name}: ${error.message}`);
  return created;
}

async function syncLevels(supabase, opportunityId, levelIds) {
  await supabase.from("opportunity_levels").delete().eq("opportunity_id", opportunityId);
  if (!levelIds.length) return;
  const { error } = await supabase.from("opportunity_levels").insert(
    levelIds.map((level_id) => ({ opportunity_id: opportunityId, level_id })),
  );
  if (error) throw new Error(`levels junction: ${error.message}`);
}

async function syncFaqs(supabase, opportunityId, faqs) {
  await supabase.from("opportunity_faqs").delete().eq("opportunity_id", opportunityId);
  if (!faqs.length) return;
  const { error } = await supabase.from("opportunity_faqs").insert(
    faqs.map((f) => ({
      opportunity_id: opportunityId,
      question: f.question,
      answer: f.answer,
      sort_order: f.sort_order,
    })),
  );
  if (error) throw new Error(`faqs: ${error.message}`);
}

async function main() {
  const file = resolve(process.argv[2] || DEFAULT_FILE);
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const trimmed = trimDeep(raw);
  const parsed = SeedFileSchema.safeParse(trimmed);
  if (!parsed.success) {
    console.error("Seed validation failed:");
    for (const issue of parsed.error.issues.slice(0, 40)) {
      console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
    }
    console.error(`Total issues: ${parsed.error.issues.length}`);
    process.exit(1);
  }

  const rows = parsed.data.opportunities;
  console.log(`Validated ${rows.length} opportunities from ${file}`);

  const supabase = getClient();
  const now = new Date().toISOString();
  let ok = 0;

  // Ensure extra categories called out in the prompt
  for (const slug of [
    "workshops",
    "entrepreneurial-events",
    "high-school-scholarships",
    "post-doc-scholarships",
  ]) {
    await ensureCategory(supabase, slug);
  }

  for (const row of rows) {
    try {
      for (const cat of row.categories) await ensureCategory(supabase, cat);
      const primaryCategory = row.categories[0];
      const country = await ensureCountry(supabase, row.host_country_iso2);
      const org = await ensureOrganization(
        supabase,
        row.organization,
        row.official_url,
        row.official_url_is_placeholder,
      );
      const levelIds = [];
      for (const l of row.levels || []) {
        levelIds.push(await ensureLevel(supabase, levelSlug(l)));
      }

      const fundingType = fundingTypeFromSeed(row.funding);
      const isRolling =
        row.deadline_confidence === "rolling" || !!row.deadline_is_rolling;
      const contentHtml = buildContentHtml(row, {
        organizationName: org.name,
        countryName: country.name,
      });
      const faqs = buildFaqs(row);

      const payload = {
        slug: row.slug,
        title: row.title,
        excerpt: clip(row.summary, 280),
        image: "",
        category_slug: primaryCategory,
        country: country.name,
        host_country_id: country.id,
        organization_id: org.id,
        organizer: org.name,
        deadline: isRolling ? null : row.deadline || null,
        deadline_is_rolling: isRolling,
        deadline_confidence: row.deadline_confidence,
        deadline_note: row.deadline_note || null,
        source_url: row.source_url || null,
        official_url: row.official_url,
        official_url_is_placeholder: row.official_url_is_placeholder,
        application_fee_note: row.application_fee_note || null,
        funding_type: fundingType,
        funding: fundingLabel(fundingType),
        eligibility_summary: row.eligibility_summary || null,
        overview: [row.summary],
        content_html: contentHtml,
        eligibility: row.eligibility_summary ? [row.eligibility_summary] : [],
        benefits: [],
        documents: [],
        process: [],
        featured: !!row.is_featured,
        trending: false,
        published: true,
        status: "published",
        published_at: now,
        is_verified: false,
        needs_verification: true,
        is_test_data: true,
        reading_minutes: 5,
        seo_title: clip(row.title, 60),
        seo_description: clip(row.summary, 155),
        updated_at: now,
      };

      const { data: upserted, error } = await supabase
        .from("opportunities")
        .upsert(payload, { onConflict: "slug" })
        .select("id")
        .single();
      if (error) throw error;

      await syncLevels(supabase, upserted.id, levelIds);
      await syncFaqs(supabase, upserted.id, faqs);
      ok += 1;
      console.log(`✓ ${row.slug}`);
    } catch (err) {
      console.error(`✗ ${row.slug}: ${err.message || err}`);
    }
  }

  console.log(`\nImported ${ok}/${rows.length} opportunities (is_test_data=true, needs_verification=true).`);
  if (ok !== rows.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
