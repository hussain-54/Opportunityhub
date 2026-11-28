import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AdminText, AdminArea, AdminToggle } from "@/components/admin/AdminFields";
import { writeAuditLog } from "@/lib/ops";
import { useAuth } from "@/lib/use-auth";

export const Route = createFileRoute("/internal-admin/settings")({
  component: AdminSettings,
});

type SiteValue = {
  name: string;
  tagline: string;
  contact_email: string;
  newsletter_from: string;
  maintenance_mode: boolean;
  robots_extra: string;
  social: { twitter: string; linkedin: string; github: string };
};

const defaults: SiteValue = {
  name: "FutureBridge",
  tagline: "Global opportunities, verified and curated.",
  contact_email: "hello@futurebridge.app",
  newsletter_from: "FutureBridge <briefing@futurebridge.app>",
  maintenance_mode: false,
  robots_extra: "",
  social: { twitter: "", linkedin: "", github: "" },
};

function AdminSettings() {
  const { user } = useAuth();
  const [v, setV] = useState<SiteValue>(defaults);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase
      .from("site_settings")
      .select("value")
      .eq("key", "site")
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        if (data?.value && typeof data.value === "object") {
          const raw = data.value as Record<string, unknown>;
          setV({
            ...defaults,
            ...raw,
            social: { ...defaults.social, ...((raw.social as object) || {}) },
          } as SiteValue);
        }
        setLoading(false);
      });
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("site_settings").upsert({
      key: "site",
      value: v,
      updated_at: new Date().toISOString(),
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    await writeAuditLog({
      actorId: user?.id,
      action: "update",
      entity: "site_settings",
      entityId: null,
      diff: v as unknown as import("@/integrations/supabase/types").Json,
    });
    toast.success("Settings saved.");
  }

  if (loading) return <p className="text-ink-muted">Loading…</p>;

  return (
    <div className="max-w-2xl">
      <h2 className="font-display text-2xl font-bold text-navy">Site settings</h2>
      <p className="mt-1 text-sm text-ink-muted">Brand, contact, newsletter sender, robots extras.</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <AdminText label="Site name" value={v.name} onChange={(name) => setV({ ...v, name })} />
        <AdminText label="Tagline" value={v.tagline} onChange={(tagline) => setV({ ...v, tagline })} />
        <AdminText
          label="Contact email"
          value={v.contact_email}
          onChange={(contact_email) => setV({ ...v, contact_email })}
        />
        <AdminText
          label="Newsletter from"
          value={v.newsletter_from}
          onChange={(newsletter_from) => setV({ ...v, newsletter_from })}
        />
        <AdminText
          label="Twitter URL"
          value={v.social.twitter}
          onChange={(twitter) => setV({ ...v, social: { ...v.social, twitter } })}
        />
        <AdminText
          label="LinkedIn URL"
          value={v.social.linkedin}
          onChange={(linkedin) => setV({ ...v, social: { ...v.social, linkedin } })}
        />
        <AdminText
          label="GitHub URL"
          value={v.social.github}
          onChange={(github) => setV({ ...v, social: { ...v.social, github } })}
        />
        <AdminArea
          label="Extra robots.txt lines"
          value={v.robots_extra}
          onChange={(robots_extra) => setV({ ...v, robots_extra })}
          rows={4}
        />
        <AdminToggle
          label="Maintenance mode (disallow all crawlers)"
          checked={v.maintenance_mode}
          onChange={(maintenance_mode) => setV({ ...v, maintenance_mode })}
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-bridge disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save settings"}
        </button>
      </form>
    </div>
  );
}
