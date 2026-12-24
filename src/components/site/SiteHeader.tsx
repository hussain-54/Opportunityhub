import { Link, useNavigate } from "@tanstack/react-router";
import { Bookmark, ChevronDown, Menu, Search, UserRound, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BrandLogo } from "@/components/site/BrandLogo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { fetchPublicCategories } from "@/lib/public-content";
import type { Category } from "@/data/opportunities";
import { usePublicCategories } from "@/routes/__root";
import { cn } from "@/lib/utils";
import { BRAND_JOURNAL, BRAND_NEWS } from "@/lib/brand";

const PRIMARY_CATEGORY_SLUGS = [
  "scholarships",
  "fellowships",
  "internships",
  "grants",
  "jobs",
  "conferences",
  "competitions",
  "research",
  "study-abroad",
];

const regionLinks = [
  { slug: "africa", label: "Africa" },
  { slug: "asia", label: "Asia" },
  { slug: "europe", label: "Europe" },
  { slug: "middle-east", label: "Middle East" },
  { slug: "north-america", label: "North America" },
  { slug: "latin-america", label: "Latin America" },
  { slug: "oceania", label: "Oceania" },
  { slug: "global", label: "Worldwide" },
];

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
  children: (api: { close: () => void }) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const close = () => setOpen(false);

  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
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
        {children({ close })}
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
  const seededCats = usePublicCategories();
  const [cats, setCats] = useState<Category[]>(seededCats);
  const searchRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (seededCats.length > 0) {
      setCats(seededCats);
      return;
    }
    fetchPublicCategories()
      .then(setCats)
      .catch(() => setCats([]));
  }, [seededCats]);

  const slugSet = new Set(cats.map((c) => c.slug));
  const primaryCats = PRIMARY_CATEGORY_SLUGS.map((slug) => cats.find((c) => c.slug === slug)).filter(
    Boolean,
  ) as Category[];
  const extraCats = cats.filter((c) => !PRIMARY_CATEGORY_SLUGS.includes(c.slug) && !c.slug.includes("scholarship"));
  const scholarshipChildren = cats.filter((c) => c.slug.includes("scholarship") && c.slug !== "scholarships");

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
      to: "/search",
      search: { q: query || undefined, status: "open" },
    });
  }

  return (
    <>
    <header className="sticky top-0 z-50 border-b border-rule bg-paper/95 backdrop-blur-sm">
      <div className="container-prose flex h-14 items-center justify-between gap-3 md:h-16">
        <div className="flex min-w-0 items-center gap-5">
          <BrandLogo />
          <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Primary">
            <Link to="/opportunities" className="px-2.5 py-2 text-sm font-semibold text-navy hover:text-bridge">
              Opportunities
            </Link>
            {slugSet.has("scholarships") ? (
              <NavMenu label="Scholarships" primary>
                {({ close }) => (
                  <>
                    <Link
                      to="/category/$slug"
                      params={{ slug: "scholarships" }}
                      onClick={close}
                      className={menuItemClass}
                      role="menuitem"
                    >
                      All scholarships
                    </Link>
                    {scholarshipChildren.map((c) => (
                      <Link
                        key={c.slug}
                        to="/category/$slug"
                        params={{ slug: c.slug }}
                        onClick={close}
                        className={menuItemClass}
                        role="menuitem"
                      >
                        {c.label}
                      </Link>
                    ))}
                    <Link
                      to="/opportunities"
                      search={{ category: "scholarships", fundingType: "fully_funded" }}
                      onClick={close}
                      className={menuItemClass}
                      role="menuitem"
                    >
                      Fully funded
                    </Link>
                  </>
                )}
              </NavMenu>
            ) : null}
            {primaryCats.filter((c) => c.slug !== "scholarships").length > 0 ? (
              <NavMenu label="Browse" wide>
                {({ close }) => (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {primaryCats
                      .filter((c) => c.slug !== "scholarships")
                      .concat(extraCats)
                      .map((c) => (
                        <Link
                          key={c.slug}
                          to="/category/$slug"
                          params={{ slug: c.slug }}
                          onClick={close}
                          className={menuItemClass}
                          role="menuitem"
                        >
                          {c.label}
                        </Link>
                      ))}
                  </div>
                )}
              </NavMenu>
            ) : null}
            <NavMenu label="Regions">
              {({ close }) => (
                <>
                  {regionLinks.map((item) => (
                    <Link
                      key={item.slug}
                      to="/region/$slug"
                      params={{ slug: item.slug }}
                      onClick={close}
                      className={menuItemClass}
                      role="menuitem"
                    >
                      {item.label}
                    </Link>
                  ))}
                </>
              )}
            </NavMenu>
            <Link to="/blog" className="px-2.5 py-2 text-sm font-medium text-ink-muted hover:text-bridge">
              {BRAND_NEWS}
            </Link>
            <Link to="/guidelines" className="px-2.5 py-2 text-sm font-medium text-ink-muted hover:text-bridge">
              {BRAND_JOURNAL}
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
          <Link
            to="/account/login"
            aria-label="Account"
            className="hidden h-9 w-9 place-items-center text-ink-muted hover:text-navy sm:grid"
          >
            <UserRound className="h-4 w-4" />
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
    </header>

      {open && (
        <div className="fixed inset-x-0 bottom-0 top-14 z-40 bg-paper xl:hidden" role="dialog" aria-modal="true">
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
            <Link to="/opportunities" onClick={() => setOpen(false)} className={cn(itemClass, "font-semibold text-navy")}>
              Opportunities
            </Link>
            <MobileGroup label="Categories" defaultOpen>
              {cats.map((c) => (
                <Link
                  key={c.slug}
                  to="/category/$slug"
                  params={{ slug: c.slug }}
                  onClick={() => setOpen(false)}
                  className={itemClass}
                >
                  {c.label}
                </Link>
              ))}
            </MobileGroup>
            <MobileGroup label="Regions">
              {regionLinks.map((item) => (
                <Link
                  key={item.slug}
                  to="/region/$slug"
                  params={{ slug: item.slug }}
                  onClick={() => setOpen(false)}
                  className={itemClass}
                >
                  {item.label}
                </Link>
              ))}
            </MobileGroup>
            <Link to="/blog" onClick={() => setOpen(false)} className={itemClass}>
              {BRAND_NEWS}
            </Link>
            <Link to="/guidelines" onClick={() => setOpen(false)} className={itemClass}>
              {BRAND_JOURNAL}
            </Link>
            <Link to="/deadlines" onClick={() => setOpen(false)} className={itemClass}>
              Deadlines
            </Link>
            <Link to="/subscribe" onClick={() => setOpen(false)} className={itemClass}>
              Newsletter
            </Link>
            <Link to="/saved" onClick={() => setOpen(false)} className={itemClass}>
              Saved
            </Link>
            <Link to="/account/login" onClick={() => setOpen(false)} className={itemClass}>
              Account
            </Link>
            <Link to="/about" onClick={() => setOpen(false)} className={itemClass}>
              About
            </Link>
            <Link to="/contact" onClick={() => setOpen(false)} className={itemClass}>
              Contact
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
