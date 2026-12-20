import type { DeadlineConfidence } from "@/data/opportunities";

function asIsoString(value: string | Date | null | undefined): string | null {
  if (value == null) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const s = String(value).trim();
  return s || null;
}

export function formatDate(
  iso: string | Date | null | undefined,
  opts?: Intl.DateTimeFormatOptions,
) {
  const raw = asIsoString(iso);
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    ...opts,
  });
}

export function shortDate(iso: string | Date | null | undefined) {
  const raw = asIsoString(iso);
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "—";
  return d
    .toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    })
    .toUpperCase();
}

/** Calendar-day difference using UTC midnight to reduce timezone flicker. */
export function daysUntil(iso: string | Date | null | undefined) {
  const raw = asIsoString(iso);
  if (!raw) return Number.NaN;
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) return Number.NaN;
  const today = new Date();
  const utcToday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const utcTarget = Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate());
  return Math.round((utcTarget - utcToday) / (1000 * 60 * 60 * 24));
}

export type DeadlineChipTone = "amber" | "red" | "grey" | "blue" | "default";

export function deadlineLabel(
  iso: string | null | undefined,
  opts?: { rolling?: boolean },
): string {
  if (opts?.rolling) return "Rolling";
  if (!iso?.trim()) return "Not announced";
  const days = daysUntil(iso);
  if (Number.isNaN(days)) return "Not announced";
  if (days < 0) return "Closed";
  if (days === 0) return "Closes today";
  if (days <= 30) return `${days} day${days === 1 ? "" : "s"} left`;
  return shortDate(iso);
}

export function deadlineChipTone(
  iso: string | null | undefined,
  opts?: { rolling?: boolean },
): DeadlineChipTone {
  if (opts?.rolling) return "blue";
  if (!iso?.trim()) return "grey";
  const days = daysUntil(iso);
  if (Number.isNaN(days)) return "grey";
  if (days < 0) return "grey";
  if (days === 0 || days <= 3) return "red";
  if (days <= 30) return "amber";
  return "default";
}

export function deadlineChipClass(tone: DeadlineChipTone): string {
  switch (tone) {
    case "amber":
      return "text-amber-700";
    case "red":
      return "text-danger";
    case "blue":
      return "text-sky-700";
    case "grey":
      return "text-ink-muted";
    default:
      return "text-navy";
  }
}

export function confidenceBadgeLabel(confidence?: DeadlineConfidence | null): string | null {
  if (!confidence || confidence === "sourced" || confidence === "rolling") return null;
  if (confidence === "estimated") return "Estimated";
  if (confidence === "conflicting") return "Conflicting";
  if (confidence === "unknown") return "Unconfirmed";
  return null;
}
