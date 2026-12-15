import { useEffect, useState } from "react";
import { toast } from "sonner";
import { listMediaLibrary } from "@/lib/public-actions";
import { resolveImage } from "@/lib/images";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type MediaRow = {
  id: string;
  url: string;
  alt_text: string | null;
  created_at: string;
};

export function MediaPickerButton({ onPick }: { onPick: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<MediaRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    listMediaLibrary()
      .then((result) => {
        if (!result.ok) toast.error(result.error);
        setRows(result.rows);
      })
      .catch((err: unknown) => {
        toast.error(err instanceof Error ? err.message : "Could not load media.");
        setRows([]);
      })
      .finally(() => setLoading(false));
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="border border-rule px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-navy hover:border-navy"
      >
        Library
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[80vh] max-w-3xl overflow-y-auto border-rule bg-white sm:rounded-none">
          <DialogHeader>
            <DialogTitle className="font-display text-navy">Media library</DialogTitle>
          </DialogHeader>
          {loading ? (
            <p className="text-sm text-ink-muted">Loading…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-ink-muted">No media yet. Upload an image first.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {rows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className="border border-rule bg-paper p-2 text-left hover:border-navy"
                  onClick={() => {
                    onPick(row.url);
                    setOpen(false);
                  }}
                >
                  <img
                    src={resolveImage(row.url)}
                    alt={row.alt_text ?? ""}
                    className="h-24 w-full object-cover"
                  />
                  <span className="mt-1 block truncate font-mono text-[9px] text-ink-muted">
                    {row.alt_text || row.url}
                  </span>
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
