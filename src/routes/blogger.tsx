import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { useAuth } from "@/lib/use-auth";
import { isBloggerRole } from "@/lib/roles";
import { pageTitle } from "@/lib/brand";

const NAV = [
  { href: "/blogger", label: "Overview" },
  { href: "/blogger/posts", label: "My Posts" },
  { href: "/blogger/posts/new", label: "Create Post" },
  { href: "/blogger/drafts", label: "Drafts" },
  { href: "/blogger/in-review", label: "In review" },
  { href: "/blogger/approved", label: "Approved" },
  { href: "/blogger/published", label: "Published" },
  { href: "/blogger/scheduled", label: "Scheduled" },
  { href: "/blogger/archived", label: "Archived" },
  { href: "/blogger/media", label: "Media Library" },
  { href: "/blogger/profile", label: "Profile" },
];

export const Route = createFileRoute("/blogger")({
  head: () => ({
    meta: [
      { title: pageTitle("Blogger") },
      { name: "robots", content: "noindex,nofollow,noarchive" },
    ],
  }),
  component: BloggerLayout,
});

function BloggerLayout() {
  const { session, role, loading, adminAccessReady, mustChangePassword, signOut, email } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isLogin = pathname === "/blogger/login";
  const isMfa = pathname === "/blogger/mfa";
  const isChangePassword = pathname === "/blogger/change-password";
  const isBlogger = isBloggerRole(role);

  useEffect(() => {
    if (isLogin || isMfa) return;
    if (!loading && !session) window.location.assign("/blogger/login");
  }, [loading, session, isLogin, isMfa]);

  useEffect(() => {
    if (isLogin || isMfa || isChangePassword || loading || !session || !isBlogger) return;
    if (mustChangePassword) window.location.assign("/blogger/change-password");
  }, [loading, session, isBlogger, mustChangePassword, isLogin, isMfa, isChangePassword]);

  useEffect(() => {
    if (isLogin || isMfa || isChangePassword || loading || !session || !isBlogger || mustChangePassword) {
      return;
    }
    if (!adminAccessReady) window.location.assign("/blogger/mfa");
  }, [
    loading,
    session,
    isBlogger,
    adminAccessReady,
    mustChangePassword,
    isLogin,
    isMfa,
    isChangePassword,
  ]);

  if (isLogin || isMfa || isChangePassword) return <Outlet />;
  if (loading) {
    return (
      <SiteLayout>
        <div className="container-prose py-16 text-ink-muted">Loading…</div>
      </SiteLayout>
    );
  }
  if (!session) return null;
  if (!isBlogger) {
    return (
      <SiteLayout>
        <div className="container-prose max-w-xl py-24">
          <h1 className="font-serif text-4xl font-bold text-navy">Blogger access only</h1>
          <p className="mt-4 text-ink-muted">
            Signed in as {email}. This dashboard is reserved for Blogger accounts.
          </p>
          <button onClick={() => signOut()} className="mt-6 bg-navy px-5 py-3 text-xs uppercase text-white">
            Sign out
          </button>
        </div>
      </SiteLayout>
    );
  }

  return (
    <SiteLayout>
      <div className="container-prose flex flex-wrap items-end justify-between gap-4 border-b border-rule pt-10 pb-4">
        <div>
          <span className="eyebrow text-bridge">FutureBridge</span>
          <h1 className="mt-2 font-serif text-3xl font-bold text-navy">Blogger dashboard</h1>
        </div>
        <nav className="flex flex-wrap gap-1 font-mono text-[10px] font-bold uppercase tracking-widest">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className="px-3 py-2 text-navy hover:text-bridge">
              {item.label}
            </a>
          ))}
          <button onClick={() => signOut()} className="px-3 py-2 text-ink-muted hover:text-bridge">
            Sign out
          </button>
        </nav>
      </div>
      <div className="container-prose py-10">
        <Outlet />
      </div>
    </SiteLayout>
  );
}
