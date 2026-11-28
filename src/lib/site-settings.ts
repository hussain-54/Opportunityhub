import { useEffect, useState } from "react";
import { getSiteSetting } from "@/lib/ops";
import {
  BRAND_NAME,
  BRAND_SITE_DESCRIPTION,
  BRAND_TAGLINE,
} from "@/lib/brand";

export type SiteSettingsValue = {
  name: string;
  tagline: string;
  contact_email: string;
  newsletter_from: string;
  maintenance_mode: boolean;
  robots_extra: string;
  social: { twitter: string; linkedin: string; github: string };
};

export const DEFAULT_SITE_SETTINGS: SiteSettingsValue = {
  name: BRAND_NAME,
  tagline: BRAND_TAGLINE,
  contact_email: "hello@futurebridge.app",
  newsletter_from: "FutureBridge <briefing@futurebridge.app>",
  maintenance_mode: false,
  robots_extra: "",
  social: { twitter: "", linkedin: "", github: "" },
};

export function normalizeSiteSettings(raw: unknown): SiteSettingsValue {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SITE_SETTINGS, social: { ...DEFAULT_SITE_SETTINGS.social } };
  const value = raw as Record<string, unknown>;
  const socialRaw = (value.social as Record<string, unknown> | undefined) ?? {};
  return {
    name: typeof value.name === "string" && value.name.trim() ? value.name : DEFAULT_SITE_SETTINGS.name,
    tagline:
      typeof value.tagline === "string" && value.tagline.trim()
        ? value.tagline
        : DEFAULT_SITE_SETTINGS.tagline,
    contact_email:
      typeof value.contact_email === "string" && value.contact_email.trim()
        ? value.contact_email
        : DEFAULT_SITE_SETTINGS.contact_email,
    newsletter_from:
      typeof value.newsletter_from === "string" && value.newsletter_from.trim()
        ? value.newsletter_from
        : DEFAULT_SITE_SETTINGS.newsletter_from,
    maintenance_mode: Boolean(value.maintenance_mode),
    robots_extra: typeof value.robots_extra === "string" ? value.robots_extra : "",
    social: {
      twitter: typeof socialRaw.twitter === "string" ? socialRaw.twitter : "",
      linkedin: typeof socialRaw.linkedin === "string" ? socialRaw.linkedin : "",
      github: typeof socialRaw.github === "string" ? socialRaw.github : "",
    },
  };
}

export async function loadSiteSettings(): Promise<SiteSettingsValue> {
  try {
    const raw = await getSiteSetting<unknown>("site");
    return normalizeSiteSettings(raw);
  } catch {
    return { ...DEFAULT_SITE_SETTINGS, social: { ...DEFAULT_SITE_SETTINGS.social } };
  }
}

/** Client hook — falls back to brand defaults while loading / on error. */
export function useSiteSettings() {
  const [settings, setSettings] = useState<SiteSettingsValue>(DEFAULT_SITE_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadSiteSettings()
      .then((next) => {
        if (!cancelled) setSettings(next);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { settings, loading, description: BRAND_SITE_DESCRIPTION };
}
