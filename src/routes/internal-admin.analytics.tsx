import { createFileRoute, Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { getSql } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/session";
import { isAdminRole } from "@/lib/roles";

export const Route = createFileRoute("/internal-admin/analytics")({
  component: AdminAnalytics,
});

type EventRow = {
  id: number;
  type: string;
  entity: string | null;
  entity_id: string | null;
  created_at: string;
};

type DayBucket = { day: string; views: number; apply_clicks: number };

async function assertAdmin() {
  const session = await getSessionFromRequest();
  if (!session || !isAdminRole(session.role)) throw new Error("Unauthorized");
  return session;
}

const loadAnalytics = createServerFn({ method: "GET" }).handler(async () => {
  await assertAdmin();
  const sql = getSql();
  const since = new Date();
  since.setDate(since.getDate() - 30);
  const sinceIso = since.toISOString();

  const events = (await sql`
    select id, type, entity, entity_id, created_at
    from events
    where created_at >= ${sinceIso}::timestamptz
    order by created_at asc
    limit 5000
  `) as EventRow[];

  const viewCounts = new Map<string, number>();
  for (const e of events) {
    if (e.type !== "view" || !e.entity_id) continue;
    viewCounts.set(e.entity_id, (viewCounts.get(e.entity_id) ?? 0) + 1);
  }
  const top = [...viewCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([id, count]) => ({ id, count }));

  let topViews: Array<{ id: string; count: number; title?: string; slug?: string }> = top;
  if (top.length) {
    const ids = top.map((t) => t.id);
    const ops = await sql`
      select id, title, slug
      from opportunities
      where id = any(${ids}::uuid[])
    `;
    const byId = new Map(
      (ops as Array<{ id: string; title: string; slug: string }>).map((o) => [o.id, o]),
    );
    topViews = top.map((t) => ({
      ...t,
      title: byId.get(t.id)?.title,
      slug: byId.get(t.id)?.slug,
    }));
  }

  return { events, topViews };
});

function AdminAnalytics() {
  const [rows, setRows] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [topViews, setTopViews] = useState<Array<{ id: string; count: number; title?: string; slug?: string }>>(
    [],
  );

  useEffect(() => {
    loadAnalytics()
      .then(({ events, topViews: top }) => {
        setRows(events);
        setTopViews(top);
      })
      .catch((err: unknown) => {
        toast.error(err instanceof Error ? err.message : "Failed to load analytics.");
      })
      .finally(() => setLoading(false));
  }, []);

  const chart: DayBucket[] = useMemo(() => {
    const map = new Map<string, DayBucket>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      map.set(key, { day: key.slice(5), views: 0, apply_clicks: 0 });
    }
    for (const e of rows) {
      const key = e.created_at.slice(0, 10);
      const bucket = map.get(key);
      if (!bucket) continue;
      if (e.type === "view") bucket.views += 1;
      if (e.type === "apply_click") bucket.apply_clicks += 1;
    }
    return [...map.values()];
  }, [rows]);

  const totals = useMemo(() => {
    let views = 0;
    let apply = 0;
    for (const e of rows) {
      if (e.type === "view") views += 1;
      if (e.type === "apply_click") apply += 1;
    }
    return { views, apply, events: rows.length };
  }, [rows]);

  const maxBar = Math.max(1, ...chart.map((d) => Math.max(d.views, d.apply_clicks)));

  if (loading) return <p className="text-ink-muted">Loading analytics…</p>;

  return (
    <div className="space-y-10">
      <div>
        <h2 className="font-display text-2xl font-bold text-navy">Analytics</h2>
        <p className="mt-1 text-sm text-ink-muted">Last 30 days from the lightweight `events` table.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Page views" value={totals.views} />
        <Stat label="Apply clicks" value={totals.apply} />
        <Stat label="All events" value={totals.events} />
      </div>

      <section className="border border-rule bg-white p-4">
        <h3 className="mb-4 font-display text-lg font-bold text-navy">Daily activity</h3>
        <div className="flex items-end gap-1 overflow-x-auto pb-2" style={{ minHeight: 220 }}>
          {chart.map((d) => (
            <div key={d.day} className="flex min-w-[18px] flex-1 flex-col items-center gap-1">
              <div className="flex w-full items-end justify-center gap-0.5" style={{ height: 160 }}>
                <div
                  className="w-[45%] rounded-t bg-bridge"
                  title={`${d.views} views`}
                  style={{ height: `${(d.views / maxBar) * 100}%`, minHeight: d.views ? 2 : 0 }}
                />
                <div
                  className="w-[45%] rounded-t bg-navy"
                  title={`${d.apply_clicks} apply clicks`}
                  style={{
                    height: `${(d.apply_clicks / maxBar) * 100}%`,
                    minHeight: d.apply_clicks ? 2 : 0,
                  }}
                />
              </div>
              <span className="font-mono text-[9px] text-ink-muted">{d.day}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-4 font-mono text-[10px] uppercase tracking-widest text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 bg-bridge" /> Views
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 bg-navy" /> Apply clicks
          </span>
        </div>
      </section>

      <section>
        <h3 className="font-display text-lg font-bold text-navy">Top opportunities by views</h3>
        {topViews.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">No view events yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-rule border border-rule bg-white">
            {topViews.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <div>
                  <div className="font-semibold text-navy">{t.title || t.id.slice(0, 8)}</div>
                  {t.slug && (
                    <Link
                      to="/opportunity/$slug"
                      params={{ slug: t.slug }}
                      className="font-mono text-xs text-bridge hover:underline"
                    >
                      /opportunity/{t.slug}
                    </Link>
                  )}
                </div>
                <span className="font-mono text-xs font-bold text-ink-muted">{t.count} views</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="border border-rule bg-white p-5">
      <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">{label}</div>
      <div className="mt-2 font-display text-3xl font-bold text-navy">{value}</div>
    </div>
  );
}
