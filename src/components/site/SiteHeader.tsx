import { Link } from "@tanstack/react-router";
import { ChevronDown, Menu, Search, Shield, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useAuth } from "@/lib/use-auth";
import { BrandLogo } from "@/components/site/BrandLogo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/utils";

type NavItem =
  | {
      kind: "path";
      to: "/opportunities" | "/blog" | "/about" | "/submit" | "/saved" | "/deadlines";
      label: string;
    }
  | { kind: "category"; slug: string; label: string };

const primaryNav: NavItem[] = [
  { kind: "category", slug: "scholarships", label: "Scholarships" },
  { kind: "category", slug: "fellowships", label: "Fellowships" },
  { kind: "category", slug: "grants", label: "Grants" },
  { kind: "category", slug: "internships", label: "Internships" },
  { kind: "category", slug: "accelerators", label: "Accelerators" },
];

const moreNav: NavItem[] = [
  { kind: "path", to: "/opportunities", label: "All opportunities" },
  { kind: "path", to: "/saved", label: "Saved" },
  { kind: "path", to: "/deadlines", label: "Deadlines" },
  { kind: "category", slug: "competitions", label: "Competitions" },
  { kind: "category", slug: "conferences", label: "Conferences" },
  { kind: "category", slug: "courses", label: "Courses" },
  { kind: "path", to: "/blog", label: "Guides & Journal" },
  { kind: "path", to: "/about", label: "About" },
  { kind: "path", to: "/submit", label: "Submit opportunity" },
];

function NavLink({
  item,
  className,
  onClick,
  role,
}: {
  item: NavItem;
  className?: string;
  onClick?: () => void;
  role?: string;
}) {
  if (item.kind === "category") {
    return (
      <Link
        to="/category/$slug"
        params={{ slug: item.slug }}
        className={className}
        onClick={onClick}
        role={role}
        activeProps={{ className: "bg-navy-soft text-navy font-semibold" }}
      >
        {item.label}
      </Link>
    );
  }
  return (
    <Link
      to={item.to}
      className={className}
      onClick={onClick}
      role={role}
      activeProps={{ className: "bg-navy-soft text-navy font-semibold" }}
    >
      {item.label}
    </Link>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const { isAdmin } = useAuth();
  const moreId = useId();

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

  return (
    <header className="sticky top-0 z-50 border-b border-rule bg-paper/90 backdrop-blur-md dark:bg-paper/90">
      <div className="container-prose flex h-16 items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-8">
          <BrandLogo />
          <nav className="hidden items-center gap-1 xl:flex" aria-label="Primary">
            {primaryNav.map((n) => (
              <NavLink
                key={n.kind === "category" ? n.slug : n.to}
                item={n}
                className="rounded-xl px-3 py-2 text-sm font-medium text-ink-muted transition-colors duration-150 hover:bg-navy-soft hover:text-navy"
              />
            ))}
            <div className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                aria-controls={moreId}
                onClick={() => setMoreOpen((v) => !v)}
                onBlur={(e) => {
                  if (!e.currentTarget.parentElement?.contains(e.relatedTarget as Node)) {
                    setMoreOpen(false);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-medium text-ink-muted transition-colors duration-150 hover:bg-navy-soft hover:text-navy"
              >
                More
                <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", moreOpen && "rotate-180")} />
              </button>
              {moreOpen && (
                <div
                  id={moreId}
                  role="menu"
                  className="absolute left-0 top-full z-50 mt-1 min-w-[14rem] rounded-2xl border border-rule bg-surface p-2 shadow-lg"
                >
                  {moreNav.map((n) => (
                    <NavLink
                      key={n.kind === "category" ? n.slug : n.to}
                      item={n}
                      role="menuitem"
                      onClick={() => setMoreOpen(false)}
                      className="block rounded-xl px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-navy-soft"
                    />
                  ))}
                </div>
              )}
            </div>
          </nav>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            to="/opportunities"
            aria-label="Search opportunities"
            className="hidden h-10 w-10 place-items-center rounded-xl text-ink-muted transition-colors hover:bg-navy-soft hover:text-navy sm:grid"
          >
            <Search className="h-4 w-4" />
          </Link>
          <Link
            to="/deadlines"
            className="hidden rounded-xl px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-navy-soft hover:text-navy md:inline-flex"
          >
            Deadlines
          </Link>
          <Link
            to="/saved"
            className="hidden rounded-xl px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-navy-soft hover:text-navy lg:inline-flex"
          >
            Saved
          </Link>
          <ThemeToggle />
          {isAdmin && (
            <Link
              to="/admin"
              aria-label="Admin"
              title="Admin"
              className="hidden h-10 w-10 place-items-center rounded-xl text-bridge transition-colors hover:bg-bridge-soft sm:grid"
            >
              <Shield className="h-4 w-4" />
            </Link>
          )}
          <Link
            to="/subscribe"
            className="hidden items-center rounded-xl bg-bridge px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-navy sm:inline-flex"
          >
            Subscribe
          </Link>
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="grid h-10 w-10 place-items-center rounded-xl text-navy transition-colors hover:bg-navy-soft xl:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-rule bg-surface xl:hidden">
          <div className="container-prose flex max-h-[calc(100vh-4rem)] flex-col gap-1 overflow-y-auto py-4">
            {primaryNav.map((n) => (
              <NavLink
                key={n.kind === "category" ? n.slug : n.to}
                item={n}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-3 text-sm font-medium text-navy transition-colors hover:bg-navy-soft"
              />
            ))}
            <p className="eyebrow px-3 pt-3 text-slate">More</p>
            {moreNav.map((n) => (
              <NavLink
                key={n.kind === "category" ? n.slug : n.to}
                item={n}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-3 text-sm font-medium text-navy transition-colors hover:bg-navy-soft"
              />
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-rule pt-4">
              <Link
                to="/deadlines"
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-3 text-sm font-medium text-navy"
              >
                Deadlines
              </Link>
              <Link
                to="/saved"
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-3 text-sm font-medium text-navy"
              >
                Saved
              </Link>
              <Link
                to="/subscribe"
                onClick={() => setOpen(false)}
                className="rounded-xl bg-bridge px-3 py-3 text-center text-sm font-semibold text-white"
              >
                Subscribe
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
