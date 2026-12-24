import { createFileRoute, Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { requireConsoleAccess } from "@/lib/authorize";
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
import { getSql } from "@/lib/db";
import { AdminDashboardSkeleton } from "@/components/admin/AdminListSkeleton";
import { useAdminBase } from "@/lib/admin-base-context";
import { publicAdminHref } from "@/lib/admin-href";

export const Route = createFileRoute("/internal-admin/")({
  component: AdminDashboard,
});

const loadDashboardCounts = createServerFn({ method: "GET" }).handler(async () => {
  await requireConsoleAccess();
  const sql = getSql();
  const [
    opportunities,
    categories,
    posts,
    pendingSubmissions,
    subscribers,
    openReports,
    media,
    countries,
    openContact,
    activeAds,
    verified,
    needsVerification,
    placeholderUrls,
    drafts,
    publishedOpps,
    expired,
    blogDrafts,
    blogPublished,
    blogReview,
    authors,
  ] = await Promise.all([
    sql`select count(*)::int as count from opportunities`,
    sql`select count(*)::int as count from categories`,
    sql`select count(*)::int as count from blog_posts`,
    sql`select count(*)::int as count from opportunity_submissions where status = 'pending'`,
    sql`select count(*)::int as count from newsletter_subscribers`,
    sql`select count(*)::int as count from reports where status = 'open'`,
    sql`select count(*)::int as count from media`,
    sql`select count(*)::int as count from countries`,
    sql`select count(*)::int as count from contact_messages where status = 'open'`,
    sql`select count(*)::int as count from ad_slots where is_active = true`,
    sql`select count(*)::int as count from opportunities where is_verified = true`,
    sql`select count(*)::int as count from opportunities where needs_verification = true`,
    sql`select count(*)::int as count from opportunities where official_url_is_placeholder = true`,
    sql`select count(*)::int as count from opportunities where status = 'draft'`,
    sql`select count(*)::int as count from opportunities where published = true and status = 'published'`,
    sql`select count(*)::int as count from opportunities where deadline is not null and deadline < current_date`,
    sql`select count(*)::int as count from blog_posts where status = 'draft'`,
    sql`select count(*)::int as count from blog_posts where published = true and status = 'published'`,
    sql`select count(*)::int as count from blog_posts where status = 'in_review'`,
    sql`select count(*)::int as count from profiles where role in ('blogger', 'author', 'editor')`,
  ]);

  const n = (rows: Array<{ count?: unknown }>) => Number(rows[0]?.count ?? 0);

  return {
    opportunities: n(opportunities),
    categories: n(categories),
    posts: n(posts),
    pendingSubmissions: n(pendingSubmissions),
    subscribers: n(subscribers),
    openReports: n(openReports),
    media: n(media),
    countries: n(countries),
    openContact: n(openContact),
    activeAds: n(activeAds),
    verified: n(verified),
    needsVerification: n(needsVerification),
    placeholderUrls: n(placeholderUrls),
    drafts: n(drafts),
    publishedOpps: n(publishedOpps),
    expired: n(expired),
    blogDrafts: n(blogDrafts),
    blogPublished: n(blogPublished),
    blogReview: n(blogReview),
    authors: n(authors),
  };
});

function AdminDashboard() {
  const adminBase = useAdminBase();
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
    drafts: 0,
    publishedOpps: 0,
    expired: 0,
    blogDrafts: 0,
    blogPublished: 0,
    blogReview: 0,
    authors: 0,
  });

  useEffect(() => {
    loadDashboardCounts()
      .then((data) => {
        setCounts(data);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  const cards = [
    { path: "opportunities", label: "Opportunities", count: counts.opportunities, Icon: FileText },
    { path: "opportunities", label: "Draft opportunities", count: counts.drafts, Icon: FileText },
    { path: "opportunities", label: "Published opportunities", count: counts.publishedOpps, Icon: BadgeCheck },
    { path: "opportunities", label: "Expired opportunities", count: counts.expired, Icon: AlertTriangle },
    { path: "blog", label: "Blog drafts", count: counts.blogDrafts, Icon: Newspaper },
    { path: "blog", label: "Published articles", count: counts.blogPublished, Icon: Newspaper },
    { path: "reviews", label: "In review", count: counts.blogReview, Icon: Newspaper },
    { path: "users", label: "Authors", count: counts.authors, Icon: Users },
    {
      path: "opportunities",
      label: "Needs verification",
      count: counts.needsVerification,
      Icon: AlertTriangle,
    },
    { path: "opportunities", label: "Verified", count: counts.verified, Icon: BadgeCheck },
    {
      path: "opportunities",
      label: "Placeholder links",
      count: counts.placeholderUrls,
      Icon: ExternalLink,
    },
    { path: "submissions", label: "Pending submissions", count: counts.pendingSubmissions, Icon: Inbox },
    { path: "reports", label: "Open reports", count: counts.openReports, Icon: Flag },
    { path: "contact", label: "Open contact", count: counts.openContact, Icon: Mail },
    { path: "ads", label: "Active ads", count: counts.activeAds, Icon: Megaphone },
    { path: "media", label: "Media", count: counts.media, Icon: ImageIcon },
    { path: "countries", label: "Countries", count: counts.countries, Icon: Globe2 },
    { path: "subscribers", label: "Subscribers", count: counts.subscribers, Icon: Users },
    { path: "categories", label: "Categories", count: counts.categories, Icon: FolderTree },
    { path: "blog", label: "Articles", count: counts.posts, Icon: Newspaper },
  ];

  return (
    <div>
      <p className="max-w-2xl text-lg text-ink-muted">
        Manage every piece of content on FutureBridge. Changes go live immediately for published items.
        Public submissions stay unpublished until you verify and create a listing.
      </p>

      {loading ? (
        <div className="mt-10">
          <AdminDashboardSkeleton />
        </div>
      ) : (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {cards.map(({ path, label, count, Icon }) => (
            <a
              key={`${path}-${label}`}
              href={publicAdminHref(adminBase, path)}
              className="group block border border-rule bg-white p-6 transition-colors hover:border-navy"
            >
              <Icon className="h-6 w-6 text-bridge" />
              <div className="mt-4 font-serif text-4xl font-bold text-navy">{count}</div>
              <div className="mt-1 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted group-hover:text-bridge">
                {label}
              </div>
            </a>
          ))}
        </div>
      )}

      <div className="mt-12 grid max-w-3xl gap-4 sm:grid-cols-2">
        <a
          href={publicAdminHref(adminBase, "analytics")}
          className="group flex items-center justify-between border border-rule bg-paper px-5 py-4 transition-colors hover:bg-navy hover:text-white"
        >
          <span className="font-mono text-xs font-bold uppercase tracking-widest">Analytics (30d)</span>
          <BarChart3 className="h-4 w-4 text-bridge group-hover:text-white" />
        </a>
        <Link
          to="/"
          className="group flex items-center justify-between border border-rule bg-paper px-5 py-4 transition-colors hover:bg-navy hover:text-white"
        >
          <span className="font-mono text-xs font-bold uppercase tracking-widest">View live site</span>
          <ExternalLink className="h-4 w-4 text-bridge group-hover:text-white" />
        </Link>
        <Link
          to="/sitemap.xml"
          className="group flex items-center justify-between border border-rule bg-paper px-5 py-4 transition-colors hover:bg-navy hover:text-white"
        >
          <span className="font-mono text-xs font-bold uppercase tracking-widest">Sitemap</span>
          <ExternalLink className="h-4 w-4 text-bridge group-hover:text-white" />
        </Link>
      </div>
    </div>
  );
}
