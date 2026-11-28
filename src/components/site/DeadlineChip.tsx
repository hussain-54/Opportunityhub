import type { DeadlineConfidence } from "@/data/opportunities";
import {
  confidenceBadgeLabel,
  deadlineChipClass,
  deadlineChipTone,
  deadlineLabel,
} from "@/lib/format";

type Props = {
  deadline?: string | null;
  rolling?: boolean;
  confidence?: DeadlineConfidence | null;
  note?: string | null;
  className?: string;
  showConfidence?: boolean;
};

export function DeadlineChip({
  deadline,
  rolling,
  confidence,
  note,
  className = "",
  showConfidence = true,
}: Props) {
  const isRolling = !!rolling || confidence === "rolling";
  const label = deadlineLabel(deadline, { rolling: isRolling });
  const tone = deadlineChipTone(deadline, { rolling: isRolling });
  const badge = showConfidence ? confidenceBadgeLabel(confidence) : null;
  const title = note?.trim() || undefined;

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`} title={title}>
      <span className={`font-mono text-xs font-bold ${deadlineChipClass(tone)}`}>{label}</span>
      {badge && (
        <span
          className="rounded-md bg-ink-muted/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-ink-muted"
          title={title}
        >
          {badge}
        </span>
      )}
    </span>
  );
}
