import { Bookmark } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/use-auth";
import {
  getLocalSavedSlugs,
  isLocalSaved,
  syncLocalBookmarksToCloud,
  toggleCloudBookmark,
  toggleLocalSaved,
} from "@/lib/bookmarks";
import { supabase } from "@/integrations/supabase/client";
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
        const { data: op } = await supabase
          .from("opportunities")
          .select("id")
          .eq("slug", slug)
          .maybeSingle();
        if (!op?.id || cancelled) return;
        const { data } = await supabase
          .from("bookmarks")
          .select("opportunity_id")
          .eq("user_id", user.id)
          .eq("opportunity_id", op.id)
          .maybeSingle();
        if (!cancelled) setSaved(!!data || isLocalSaved(slug));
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
      const { data } = await supabase.from("opportunities").select("id, slug").in("slug", locals);
      if (cancelled || !data?.length) return;
      const map = Object.fromEntries(data.map((r) => [r.slug, r.id]));
      await syncLocalBookmarksToCloud(user.id, map).catch(() => undefined);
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
        const { data: op } = await supabase
          .from("opportunities")
          .select("id")
          .eq("slug", slug)
          .maybeSingle();
        if (!op?.id) {
          const next = toggleLocalSaved(slug);
          setSaved(next);
          toast.success(next ? "Saved on this device" : "Removed from saved");
          return;
        }
        const next = await toggleCloudBookmark(user.id, op.id);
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
