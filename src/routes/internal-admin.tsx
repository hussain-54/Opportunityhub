import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { useAuth } from "@/lib/use-auth";
import { BRAND_NAME, pageTitle } from "@/lib/brand";
import { AdminCommandMenu } from "@/components/admin/AdminCommandMenu";
import { ConfirmDangerProvider } from "@/components/admin/ConfirmDanger";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { dispatchAdminSave } from "@/hooks/use-admin-save-hotkey";
import { AdminBaseProvider } from "@/lib/admin-base-context";
import { publicAdminHref } from "@/lib/admin-href";
import { fetchAdminBasePath } from "@/lib/admin-base-fn";

export const Route = createFileRoute("/internal-admin")({
  loader: async () => {
    const adminBase = await fetchAdminBasePath();
    return { adminBase };
  },
  head: () => ({
    meta: [
      { title: pageTitle("Admin") },
      { name: "robots", content: "noindex,nofollow,noarchive" },
    ],
  }),
  component: AdminLayout,
});

const NAV: { path: string; label: string }[] = [
  { path: "", label: "Overview" },
  { path: "opportunities", label: "Opportunities" },
  { path: "categories", label: "Categories" },
  { path: "regions", label: "Regions" },
  { path: "countries", label: "Countries" },
  { path: "blog", label: "Articles" },
  { path: "media", label: "Media Library" },
  { path: "newsletters", label: "Newsletter" },
  { path: "subscribers", label: "Subscribers" },
  { path: "users", label: "Users & Roles" },
  { path: "settings", label: "Settings" },
  { path: "audit", label: "Audit Logs" },
  { path: "analytics", label: "Analytics" },
  { path: "submissions", label: "Submissions" },
  { path: "reports", label: "Reports" },
  { path: "degree-levels", label: "Degree Levels" },
  { path: "fields-of-study", label: "Fields of Study" },
  { path: "organizations", label: "Organizations" },
  { path: "pages", label: "Pages" },
  { path: "redirects", label: "Redirects" },
  { path: "seo", label: "SEO" },
  { path: "contact", label: "Contact Inbox" },
  // Ops inventory (not shown on the public site)
  { path: "ads", label: "Ads (internal)" },
  { path: "partners", label: "Partners (internal)" },
];

function AdminLayout() {
  const { adminBase } = Route.useLoaderData() as { adminBase: string };
  const { session, isAdmin, loading, email, signOut, adminAccessReady, mustChangePassword } =
    useAuth();
  const [cmdOpen, setCmdOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isLoginRoute =
    pathname === "/internal-admin/login" || pathname.endsWith("/login");
  const isMfaRoute = pathname === "/internal-admin/mfa" || pathname.endsWith("/mfa");
  const isChangePasswordRoute =
    pathname === "/internal-admin/change-password" || pathname.endsWith("/change-password");
  const isRecoveryRoute =
    pathname.endsWith("/forgot-password") || pathname.endsWith("/reset-password");

  useEffect(() => {
    // Mid sign-in TOTP challenge has a 2FA cookie and no full session yet.
    if (isLoginRoute || isMfaRoute || isRecoveryRoute) return;
    if (!loading && !session) {
      window.location.assign(publicAdminHref(adminBase, "login"));
    }
  }, [loading, session, adminBase, isLoginRoute, isMfaRoute, isRecoveryRoute]);

  useEffect(() => {
    if (isLoginRoute || isRecoveryRoute || isChangePasswordRoute || loading || !session || !isAdmin) return;
    if (mustChangePassword) {
      window.location.assign(publicAdminHref(adminBase, "change-password"));
    }
  }, [
    isLoginRoute,
    isRecoveryRoute,
    isChangePasswordRoute,
    loading,
    session,
    isAdmin,
    mustChangePassword,
    adminBase,
  ]);

  useEffect(() => {
    if (
      isLoginRoute ||
      isMfaRoute ||
      isRecoveryRoute ||
      isChangePasswordRoute ||
      loading ||
      !session ||
      !isAdmin ||
      mustChangePassword
    ) {
      return;
    }
    if (!adminAccessReady) {
      window.location.assign(publicAdminHref(adminBase, "mfa"));
    }
  }, [
    isLoginRoute,
    isMfaRoute,
    isRecoveryRoute,
    isChangePasswordRoute,
    loading,
    session,
    isAdmin,
    mustChangePassword,
    adminAccessReady,
    adminBase,
  ]);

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

  if (isLoginRoute || isMfaRoute || isChangePasswordRoute || isRecoveryRoute) {
    return (
      <AdminBaseProvider base={adminBase}>
        <Outlet />
      </AdminBaseProvider>
    );
  }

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
            You are signed in as <span className="font-mono text-navy">{email}</span>, but this
            account does not have admin access.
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
    <AdminBaseProvider base={adminBase}>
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
                {NAV.map((item) => (
                  <AdminNavLink key={item.path || "home"} href={publicAdminHref(adminBase, item.path)}>
                    {item.label}
                  </AdminNavLink>
                ))}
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
          <AdminCommandMenu
            open={cmdOpen}
            onOpenChange={setCmdOpen}
            adminBase={adminBase}
          />
        </SiteLayout>
      </ConfirmDangerProvider>
    </AdminBaseProvider>
  );
}

function AdminNavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className="px-3 py-2 text-navy hover:text-bridge">
      {children}
    </a>
  );
}
