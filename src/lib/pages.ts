import { supabase } from "@/integrations/supabase/client";

export type CmsPage = {
  slug: string;
  title: string;
  contentHtml: string;
};

export async function getPublishedPage(slug: string): Promise<CmsPage | null> {
  const { data, error } = await supabase
    .from("pages")
    .select("slug, title, content_html, status")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error || !data) return null;
  if (!data.content_html?.trim()) return null;

  return {
    slug: data.slug,
    title: data.title,
    contentHtml: data.content_html,
  };
}
