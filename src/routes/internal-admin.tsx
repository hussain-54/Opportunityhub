import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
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
import { isAdminRole, isEditorRole, isOpportunityStaff } from "@/lib/roles";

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

type NavItem = { path: string; label: string; roles: "all" | "admin" | "editor" | "opportunity" };

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Overview",
    items: [{ path: "", label: "Dashboard", roles: "all" }],
  },
  {
    title: "Opportunities",
    items: [
      { path: "opportunities", label: "Opportunities", roles: "opportunity" },
      { path: "submissions", label: "Submissions", roles: "opportunity" },
      { path: "organizations", label: "Organizations", roles: "opportunity" },
      { path: "categories", label: "Categories", roles: "opportunity" },
      { path: "regions", label: "Regions", roles: "opportunity" },
      { path: "countries", label: "Countries", roles: "opportunity" },
      { path: "degree-levels", label: "Degree levels", roles: "opportunity" },
      { path: "fields-of-study", label: "Fields of study", roles: "opportunity" },
    ],
  },
  {
    title: "Editorial",
    items: [
      { path: "blog", label: "Articles", roles: "editor" },
      { path: "reviews", label: "Editorial reviews", roles: "editor" },
      { path: "media", label: "Media library", roles: "all" },
      { path: "pages", label: "Pages", roles: "admin" },
    ],
  },
  {
    title: "Audience",
    items: [
      { path: "newsletters", label: "Newsletter", roles: "admin" },
      { path: "subscribers", label: "Subscribers", roles: "admin" },
      { path: "contact", label: "Contact inbox", roles: "admin" },
      { path: "reports", label: "Reports", roles: "admin" },
    ],
  },
  {
    title: "Monetization",
    items: [
      { path: "ads", label: "Ad inventory", roles: "admin" },
      { path: "partners", label: "Partners", roles: "admin" },
    ],
  },
  {
    title: "System",
    items: [
      { path: "users", label: "Users & roles", roles: "admin" },
      { path: "settings", label: "Settings", roles: "admin" },
      { path: "audit", label: "Audit logs", roles: "admin" },
      { path: "analytics", label: "Analytics", roles: "admin" },
      { path: "seo", label: "SEO", roles: "admin" },
      { path: "redirects", label: "Redirects", roles: "admin" },
    ],
  },
];

function canSee(item: NavItem, role: string | null) {
  if (item.roles === "all") return true;
  if (item.roles === "admin") return isAdminRole(role);
  if (item.roles === "editor") return isAdminRole(role) || isEditorRole(role);
  if (item.roles === "opportunity") return isOpportunityStaff(role);
  return false;
}

function AdminLayout() {
  const { adminBase } = Route.useLoaderData() as { adminBase: string };
  const { session, isConsole, role, loading, email, signOut, adminAccessReady, mustChangePassword } =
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

  const groups = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => canSee(item, role)),
      })).filter((group) => group.items.length > 0),
    [role],
  );

  useEffect(() => {
    if (isLoginRoute || isMfaRoute || isRecoveryRoute) return;
    if (!loading && !session) {
      window.location.assign(publicAdminHref(adminBase, "login"));
    }
  }, [loading, session, adminBase, isLoginRoute, isMfaRoute, isRecoveryRoute]);

  useEffect(() => {
    if (isLoginRoute || isRecoveryRoute || isChangePasswordRoute || loading || !session || !isConsole) return;
    if (mustChangePassword) {
      window.location.assign(publicAdminHref(adminBase, "change-password"));
    }
  }, [
    isLoginRoute,
    isRecoveryRoute,
    isChangePasswordRoute,
    loading,
    session,
    isConsole,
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
      !isConsole ||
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
    isConsole,
    mustChangePassword,
    adminAccessReady,
    adminBase,
  ]);

  useEffect(() => {
    if (!isConsole) return;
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
  }, [isConsole]);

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

  if (!isConsole) {
    return (
      <SiteLayout>
        <div className="container-prose py-24 max-w-xl">
          <span className="eyebrow text-bridge">Access denied</span>
          <h1 className="mt-3 font-serif text-4xl font-bold text-navy">Not an admin</h1>
          <p className="mt-4 text-ink-muted">
            You are signed in as <span className="font-mono text-navy">{email}</span>, but this
            account does not have console access.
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
          <div className="container-prose grid gap-8 py-8 lg:grid-cols-[220px_1fr]">
            <aside className="border border-rule bg-surface p-4">
              <span className="eyebrow text-bridge">{BRAND_NAME}</span>
              <h1 className="mt-2 font-serif text-2xl font-bold text-navy">Console</h1>
              <p className="mt-1 text-xs text-ink-muted">{role}</p>
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="mt-4 hidden w-full items-center justify-between border border-rule bg-white px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted hover:border-navy hover:text-navy sm:inline-flex"
              >
                Search
                <kbd className="rounded border border-rule px-1.5 py-0.5 text-[9px]">Ctrl K</kbd>
              </button>
              <nav className="mt-4 space-y-4">
                {groups.map((group) => (
                  <div key={group.title}>
                    <p className="mb-1 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                      {group.title}
                    </p>
                    <div className="flex flex-col">
                      {group.items.map((item) => (
                        <a
                          key={item.path || "home"}
                          href={publicAdminHref(adminBase, item.path)}
                          className="px-2 py-1.5 text-sm text-navy hover:text-bridge"
                        >
                          {item.label}
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
                <button onClick={() => signOut()} className="px-2 py-1.5 text-left text-sm text-ink-muted hover:text-bridge">
                  Sign out
                </button>
              </nav>
            </aside>
            <div className="min-w-0">
              <Outlet />
            </div>
          </div>
          <AdminCommandMenu open={cmdOpen} onOpenChange={setCmdOpen} adminBase={adminBase} />
        </SiteLayout>
      </ConfirmDangerProvider>
    </AdminBaseProvider>
  );
}
