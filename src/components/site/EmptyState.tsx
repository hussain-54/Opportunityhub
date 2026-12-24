type Props = {
  title: string;
  body: string;
};

export function EmptyState({ title, body }: Props) {
  return (
    <div className="border border-rule bg-surface px-6 py-12 text-center md:px-12">
      <p className="font-display text-2xl text-navy">{title}</p>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">{body}</p>
    </div>
  );
}
