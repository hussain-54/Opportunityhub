import { Link } from "@tanstack/react-router";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { BrandLogo } from "@/components/site/BrandLogo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { useSiteSettings } from "@/lib/site-settings";
import { cn } from "@/lib/utils";

type DropdownLink = {
  label: string;
  to?: "/opportunities" | "/blog" | "/category/$slug" | "/region/$slug";
  params?: { slug: string };
  search?: Record<string, string | boolean | undefined>;
  href?: string;
};

const scholarshipLinks: DropdownLink[] = [
  {
    label: "Fully Funded",
    to: "/opportunities",
    search: { category: "scholarships", fundingType: "fully_funded" },
  },
  { label: "Masters", to: "/opportunities", search: { category: "scholarships", level: "master", fundingType: "fully_funded" } },
  { label: "PhD", to: "/opportunities", search: { category: "scholarships", level: "phd", fundingType: "fully_funded" } },
  { label: "Bachelor", to: "/opportunities", search: { category: "scholarships", level: "bachelor", fundingType: "fully_funded" } },
  { label: "MBA", to: "/opportunities", search: { category: "scholarships", q: "mba", fundingType: "fully_funded" } },
  { label: "Government", to: "/opportunities", search: { category: "scholarships", q: "government", fundingType: "fully_funded" } },
  { label: "Top Scholarships", to: "/opportunities", search: { category: "scholarships", fundingType: "fully_funded", verified: true } },
];

const regionLinks: DropdownLink[] = [
  { label: "Africa", to: "/region/$slug", params: { slug: "africa" } },
  { label: "Asia", to: "/region/$slug", params: { slug: "asia" } },
  { label: "Europe", to: "/region/$slug", params: { slug: "europe" } },
  { label: "Middle East", to: "/region/$slug", params: { slug: "middle-east" } },
  { label: "North America", to: "/region/$slug", params: { slug: "north-america" } },
  { label: "Latin America", to: "/region/$slug", params: { slug: "latin-america" } },
  { label: "Oceania", to: "/region/$slug", params: { slug: "oceania" } },
];

const opportunityLinks: DropdownLink[] = [
  { label: "Fellowships", to: "/category/$slug", params: { slug: "fellowships" } },
  { label: "Grants", to: "/category/$slug", params: { slug: "grants" } },
  { label: "Internships", to: "/category/$slug", params: { slug: "internships" } },
  { label: "Summer Programs", to: "/category/$slug", params: { slug: "summer-programs" } },
  { label: "Competitions", to: "/category/$slug", params: { slug: "competitions" } },
  { label: "Conferences", to: "/category/$slug", params: { slug: "conferences" } },
  { label: "Free Online Courses", to: "/category/$slug", params: { slug: "courses" } },
  { label: "United Nations", to: "/opportunities", search: { q: "united nations" } },
  { label: "Awards", to: "/category/$slug", params: { slug: "awards" } },
  { label: "Accelerators", to: "/category/$slug", params: { slug: "accelerators" } },
];

function DropdownItem({ item, onClick, className }: { item: DropdownLink; onClick?: () => void; className?: string }) {
  if (item.to === "/category/$slug" || item.to === "/region/$slug") {
    return (
      <Link
        to={item.to}
        params={item.params!}
        onClick={onClick}
        className={className}
        role="menuitem"
      >
        {item.label}
      </Link>
    );
  }
  if (item.to === "/opportunities") {
    return (
      <Link to="/opportunities" search={item.search} onClick={onClick} className={className} role="menuitem">
        {item.label}
      </Link>
    );
  }
  if (item.to === "/blog") {
    return (
      <Link to="/blog" onClick={onClick} className={className} role="menuitem">
        {item.label}
      </Link>
    );
  }
  return (
    <a href={item.href ?? "#"} onClick={onClick} className={className} role="menuitem">
      {item.label}
    </a>
  );
}

function NavDropdown({
  label,
  items,
  primary,
}: {
  label: string;
  items: DropdownLink[];
  primary?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex items-center gap-1 px-2.5 py-2 text-sm transition-colors hover:text-bridge",
          primary ? "font-semibold text-navy" : "font-medium text-ink-muted",
        )}
      >
        {label}
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div
          id={id}
          role="menu"
          className="absolute left-0 top-full z-50 min-w-[12rem] border border-rule bg-surface py-1 shadow-sm"
        >
          {items.map((item) => (
            <DropdownItem
              key={item.label}
              item={item}
              onClick={() => setOpen(false)}
              className="block px-3 py-2 text-sm text-ink hover:bg-navy-soft hover:text-navy"
            />
          ))}
        </div>
      )}
    </div>
  );
}

