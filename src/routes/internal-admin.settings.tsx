import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AdminText, AdminArea, AdminToggle } from "@/components/admin/AdminFields";
import { writeAuditLog, type Json } from "@/lib/ops";
import { getSql } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/session";
import { isAdminRole } from "@/lib/roles";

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

async function assertAdmin() {
  const session = await getSessionFromRequest();
  if (!session || !isAdminRole(session.role)) throw new Error("Unauthorized");
  return session;
}

const loadSiteSettings = createServerFn({ method: "GET" }).handler(async () => {
  await assertAdmin();
  const sql = getSql();
  const rows = await sql`
    select value from site_settings where key = 'site' limit 1
  `;
  const raw = rows[0]?.value;
  if (!raw || typeof raw !== "object") return null as SiteValue | null;
  const obj = raw as Partial<SiteValue> & { social?: Partial<SiteValue["social"]> };
  return {
    ...defaults,
    ...obj,
    social: { ...defaults.social, ...(obj.social || {}) },
  } satisfies SiteValue;
});

const saveSiteSettings = createServerFn({ method: "POST" })
  .validator((data: { value: SiteValue }) => data)
  .handler(async ({ data }) => {
    const session = await assertAdmin();
    const sql = getSql();
    const valueJson = JSON.stringify(data.value);
    await sql`
      insert into site_settings (key, value, updated_at)
      values ('site', ${valueJson}::jsonb, now())
      on conflict (key) do update
      set value = excluded.value, updated_at = now()
    `;
    await writeAuditLog({
      actorId: session.userId,
      action: "update",
      entity: "site_settings",
      entityId: null,
      diff: data.value as unknown as Json,
    });
    return { ok: true as const };
  });

function AdminSettings() {
  const [v, setV] = useState<SiteValue>(defaults);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadSiteSettings()
      .then((raw) => {
        if (raw) setV(raw);
      })
      .catch((err: unknown) => {
        toast.error(err instanceof Error ? err.message : "Failed to load settings.");
      })
      .finally(() => setLoading(false));
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveSiteSettings({ data: { value: v } });
      toast.success("Settings saved.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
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
