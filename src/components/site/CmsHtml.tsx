import { sanitizeHtml } from "@/lib/sanitize-html";

export function CmsHtml({ html, className = "" }: { html: string; className?: string }) {
  return (
    <div
      className={`prose prose-navy max-w-none space-y-4 text-ink-muted leading-relaxed [&_a]:text-bridge [&_h2]:font-display [&_h2]:text-navy [&_h3]:text-navy ${className}`}
      dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }}
    />
  );
}
