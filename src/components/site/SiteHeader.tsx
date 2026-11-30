import { Link, useNavigate } from "@tanstack/react-router";
import { Bookmark, ChevronDown, Menu, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BrandLogo } from "@/components/site/BrandLogo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/utils";

type DropdownLink = {
  label: string;
  to?: "/opportunities" | "/blog" | "/category/$slug" | "/region/$slug" | "/about" | "/contact" | "/deadlines";
  params?: { slug: string };
  search?: Record<string, string | boolean | undefined>;
  href?: string;
  note?: string;
};

const scholarshipLinks: DropdownLink[] = [
  {
    label: "Fully Funded",
    to: "/opportunities",
    search: { category: "scholarships", fundingType: "fully_funded" },
  },
  {
    label: "Open Now",
    to: "/opportunities",
    search: { category: "scholarships", fundingType: "fully_funded", status: "open" },
  },
  {
    label: "Undergraduate",
    to: "/opportunities",
    search: { category: "scholarships", level: "bachelor", fundingType: "fully_funded" },
  },
  {
    label: "Master's",
    to: "/opportunities",
    search: { category: "scholarships", level: "master", fundingType: "fully_funded" },
  },
  {
    label: "PhD",
    to: "/opportunities",
    search: { category: "scholarships", level: "phd", fundingType: "fully_funded" },
  },
  {
    label: "MBA",
    to: "/opportunities",
    search: { category: "scholarships", q: "mba", fundingType: "fully_funded" },
  },
  {
    label: "Government",
    to: "/opportunities",
    search: { category: "scholarships", q: "government", fundingType: "fully_funded" },
  },
  {
    label: "Top Verified",
    to: "/opportunities",
    search: { category: "scholarships", fundingType: "fully_funded", verified: true },
  },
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

const opportunityColumns: { title: string; items: DropdownLink[] }[] = [
  {
    title: "Career & study",
    items: [
      { label: "Fellowships", to: "/category/$slug", params: { slug: "fellowships" } },
      { label: "Internships", to: "/category/$slug", params: { slug: "internships" } },
      { label: "Grants", to: "/category/$slug", params: { slug: "grants" } },
      { label: "Exchange Programs", to: "/opportunities", search: { q: "exchange" } },
    ],
  },
  {
    title: "Programs",
    items: [
      { label: "Summer Programs", to: "/category/$slug", params: { slug: "summer-programs" } },
      { label: "Conferences", to: "/category/$slug", params: { slug: "conferences" } },
      { label: "Competitions", to: "/category/$slug", params: { slug: "competitions" } },
      { label: "Youth Forums", to: "/opportunities", search: { q: "youth forum" } },
    ],
  },
  {
    title: "More",
    items: [
      { label: "Accelerators", to: "/category/$slug", params: { slug: "accelerators" } },
      { label: "Awards", to: "/category/$slug", params: { slug: "awards" } },
      { label: "Free Online Courses", to: "/category/$slug", params: { slug: "courses" } },
      { label: "United Nations", to: "/opportunities", search: { q: "united nations" } },
    ],
  },
];

function DropdownItem({
  item,
  onClick,
  className,
}: {
  item: DropdownLink;
  onClick?: () => void;
  className?: string;
}) {
  if (item.to === "/category/$slug" || item.to === "/region/$slug") {
    return (
      <Link to={item.to} params={item.params!} onClick={onClick} className={className} role="menuitem">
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
  if (item.to === "/blog" || item.to === "/about" || item.to === "/contact" || item.to === "/deadlines") {
    return (
      <Link to={item.to} onClick={onClick} className={className} role="menuitem">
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

function MegaPanel({
  open,
  id,
  onClose,
  children,
  wide,
}: {
  open: boolean;
  id: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div
      id={id}
      role="menu"
      className={cn(
        "absolute left-0 top-full z-50 border border-rule bg-surface shadow-md",
        wide ? "w-[min(36rem,calc(100vw-2rem))] p-4" : "min-w-[14rem] py-2",
      )}
      onMouseLeave={onClose}
    >
      {children}
    </div>
  );
}

function NavMenu({
  label,
  primary,
  wide,
  children,
}: {
  label: string;
  primary?: boolean;
  wide?: boolean;
  children: (api: { close: () => void; id: string; open: boolean }) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const close = () => setOpen(false);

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
          open && "text-bridge",
        )}
      >
        {label}
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </button>
      <MegaPanel open={open} id={id} onClose={close} wide={wide}>
        {children({ close, id, open })}
      </MegaPanel>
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
const menuItemClass = "block px-3 py-2 text-sm text-ink hover:bg-navy-soft hover:text-navy";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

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

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    const query = q.trim();
    setSearchOpen(false);
    setOpen(false);
    void navigate({
      to: "/opportunities",
      search: {
        q: query || undefined,
        fundingType: "fully_funded",
        status: "open",
      },
    });
  }

  return (
    <header className="sticky top-0 z-50 border-b border-rule bg-paper/95 backdrop-blur-sm">
      <div className="container-prose flex h-14 items-center justify-between gap-3 md:h-16">
        <div className="flex min-w-0 items-center gap-5">
          <BrandLogo />
          <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Primary">
            <Link to="/" className="px-2.5 py-2 text-sm font-medium text-ink-muted hover:text-bridge">
              Home
            </Link>
            <NavMenu label="Scholarships" primary>
              {({ close }) => (
                <>
                  {scholarshipLinks.map((item) => (
                    <DropdownItem
                      key={item.label}
                      item={item}
                      onClick={close}
                      className={menuItemClass}
                    />
                  ))}
                </>
              )}
            </NavMenu>
            <NavMenu label="Opportunities" wide>
              {({ close }) => (
                <div className="grid gap-4 sm:grid-cols-3">
                  {opportunityColumns.map((col) => (
                    <div key={col.title}>
                      <p className="eyebrow mb-2 px-1 text-ink-muted">{col.title}</p>
                      <div className="flex flex-col">
                        {col.items.map((item) => (
                          <DropdownItem
                            key={item.label}
                            item={item}
                            onClick={close}
                            className={menuItemClass}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </NavMenu>
            <NavMenu label="Regions">
              {({ close }) => (
                <>
                  {regionLinks.map((item) => (
                    <DropdownItem
                      key={item.label}
                      item={item}
                      onClick={close}
                      className={menuItemClass}
                    />
                  ))}
                </>
              )}
            </NavMenu>
            <Link to="/blog" className="px-2.5 py-2 text-sm font-medium text-ink-muted hover:text-bridge">
              Guidelines
            </Link>
            <Link to="/about" className="px-2.5 py-2 text-sm font-medium text-ink-muted hover:text-bridge">
              About
            </Link>
            <Link to="/contact" className="px-2.5 py-2 text-sm font-medium text-ink-muted hover:text-bridge">
              Contact
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Open search"
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((v) => !v)}
            className="grid h-9 w-9 place-items-center text-ink-muted hover:text-navy"
          >
            <Search className="h-4 w-4" />
          </button>
          <Link
            to="/saved"
            aria-label="Saved opportunities"
            className="grid h-9 w-9 place-items-center text-ink-muted hover:text-navy"
          >
            <Bookmark className="h-4 w-4" />
          </Link>
          <ThemeToggle />
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="grid h-9 w-9 place-items-center text-navy xl:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="border-t border-rule bg-surface">
          <form onSubmit={onSearch} className="container-prose flex items-center gap-2 py-3">
            <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
            <label className="sr-only" htmlFor="header-search">
              Search opportunities
            </label>
            <input
              ref={searchRef}
              id="header-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by title, country, organization…"
              className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
            />
            <button
              type="submit"
              className="rounded bg-navy px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-bridge"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 top-14 z-40 bg-paper xl:hidden" role="dialog" aria-modal="true">
          <div className="container-prose flex h-full max-h-[calc(100vh-3.5rem)] flex-col overflow-y-auto py-4">
            <form onSubmit={onSearch} className="mb-4 flex gap-2 border border-rule bg-surface p-2">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search opportunities…"
                className="min-w-0 flex-1 bg-transparent px-2 text-sm outline-none"
              />
              <button type="submit" className="rounded bg-navy px-3 py-2 text-xs font-semibold text-white">
                Go
              </button>
            </form>
            <Link to="/" onClick={() => setOpen(false)} className={cn(itemClass, "font-semibold text-navy")}>
              Home
            </Link>
            <MobileGroup label="Scholarships" defaultOpen>
              {scholarshipLinks.map((item) => (
                <DropdownItem key={item.label} item={item} onClick={() => setOpen(false)} className={itemClass} />
              ))}
            </MobileGroup>
            <MobileGroup label="Opportunities">
              {opportunityColumns.flatMap((c) => c.items).map((item) => (
                <DropdownItem key={item.label} item={item} onClick={() => setOpen(false)} className={itemClass} />
              ))}
            </MobileGroup>
            <MobileGroup label="Regions">
              {regionLinks.map((item) => (
                <DropdownItem key={item.label} item={item} onClick={() => setOpen(false)} className={itemClass} />
              ))}
            </MobileGroup>
            <Link to="/blog" onClick={() => setOpen(false)} className={itemClass}>
              Guidelines
            </Link>
            <Link to="/about" onClick={() => setOpen(false)} className={itemClass}>
              About
            </Link>
            <Link to="/contact" onClick={() => setOpen(false)} className={itemClass}>
              Contact
            </Link>
            <Link to="/deadlines" onClick={() => setOpen(false)} className={itemClass}>
              Deadlines
            </Link>
            <Link to="/saved" onClick={() => setOpen(false)} className={itemClass}>
              Saved
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
