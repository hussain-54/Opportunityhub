import { createFileRoute, Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getSql } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/session";
import { isAdminRole } from "@/lib/roles";

export const Route = createFileRoute("/internal-admin/seo")({
  component: AdminSeo,
});

type MissingUrl = { id: string; slug: string; title: string; published: boolean };
type CheckRow = {
  id: string;
  slug: string;
  title: string;
  url: string;
  ok: boolean;
  status: number | null;
  error?: string;
};

async function assertAdmin() {
  const session = await getSessionFromRequest();
  if (!session || !isAdminRole(session.role)) throw new Error("Unauthorized");
  return session;
}

const loadSeoOverview = createServerFn({ method: "GET" }).handler(async () => {
  await assertAdmin();
  const sql = getSql();
  const [countRows, oppRows] = await Promise.all([
    sql`select count(*)::int as count from redirects`,
    sql`
      select id, slug, title, published, official_url
      from opportunities
      order by updated_at desc
      limit 200
    `,
  ]);
  const redirectCount = Number((countRows[0] as { count?: number } | undefined)?.count ?? 0);
  const missing = (
    (oppRows as Array<MissingUrl & { official_url?: string | null }>) ?? []
  )
    .filter((row) => !row.official_url?.trim())
    .slice(0, 50)
    .map(({ id, slug, title, published }) => ({ id, slug, title, published }));
  return { redirectCount, missing };
});

function AdminSeo() {
  const [redirectCount, setRedirectCount] = useState(0);
  const [missing, setMissing] = useState<MissingUrl[]>([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [results, setResults] = useState<CheckRow[] | null>(null);

  useEffect(() => {
    loadSeoOverview()
      .then(({ redirectCount: count, missing: rows }) => {
        setRedirectCount(count);
        setMissing(rows);
      })
      .catch((err: unknown) => {
        toast.error(err instanceof Error ? err.message : "Failed to load SEO data.");
      })
      .finally(() => setLoading(false));
  }, []);

  async function runLinkCheck() {
    setChecking(true);
    setResults(null);
    try {
      const res = await fetch("/api/seo/check-links", {
        method: "POST",
        credentials: "include",
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Check failed");
      setResults(body.results as CheckRow[]);
      toast.success(`Checked ${body.checked} links · ${body.broken} issues`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Check failed");
    } finally {
      setChecking(false);
    }
  }

  if (loading) return <p className="text-ink-muted">Loading…</p>;

  const broken = (results ?? []).filter((r) => !r.ok);

  return (
    <div className="space-y-10">
      <div>
        <h2 className="font-display text-2xl font-bold text-navy">SEO tools</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Redirects, missing source URLs, and live official-link checks.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="border border-rule bg-white p-5">
          <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">Redirects</div>
          <div className="mt-2 font-display text-3xl font-bold text-navy">{redirectCount}</div>
          <Link to="/internal-admin/redirects" className="mt-3 inline-block text-sm font-semibold text-bridge hover:underline">
            Manage redirects
          </Link>
        </div>
        <div className="border border-rule bg-white p-5">
          <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">Sitemap</div>
          <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="mt-3 block text-sm font-semibold text-bridge hover:underline">
            Open sitemap.xml
          </a>
          <a href="/robots.txt" target="_blank" rel="noreferrer" className="mt-2 block text-sm font-semibold text-bridge hover:underline">
            Open robots.txt
          </a>
        </div>
        <div className="border border-rule bg-white p-5">
          <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">RSS</div>
          <a href="/feed.xml" target="_blank" rel="noreferrer" className="mt-3 block text-sm font-semibold text-bridge hover:underline">
            Open feed.xml
          </a>
        </div>
      </div>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-xl font-bold text-navy">Official URL checker</h3>
          <button
            type="button"
            disabled={checking}
            onClick={runLinkCheck}
            className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-bridge disabled:opacity-60"
          >
            {checking ? "Checking…" : "Check published links"}
          </button>
        </div>
        <p className="mb-4 text-sm text-ink-muted">
          HEAD/GET checks up to 40 published listings from the server (avoids browser CORS).
        </p>
        {results && (
          <div className="overflow-x-auto border border-rule bg-white">
            <table className="w-full text-sm">
              <thead className="bg-paper">
                <tr className="text-left font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                  <th className="p-3">Listing</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">URL</th>
                </tr>
              </thead>
              <tbody>
                {(broken.length ? broken : results).map((r) => (
                  <tr key={r.id} className="border-t border-rule">
                    <td className="p-3">
                      <Link
                        to="/opportunity/$slug"
                        params={{ slug: r.slug }}
                        className="font-semibold text-navy hover:text-bridge"
                      >
                        {r.title}
                      </Link>
                    </td>
                    <td className="p-3 font-mono text-xs">
                      {r.ok ? (
                        <span className="text-success">{r.status ?? "OK"}</span>
                      ) : (
                        <span className="text-danger">{r.status ?? r.error ?? "fail"}</span>
                      )}
                    </td>
                    <td className="p-3 max-w-md truncate font-mono text-xs text-ink-muted">{r.url || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {broken.length > 0 && (
              <p className="border-t border-rule p-3 text-xs text-ink-muted">
                Showing {broken.length} issue{broken.length === 1 ? "" : "s"} of {results.length} checked.
              </p>
            )}
          </div>
        )}
      </section>

      <section>
        <h3 className="font-display text-xl font-bold text-navy">Missing official URL</h3>
        {missing.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">All listings have an official URL.</p>
        ) : (
          <ul className="mt-3 divide-y divide-rule border border-rule bg-white">
            {missing.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <span className="font-semibold text-navy">{m.title}</span>
                <span className="font-mono text-[10px] uppercase text-ink-muted">
                  {m.published ? "published" : "draft"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
