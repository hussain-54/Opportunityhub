import { Bookmark } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/use-auth";
import {
  getLocalSavedSlugs,
  isLocalSaved,
  toggleLocalSaved,
} from "@/lib/bookmarks";
import {
  fetchCloudBookmarkState,
  syncLocalBookmarks,
  toggleBookmarkBySlug,
} from "@/lib/public-actions";
import { cn } from "@/lib/utils";

type Props = {
  slug: string;
  className?: string;
  size?: "sm" | "md";
};

export function SaveButton({ slug, className, size = "sm" }: Props) {
  const { user } = useAuth();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSaved(isLocalSaved(slug));
  }, [slug]);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;

    (async () => {
      try {
        const state = await fetchCloudBookmarkState({ data: { slug } });
        if (!cancelled) setSaved(state.saved || isLocalSaved(slug));
      } catch {
        /* keep local state */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [slug, user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      const locals = getLocalSavedSlugs();
      if (!locals.length) return;
      await syncLocalBookmarks({ data: { slugs: locals } }).catch(() => undefined);
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  async function onToggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      if (user?.id) {
        const result = await toggleBookmarkBySlug({ data: { slug } });
        if (!result.ok || !result.cloud) {
          const next = toggleLocalSaved(slug);
          setSaved(next);
          toast.success(next ? "Saved on this device" : "Removed from saved");
          return;
        }
        const next = result.saved;
        const localHas = isLocalSaved(slug);
        if (next && !localHas) toggleLocalSaved(slug);
        if (!next && localHas) toggleLocalSaved(slug);
        setSaved(next);
        toast.success(next ? "Saved to your list" : "Removed from saved");
      } else {
        const next = toggleLocalSaved(slug);
        setSaved(next);
        toast.success(next ? "Saved on this device" : "Removed from saved");
      }
    } catch (err: any) {
      toast.error(err?.message ?? "Could not update saved list");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={busy}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved" : "Save opportunity"}
      className={cn(
        "inline-flex items-center justify-center rounded-xl border border-rule bg-surface text-navy transition-colors hover:border-bridge hover:text-bridge focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bridge",
        size === "sm" ? "h-8 w-8" : "h-10 w-10",
        saved && "border-bridge bg-bridge-soft text-bridge",
        className,
      )}
    >
      <Bookmark className={cn(size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4", saved && "fill-current")} />
    </button>
  );
}
