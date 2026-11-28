import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { useAuth } from "@/lib/use-auth";
import { BRAND_NAME, pageTitle } from "@/lib/brand";
import { AdminCommandMenu } from "@/components/admin/AdminCommandMenu";
import { ConfirmDangerProvider } from "@/components/admin/ConfirmDanger";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { dispatchAdminSave } from "@/hooks/use-admin-save-hotkey";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: pageTitle("Admin") },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const { session, isAdmin, loading, email, signOut } = useAuth();
  const navigate = useNavigate();
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth" });
  }, [loading, session, navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    const onKey = (event: KeyboardEvent) => {
      const meta = event.metaKey || event.ctrlKey;
      if (!meta) return;
      const key = event.key.toLowerCase();
      if (key === "k") {
        event.preventDefault();
        setCmdOpen((open) => !open);
        return;
      }
      if (key === "s") {
        event.preventDefault();
        dispatchAdminSave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isAdmin]);

  if (loading) {
    return (
      <SiteLayout>
        <div className="container-prose py-16">
          <AdminListSkeleton rows={4} />
        </div>
      </SiteLayout>
    );
  }

  if (!session) return null;

  if (!isAdmin) {
    return (
      <SiteLayout>
        <div className="container-prose py-24 max-w-xl">
          <span className="eyebrow text-bridge">Access denied</span>
          <h1 className="mt-3 font-serif text-4xl font-bold text-navy">Not an admin</h1>
          <p className="mt-4 text-ink-muted">
            You are signed in as <span className="font-mono text-navy">{email}</span>, but this account does not have admin access. Ask an existing admin to set your profile role to <span className="font-mono text-navy">admin</span> or <span className="font-mono text-navy">super_admin</span> in Supabase.
          </p>
          <button
            onClick={() => signOut()}
            className="mt-6 inline-flex bg-navy px-5 py-3 text-xs font-mono font-bold uppercase tracking-widest text-white hover:bg-orange"
          >
            Sign out
          </button>
        </div>
      </SiteLayout>
    );
  }

  return (
    <ConfirmDangerProvider>
      <SiteLayout>
        <div className="container-prose pt-10 pb-4 flex flex-wrap items-end justify-between gap-4 border-b border-rule">
          <div>
            <span className="eyebrow text-bridge">{BRAND_NAME}</span>
            <h1 className="mt-2 font-serif text-3xl font-bold text-navy">Admin</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden items-center gap-2 border border-rule bg-white px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted hover:border-navy hover:text-navy sm:inline-flex"
              title="Open command menu"
            >
              Search
              <kbd className="rounded border border-rule px-1.5 py-0.5 text-[9px]">Ctrl K</kbd>
            </button>
            <nav className="flex flex-wrap gap-1 font-mono text-[10px] font-bold uppercase tracking-widest">
              <AdminLink to="/admin">Dashboard</AdminLink>
              <AdminLink to="/admin/analytics">Analytics</AdminLink>
              <AdminLink to="/admin/opportunities">Opportunities</AdminLink>
              <AdminLink to="/admin/submissions">Submissions</AdminLink>
              <AdminLink to="/admin/reports">Reports</AdminLink>
              <AdminLink to="/admin/media">Media</AdminLink>
              <AdminLink to="/admin/categories">Categories</AdminLink>
              <AdminLink to="/admin/regions">Regions</AdminLink>
              <AdminLink to="/admin/countries">Countries</AdminLink>
              <AdminLink to="/admin/degree-levels">Levels</AdminLink>
              <AdminLink to="/admin/fields-of-study">Fields</AdminLink>
              <AdminLink to="/admin/subscribers">Subscribers</AdminLink>
              <AdminLink to="/admin/newsletters">Newsletters</AdminLink>
              <AdminLink to="/admin/ads">Ads</AdminLink>
              <AdminLink to="/admin/partners">Partners</AdminLink>
              <AdminLink to="/admin/organizations">Organizations</AdminLink>
              <AdminLink to="/admin/pages">Pages</AdminLink>
              <AdminLink to="/admin/redirects">Redirects</AdminLink>
              <AdminLink to="/admin/seo">SEO</AdminLink>
              <AdminLink to="/admin/users">Users</AdminLink>
              <AdminLink to="/admin/contact">Contact</AdminLink>
              <AdminLink to="/admin/settings">Settings</AdminLink>
              <AdminLink to="/admin/audit">Audit</AdminLink>
              <AdminLink to="/admin/blog">Journal</AdminLink>
              <button
                onClick={() => signOut()}
                className="px-3 py-2 text-ink-muted hover:text-bridge"
              >
                Sign out
              </button>
            </nav>
          </div>
        </div>
        <div className="container-prose py-10">
          <Outlet />
        </div>
        <AdminCommandMenu open={cmdOpen} onOpenChange={setCmdOpen} />
      </SiteLayout>
    </ConfirmDangerProvider>
  );
}

function AdminLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link
      to={to as "/admin"}
      activeOptions={{ exact: to === "/admin" }}
      className="px-3 py-2 text-navy hover:text-bridge"
      activeProps={{ className: "px-3 py-2 bg-navy text-white" }}
    >
      {children}
    </Link>
  );
}
