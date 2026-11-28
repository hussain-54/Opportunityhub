import { useEffect, useState } from "react";
import { listActivePartners } from "@/lib/ops";

type Partner = {
  id: string;
  name: string;
  logo_url: string | null;
  website_url: string | null;
};

export function Partners() {
  const [rows, setRows] = useState<Partner[]>([]);

  useEffect(() => {
    listActivePartners().then((data) => setRows(data as Partner[]));
  }, []);

  if (!rows.length) return null;

  return (
    <section className="border-t border-rule py-14">
      <div className="container-prose">
        <p className="eyebrow text-ink-muted/70 text-center">Partners</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-8 md:gap-12">
          {rows.map((p) => {
            const inner = p.logo_url ? (
              <img src={p.logo_url} alt={p.name} className="h-10 w-auto max-w-[140px] object-contain opacity-80" />
            ) : (
              <span className="font-display text-lg font-semibold text-navy/70">{p.name}</span>
            );
            return p.website_url ? (
              <a
                key={p.id}
                href={p.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-opacity hover:opacity-100"
              >
                {inner}
              </a>
            ) : (
              <div key={p.id}>{inner}</div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
