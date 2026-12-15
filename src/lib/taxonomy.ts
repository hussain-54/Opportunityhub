import { getSql } from "@/lib/db";

export interface Region {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
}

export interface Country {
  id: string;
  name: string;
  slug: string;
  iso2: string;
  regionId: string | null;
}

export interface DegreeLevel {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
}

export interface FieldOfStudy {
  id: string;
  name: string;
  slug: string;
}

export async function listRegions(): Promise<Region[]> {
  const sql = getSql();
  const rows = await sql`
    select id, name, slug, sort_order
    from regions
    order by sort_order asc
  `;
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    sortOrder: Number(r.sort_order),
  }));
}

export async function listCountries(regionSlug?: string): Promise<Country[]> {
  const sql = getSql();
  const rows = regionSlug
    ? await sql`
        select c.id, c.name, c.slug, c.iso2, c.region_id
        from countries c
        left join regions r on r.id = c.region_id
        where r.slug = ${regionSlug}
        order by c.name asc
      `
    : await sql`
        select id, name, slug, iso2, region_id
        from countries
        order by name asc
      `;
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    iso2: String(r.iso2),
    regionId: r.region_id == null ? null : String(r.region_id),
  }));
}

export async function listDegreeLevels(): Promise<DegreeLevel[]> {
  const sql = getSql();
  const rows = await sql`
    select id, name, slug, sort_order
    from degree_levels
    order by sort_order asc
  `;
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    sortOrder: Number(r.sort_order),
  }));
}

export async function listFieldsOfStudy(): Promise<FieldOfStudy[]> {
  const sql = getSql();
  const rows = await sql`
    select id, name, slug
    from fields_of_study
    order by name asc
  `;
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
  }));
}