function MobileGroup({
  label,
  children,
  defaultOpen,
}: {
  label: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(Boolean(defaultOpen));
  return (
    <div className="border-b border-rule">
      <button
        type="button"
        className="flex w-full items-center justify-between px-1 py-3 text-left text-sm font-semibold text-navy"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {label}
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="flex flex-col gap-0.5 pb-3">{children}</div>}
    </div>
  );
}

const itemClass = "rounded px-2 py-2 text-sm text-ink-muted hover:bg-navy-soft hover:text-navy";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { settings } = useSiteSettings();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const social = [
    { href: settings.social.twitter, label: "Twitter" },
    { href: settings.social.linkedin, label: "LinkedIn" },
    { href: settings.social.github, label: "GitHub" },
  ].filter((s) => s.href.trim());

  return (
    <header className="sticky top-0 z-50 border-b border-rule bg-paper">
      <div className="container-prose flex h-14 items-center justify-between gap-3 md:h-16">
        <div className="flex min-w-0 items-center gap-6">
          <BrandLogo />
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
            <Link to="/" className="px-2.5 py-2 text-sm font-medium text-ink-muted hover:text-bridge">
              Home
            </Link>
            <NavDropdown label="Scholarships" items={scholarshipLinks} primary />
            <NavDropdown label="Regions" items={regionLinks} />
            <NavDropdown label="Opportunities" items={opportunityLinks} />
            <Link to="/blog" className="px-2.5 py-2 text-sm font-medium text-ink-muted hover:text-bridge">
              Guidelines
            </Link>
            <Link to="/deadlines" className="px-2.5 py-2 text-sm font-medium text-ink-muted hover:text-bridge">
              Deadlines
            </Link>
            <Link to="/contact" className="px-2.5 py-2 text-sm font-medium text-ink-muted hover:text-bridge">
              Contact
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-1">
          <Link
            to="/opportunities"
            search={{ fundingType: "fully_funded" }}
            aria-label="Search scholarships"
            className="grid h-9 w-9 place-items-center text-ink-muted hover:text-navy"
          >
            <Search className="h-4 w-4" />
          </Link>
          {social.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={s.label}
              className="hidden h-9 items-center px-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted hover:text-bridge sm:inline-flex"
            >
              {s.label.slice(0, 2)}
            </a>
          ))}
          <ThemeToggle />
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="grid h-9 w-9 place-items-center text-navy lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 top-14 z-40 bg-paper lg:hidden" role="dialog" aria-modal="true">
          <div className="container-prose flex h-full max-h-[calc(100vh-3.5rem)] flex-col overflow-y-auto py-4">
            <Link to="/" onClick={() => setOpen(false)} className={cn(itemClass, "font-semibold text-navy")}>
              Home
            </Link>
            <MobileGroup label="Scholarships" defaultOpen>
              {scholarshipLinks.map((item) => (
                <DropdownItem key={item.label} item={item} onClick={() => setOpen(false)} className={itemClass} />
              ))}
            </MobileGroup>
            <MobileGroup label="Regions">
              {regionLinks.map((item) => (
                <DropdownItem key={item.label} item={item} onClick={() => setOpen(false)} className={itemClass} />
              ))}
            </MobileGroup>
            <MobileGroup label="Opportunities">
              {opportunityLinks.map((item) => (
                <DropdownItem key={item.label} item={item} onClick={() => setOpen(false)} className={itemClass} />
              ))}
            </MobileGroup>
            <Link to="/blog" onClick={() => setOpen(false)} className={itemClass}>
              Guidelines
            </Link>
            <Link to="/deadlines" onClick={() => setOpen(false)} className={itemClass}>
              Deadlines
            </Link>
            <Link to="/contact" onClick={() => setOpen(false)} className={itemClass}>
              Contact
            </Link>
            <Link to="/saved" onClick={() => setOpen(false)} className={itemClass}>
              Saved
            </Link>
            <Link
              to="/opportunities"
              search={{ fundingType: "fully_funded" }}
              onClick={() => setOpen(false)}
              className="mt-4 rounded bg-navy px-3 py-3 text-center text-sm font-semibold text-white"
            >
              Search scholarships
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
