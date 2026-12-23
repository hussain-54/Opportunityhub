import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { listMediaLibrary } from "@/lib/public-actions";

export const Route = createFileRoute("/blogger/media")({
  component: BloggerMediaPage,
});

function BloggerMediaPage() {
  const [value, setValue] = useState("");
  const [rows, setRows] = useState<{ id: string; url: string; alt_text: string | null }[]>([]);

  async function load() {
    const result = await listMediaLibrary();
    setRows(result.rows);
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-navy">Media library</h2>
      <ImageUploader
        value={value}
        onChange={(next) => {
          setValue(next);
          void load();
        }}
        uploadEndpoint="/api/blogger/upload-image"
      />
      <div className="grid gap-4 md:grid-cols-3">
        {rows.map((row) => (
          <div key={row.id} className="border border-rule bg-white p-3">
            <p className="truncate font-mono text-xs text-ink-muted">{row.alt_text || row.url}</p>
          </div>
        ))}
        {rows.length === 0 && <p className="text-sm text-ink-muted">No uploads yet.</p>}
      </div>
    </div>
  );
}
