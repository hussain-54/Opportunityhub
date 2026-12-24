import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";
import { getSql } from "@/lib/db";
import { requireConsoleAccess } from "@/lib/authorize";
import { deletePrivateObject } from "@/lib/r2";
import { resolveStoredMediaUrl } from "@/lib/media-url";

export const Route = createFileRoute("/internal-admin/media")({
  component: AdminMedia,
});

type Row = {
  id: string;
  url: string;
  path: string;
  alt_text: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
};

async function assertAdmin() {
  return requireConsoleAccess();
}

const listMedia = createServerFn({ method: "GET" }).handler(async () => {
  await assertAdmin();
  const sql = getSql();
  const rows = await sql`
    select id, url, path, alt_text, mime_type, size_bytes, created_at
    from media
    order by created_at desc
  `;
  const mapped = [];
  for (const row of rows as Row[]) {
    const signed = await resolveStoredMediaUrl(row.url);
    mapped.push({ ...row, url: signed || row.url });
  }
  return mapped;
});

const deleteMedia = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await assertAdmin();
    const sql = getSql();
    const found = (await sql`select path from media where id = ${data.id}::uuid`) as {
      path: string | null;
    }[];
    const path = found[0]?.path;
    await sql`delete from media where id = ${data.id}::uuid`;
    if (path) {
      try {
        await deletePrivateObject(path);
      } catch (err) {
        console.error("Failed to delete R2 object", path, err);
      }
    }
    return { ok: true as const };
  });

function AdminMedia() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploaded, setUploaded] = useState("");

  async function load() {
    setLoading(true);
    try {
      const data = await listMedia();
      setRows(data ?? []);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load media.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function onDelete(row: Row) {
    const ok = await confirmDanger({
      title: "Delete this media record?",
      description: "This cannot be undone.",
    });
    if (!ok) return;
    try {
      await deleteMedia({ data: { id: row.id } });
      toast.success("Deleted.");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="font-display text-2xl font-bold text-navy">Media library</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Uploads from opportunity editors are cataloged here when the media table is available.
          Requires Cloudflare R2 env vars; without them uploads show a clear error and the app keeps running.
        </p>
      </div>

      <div className="mb-8 max-w-xl rounded-2xl border border-rule bg-white p-4">
        <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">Upload</p>
        <ImageUploader
          value={uploaded}
          onChange={(url) => {
            setUploaded(url);
            load();
          }}
        />
      </div>

      {loading ? (
        <AdminListSkeleton />
      ) : rows.length === 0 ? (
        <p className="text-ink-muted">No media records yet.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <div key={r.id} className="overflow-hidden rounded-2xl border border-rule bg-white">
              <div className="aspect-video bg-navy-soft">
                <img src={r.url} alt={r.alt_text ?? ""} className="h-full w-full object-cover" />
              </div>
              <div className="flex items-start justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-navy">{r.alt_text || r.path}</p>
                  <p className="font-mono text-[10px] text-ink-muted">
                    {r.mime_type ?? "image"} · {r.size_bytes ? `${Math.round(r.size_bytes / 1024)} KB` : "—"}
                  </p>
                </div>
                <button type="button" onClick={() => onDelete(r)} className="p-2 text-danger">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
