import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  FileText,
  FolderTree,
  Newspaper,
  ExternalLink,
  Inbox,
  Users,
  Flag,
  ImageIcon,
  Globe2,
  Mail,
  Megaphone,
  BarChart3,
  BadgeCheck,
  AlertTriangle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminDashboardSkeleton } from "@/components/admin/AdminListSkeleton";

export const Route = createFileRoute("/admin/")({
  component: AdminDashboard,
});

function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({
    opportunities: 0,
    categories: 0,
    posts: 0,
    pendingSubmissions: 0,
    subscribers: 0,
    openReports: 0,
    media: 0,
    countries: 0,
    openContact: 0,
    activeAds: 0,
    verified: 0,
    needsVerification: 0,
    placeholderUrls: 0,
  });

  useEffect(() => {
    Promise.all([
      supabase.from("opportunities").select("*", { count: "exact", head: true }),
      supabase.from("categories").select("*", { count: "exact", head: true }),
      supabase.from("blog_posts").select("*", { count: "exact", head: true }),
      supabase
        .from("opportunity_submissions")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending"),
      supabase.from("newsletter_subscribers").select("*", { count: "exact", head: true }),
      supabase.from("reports").select("*", { count: "exact", head: true }).eq("status", "open"),
      supabase.from("media").select("*", { count: "exact", head: true }),
      supabase.from("countries").select("*", { count: "exact", head: true }),
      supabase.from("contact_messages").select("*", { count: "exact", head: true }).eq("status", "open"),
      supabase.from("ad_slots").select("*", { count: "exact", head: true }).eq("is_active", true),
      supabase.from("opportunities").select("*", { count: "exact", head: true }).eq("is_verified", true),
      supabase
        .from("opportunities")
        .select("*", { count: "exact", head: true })
        .eq("needs_verification", true),
      supabase
        .from("opportunities")
        .select("*", { count: "exact", head: true })
        .eq("official_url_is_placeholder", true),
    ]).then(([o, c, b, s, n, r, m, co, cm, ads, verified, needs, placeholders]) => {
      setCounts({
        opportunities: o.count ?? 0,
        categories: c.count ?? 0,
        posts: b.count ?? 0,
        pendingSubmissions: s.count ?? 0,
        subscribers: n.count ?? 0,
        openReports: r.count ?? 0,
        media: m.count ?? 0,
        countries: co.count ?? 0,
        openContact: cm.count ?? 0,
        activeAds: ads.count ?? 0,
        verified: verified.count ?? 0,
        needsVerification: needs.count ?? 0,
        placeholderUrls: placeholders.count ?? 0,
      });
      setLoading(false);
    });
  }, []);

  const cards = [
    { to: "/admin/opportunities", label: "Opportunities", count: counts.opportunities, Icon: FileText },
    {
      to: "/admin/opportunities",
      label: "Needs verification",
      count: counts.needsVerification,
      Icon: AlertTriangle,
    },
    { to: "/admin/opportunities", label: "Verified", count: counts.verified, Icon: BadgeCheck },
    {
      to: "/admin/opportunities",
      label: "Placeholder links",
      count: counts.placeholderUrls,
      Icon: ExternalLink,
    },
    { to: "/admin/submissions", label: "Pending submissions", count: counts.pendingSubmissions, Icon: Inbox },
    { to: "/admin/reports", label: "Open reports", count: counts.openReports, Icon: Flag },
    { to: "/admin/contact", label: "Open contact", count: counts.openContact, Icon: Mail },
    { to: "/admin/ads", label: "Active ads", count: counts.activeAds, Icon: Megaphone },
    { to: "/admin/media", label: "Media", count: counts.media, Icon: ImageIcon },
    { to: "/admin/countries", label: "Countries", count: counts.countries, Icon: Globe2 },
    { to: "/admin/subscribers", label: "Subscribers", count: counts.subscribers, Icon: Users },
    { to: "/admin/categories", label: "Categories", count: counts.categories, Icon: FolderTree },
    { to: "/admin/blog", label: "Journal posts", count: counts.posts, Icon: Newspaper },
  ];

  return (
    <div>
      <p className="text-ink-muted text-lg max-w-2xl">
        Manage every piece of content on FutureBridge. Changes go live immediately for published items.
        Public submissions stay unpublished until you verify and create a listing.
      </p>

      {loading ? (
        <div className="mt-10">
          <AdminDashboardSkeleton />
        </div>
      ) : (
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {cards.map(({ to, label, count, Icon }) => (
          <Link
            key={`${to}-${label}`}
            to={to}
            className="group block border border-rule bg-white p-6 hover:border-navy transition-colors"
          >
            <Icon className="h-6 w-6 text-bridge" />
            <div className="mt-4 font-serif text-4xl font-bold text-navy">{count}</div>
            <div className="mt-1 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted group-hover:text-bridge">
              {label}
            </div>
          </Link>
        ))}
      </div>
      )}

      <div className="mt-12 grid max-w-3xl gap-4 sm:grid-cols-2">
        <Link
          to="/admin/analytics"
          className="group flex items-center justify-between border border-rule bg-paper px-5 py-4 transition-colors hover:bg-navy hover:text-white"
        >
          <span className="font-mono text-xs font-bold uppercase tracking-widest">Analytics (30d)</span>
          <BarChart3 className="h-4 w-4 text-bridge group-hover:text-white" />
        </Link>
        <Link
          to="/"
          className="group flex items-center justify-between border border-rule bg-paper px-5 py-4 transition-colors hover:bg-navy hover:text-white"
        >
          <span className="font-mono text-xs font-bold uppercase tracking-widest">View live site</span>
          <ExternalLink className="h-4 w-4 text-bridge group-hover:text-white" />
        </Link>
        <Link
          to="/sitemap.xml"
          className="flex items-center justify-between border border-rule bg-paper px-5 py-4 hover:bg-navy hover:text-white transition-colors group"
        >
          <span className="font-mono text-xs font-bold uppercase tracking-widest">Sitemap</span>
          <ExternalLink className="h-4 w-4 text-bridge group-hover:text-white" />
        </Link>
      </div>
    </div>
  );
}
