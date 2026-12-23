import { useEffect, useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { resolveImage } from "@/lib/images";
import { MediaPickerButton } from "@/components/admin/MediaPicker";
import { signAdminMediaUrl } from "@/lib/admin-media-fns";
import { ADMIN_IMAGE_TYPES, validateAdminImageFile } from "@/lib/image-upload-limits";

interface Props {
  value: string;
  onChange: (url: string) => void;
  uploadEndpoint?: string;
}

export function ImageUploader({ value, onChange, uploadEndpoint = "/api/admin/upload-image" }: Props) {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [signError, setSignError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setSignError("");
    if (!value.startsWith("r2:")) {
      setPreview(null);
      return;
    }
    void signAdminMediaUrl({ data: { ref: value } })
      .then((result) => {
        if (cancelled) return;
        if (result.url) {
          setPreview(result.url);
          return;
        }
        setPreview(null);
        setSignError(
          result.configured
            ? "Could not preview this private image."
            : "R2 is not configured, so private images cannot be previewed. You can still save the listing.",
        );
      })
      .catch(() => {
        if (!cancelled) {
          setPreview(null);
          setSignError("Could not preview this private image.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [value]);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const invalid = validateAdminImageFile(file);
    if (invalid) {
      toast.error(invalid);
      e.target.value = "";
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("alt", file.name);
      const res = await fetch(uploadEndpoint, {
        method: "POST",
        credentials: "include",
        body,
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        ref?: string;
        url?: string;
        error?: string;
      } | null;
      if (!res.ok || !json?.ref) {
        const msg = json?.error || "Upload failed.";
        if (/R2 not configured|R2_ACCOUNT_ID|R2_ACCESS_KEY/i.test(msg)) {
          throw new Error(
            "R2 not configured — uploads are disabled until R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET are set.",
          );
        }
        throw new Error(msg);
      }
      onChange(json.ref);
      setPreview(json.url ?? null);
      toast.success("Image uploaded.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }

  const displaySrc = preview || (value.startsWith("r2:") ? "" : resolveImage(value));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={value}
          onChange={(e) => {
            setPreview(null);
            onChange(e.target.value);
          }}
          placeholder="r2:object-key, https://…, or seed filename"
          className="flex-1 min-w-[200px] border border-rule px-3 py-2 outline-none text-sm focus:border-navy"
        />
        <MediaPickerButton onPick={onChange} />
        <label className="cursor-pointer bg-navy px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-orange transition-colors">
          {busy ? "Uploading…" : "Upload"}
          <input
            type="file"
            accept={ADMIN_IMAGE_TYPES.join(",")}
            onChange={onFile}
            disabled={busy}
            className="hidden"
          />
        </label>
      </div>
      {displaySrc && (
        <div className="border border-rule p-2 inline-block bg-white">
          <img src={displaySrc} alt="" className="h-24 w-auto object-cover" />
        </div>
      )}
      {value.startsWith("r2:") && !preview && (
        <p className="text-xs text-ink-muted">
          {signError || "Stored as private R2 key; signed URL minted on page load."}
        </p>
      )}
    </div>
  );
}
