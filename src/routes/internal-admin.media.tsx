import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";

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

function AdminMedia() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploaded, setUploaded] = useState("");

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from("media").select("*").order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setRows((data as Row[]) ?? []);
    setLoading(false);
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
    const { error } = await supabase.from("media").delete().eq("id", row.id);
    if (error) return toast.error(error.message);
    toast.success("Deleted.");
    load();
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="font-display text-2xl font-bold text-navy">Media library</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Uploads from opportunity editors are cataloged here when the media table is available.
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
