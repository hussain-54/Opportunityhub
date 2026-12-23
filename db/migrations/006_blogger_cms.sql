-- Blogger role, staff suspension, and blog CMS workflow columns.
-- Additive only. Does not drop tables or rewrite existing content.
-- New enum values are added here and must not be used until this file commits.

do $$ begin
  alter type public.user_role add value if not exists 'blogger';
exception when duplicate_object then null;
end $$;

do $$ begin
  alter type public.content_status add value if not exists 'approved';
exception when duplicate_object then null;
end $$;

alter table public.profiles
  add column if not exists can_publish_blog boolean not null default false;

alter table public.profiles
  add column if not exists suspended boolean not null default false;

alter table public.blog_posts
  add column if not exists status public.content_status not null default 'draft';

alter table public.blog_posts
  add column if not exists author_id text references public.profiles (id) on delete set null;

alter table public.blog_posts
  add column if not exists content_html text not null default '';

alter table public.blog_posts
  add column if not exists seo_title text;

alter table public.blog_posts
  add column if not exists seo_description text;

alter table public.blog_posts
  add column if not exists canonical_url text;

alter table public.blog_posts
  add column if not exists og_image text;

alter table public.blog_posts
  add column if not exists tags text[] not null default '{}';

alter table public.blog_posts
  add column if not exists scheduled_for timestamptz;

alter table public.blog_posts
  add column if not exists review_notes text;

alter table public.blog_posts
  add column if not exists image_alt text;

create index if not exists blog_posts_status_idx on public.blog_posts (status);
create index if not exists blog_posts_author_id_idx on public.blog_posts (author_id);
create index if not exists blog_posts_published_idx on public.blog_posts (published, published_at desc);

-- Keep already-published rows publicly visible after the status column is added.
update public.blog_posts
set status = 'published'
where published = true
  and status = 'draft';
