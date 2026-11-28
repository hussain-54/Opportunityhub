import type { ReactNode } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { CmsHtml } from "@/components/site/CmsHtml";
import type { CmsPage } from "@/lib/pages";

export function LegalPage({
  eyebrow = "Legal",
  fallbackTitle,
  cms,
  children,
}: {
  eyebrow?: string;
  fallbackTitle: string;
  cms: CmsPage | null;
  children: ReactNode;
}) {
  return (
    <SiteLayout>
      <article className="container-prose max-w-3xl py-16">
        <span className="eyebrow text-bridge">{eyebrow}</span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-navy md:text-5xl">
          {cms?.title || fallbackTitle}
        </h1>
        {cms ? (
          <div className="mt-10">
            <CmsHtml html={cms.contentHtml} />
          </div>
        ) : (
          <div className="mt-10 space-y-6 text-ink-muted leading-relaxed">{children}</div>
        )}
      </article>
    </SiteLayout>
  );
}
