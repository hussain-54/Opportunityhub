import { supabase } from "@/integrations/supabase/client";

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
  const { data, error } = await supabase
    .from("regions")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    sortOrder: r.sort_order,
  }));
}

export async function listCountries(regionSlug?: string): Promise<Country[]> {
  const { data, error } = await supabase
    .from("countries")
    .select("*, regions(slug)")
    .order("name", { ascending: true });
  if (error) throw error;
  const rows = (data ?? []).filter((r: any) =>
    regionSlug ? r.regions?.slug === regionSlug : true,
  );
  return rows.map((r: any) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    iso2: r.iso2,
    regionId: r.region_id,
  }));
}

export async function listDegreeLevels(): Promise<DegreeLevel[]> {
  const { data, error } = await supabase
    .from("degree_levels")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    sortOrder: r.sort_order,
  }));
}

export async function listFieldsOfStudy(): Promise<FieldOfStudy[]> {
  const { data, error } = await supabase.from("fields_of_study").select("*").order("name", {
    ascending: true,
  });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
  }));
}
