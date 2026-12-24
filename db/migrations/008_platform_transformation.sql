-- FutureBridge platform transformation. Additive only. Does not drop tables or wipe data.

alter table public.categories
  add column if not exists archived boolean not null default false;

alter table public.categories
  add column if not exists parent_slug text;

alter table public.profiles
  add column if not exists public_slug text;

alter table public.profiles
  add column if not exists social_twitter text;

alter table public.profiles
  add column if not exists social_linkedin text;

alter table public.profiles
  add column if not exists social_website text;

create unique index if not exists profiles_public_slug_uidx
  on public.profiles (public_slug)
  where public_slug is not null;

alter table public.newsletter_subscribers
  add column if not exists status text not null default 'pending';

alter table public.newsletter_subscribers
  add column if not exists consent_at timestamptz;

alter table public.newsletter_subscribers
  add column if not exists confirmed_at timestamptz;

alter table public.newsletter_subscribers
  add column if not exists unsubscribed_at timestamptz;

alter table public.newsletter_subscribers
  add column if not exists confirm_token text;

alter table public.newsletter_subscribers
  add column if not exists unsubscribe_token text;

alter table public.newsletter_subscribers
  add column if not exists preferences jsonb not null default '{}'::jsonb;

-- Existing captured subscribers stay sendable; new rows start pending.
update public.newsletter_subscribers
set status = 'confirmed',
    confirmed_at = coalesce(confirmed_at, created_at),
    consent_at = coalesce(consent_at, created_at)
where status = 'pending'
  and confirm_token is null
  and confirmed_at is null;

create unique index if not exists newsletter_confirm_token_uidx
  on public.newsletter_subscribers (confirm_token)
  where confirm_token is not null;

create unique index if not exists newsletter_unsubscribe_token_uidx
  on public.newsletter_subscribers (unsubscribe_token)
  where unsubscribe_token is not null;

alter table public.opportunities
  add column if not exists is_sponsored boolean not null default false;

alter table public.opportunities
  add column if not exists sponsor_name text;

alter table public.opportunities
  add column if not exists sponsor_campaign text;

alter table public.opportunities
  add column if not exists sponsor_starts_at timestamptz;

alter table public.opportunities
  add column if not exists sponsor_ends_at timestamptz;

alter table public.opportunities
  add column if not exists sponsor_url text;

alter table public.opportunities
  add column if not exists is_affiliate boolean not null default false;

alter table public.opportunities
  add column if not exists affiliate_disclosure text;

alter table public.media
  add column if not exists caption text;

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  label text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.opportunity_tags (
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (opportunity_id, tag_id)
);

create table if not exists public.sponsored_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sponsor text not null,
  destination_url text,
  placement text,
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'draft',
  clicks bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists categories_archived_idx on public.categories (archived, sort_order);
create index if not exists opportunities_published_status_idx
  on public.opportunities (published, status, published_at desc);
create index if not exists opportunities_category_slug_idx on public.opportunities (category_slug);
create index if not exists opportunities_host_country_idx on public.opportunities (host_country_id);
create index if not exists newsletter_subscribers_status_idx on public.newsletter_subscribers (status);

insert into public.regions (name, slug, sort_order) values
  ('Global', 'global', 0),
  ('Africa', 'africa', 10),
  ('Asia', 'asia', 20),
  ('Europe', 'europe', 30),
  ('Middle East', 'middle-east', 40),
  ('North America', 'north-america', 50),
  ('Latin America', 'latin-america', 60),
  ('Oceania', 'oceania', 70)
on conflict (slug) do nothing;

insert into public.categories (slug, label, icon, blurb, sort_order, archived) values
  ('scholarships', 'Scholarships', 'GraduationCap', 'Funded study awards for undergraduate, master’s, and doctoral applicants.', 10, false),
  ('fellowships', 'Fellowships', 'Award', 'Leadership, research, and professional fellowship programs.', 20, false),
  ('internships', 'Internships', 'Briefcase', 'Internships and early-career placements with official application routes.', 30, false),
  ('grants', 'Grants', 'Coins', 'Project, research, and community grants from official funders.', 40, false),
  ('jobs', 'Jobs', 'Building2', 'Graduate, professional, and remote roles from official employers.', 50, false),
  ('conferences', 'Conferences', 'Users', 'Conferences, summits, and funded participation calls.', 60, false),
  ('competitions', 'Competitions', 'Trophy', 'Essay contests, challenges, and award competitions.', 70, false),
  ('research', 'Research Opportunities', 'FlaskConical', 'Research assistantships, labs, and funded research calls.', 80, false),
  ('study-abroad', 'Study Abroad', 'Globe', 'Exchange, visiting, and study-abroad programs.', 90, false),
  ('fully-funded-scholarships', 'Fully Funded Scholarships', 'GraduationCap', 'Scholarships that cover tuition and living costs when verified.', 11, false),
  ('undergraduate-scholarships', 'Undergraduate Scholarships', 'GraduationCap', 'Awards for bachelor’s applicants and current undergraduates.', 12, false),
  ('masters-scholarships', 'Master''s Scholarships', 'GraduationCap', 'Awards for master’s applicants.', 13, false),
  ('phd-scholarships', 'PhD Scholarships', 'GraduationCap', 'Doctoral scholarships and studentships.', 14, false),
  ('postdoctoral', 'Postdoctoral Opportunities', 'FlaskConical', 'Postdoctoral fellowships and research posts.', 15, false),
  ('graduate-jobs', 'Graduate Jobs', 'Building2', 'Entry-level and graduate roles.', 51, false),
  ('remote-jobs', 'Remote Jobs', 'Building2', 'Remote professional roles from official employers.', 52, false),
  ('youth-leadership', 'Youth Leadership Programs', 'Users', 'Youth leadership, delegate, and civic programs.', 100, false),
  ('exchange-programs', 'Exchange Programs', 'Globe', 'Academic and cultural exchange programs.', 110, false),
  ('short-courses', 'Short Courses', 'BookOpen', 'Short courses and training programs with official organizers.', 120, false)
on conflict (slug) do update
set label = excluded.label,
    blurb = excluded.blurb,
    sort_order = excluded.sort_order,
    archived = false,
    updated_at = now();

update public.categories
set parent_slug = 'scholarships'
where slug in (
  'fully-funded-scholarships',
  'undergraduate-scholarships',
  'masters-scholarships',
  'phd-scholarships',
  'postdoctoral'
);

update public.categories
set parent_slug = 'jobs'
where slug in ('graduate-jobs', 'remote-jobs');

update public.categories
set archived = true, updated_at = now()
where slug = 'phase2b-cat';

insert into public.countries (name, slug, iso2, region_id)
select v.name, v.slug, v.iso2, r.id
from (
  values
    ('Algeria', 'algeria', 'DZ', 'africa'),
    ('Angola', 'angola', 'AO', 'africa'),
    ('Benin', 'benin', 'BJ', 'africa'),
    ('Botswana', 'botswana', 'BW', 'africa'),
    ('Burkina Faso', 'burkina-faso', 'BF', 'africa'),
    ('Burundi', 'burundi', 'BI', 'africa'),
    ('Cabo Verde', 'cabo-verde', 'CV', 'africa'),
    ('Cameroon', 'cameroon', 'CM', 'africa'),
    ('Central African Republic', 'central-african-republic', 'CF', 'africa'),
    ('Chad', 'chad', 'TD', 'africa'),
    ('Comoros', 'comoros', 'KM', 'africa'),
    ('Congo', 'congo', 'CG', 'africa'),
    ('Democratic Republic of the Congo', 'democratic-republic-of-the-congo', 'CD', 'africa'),
    ('Cote d''Ivoire', 'cote-divoire', 'CI', 'africa'),
    ('Djibouti', 'djibouti', 'DJ', 'africa'),
    ('Egypt', 'egypt', 'EG', 'africa'),
    ('Equatorial Guinea', 'equatorial-guinea', 'GQ', 'africa'),
    ('Eritrea', 'eritrea', 'ER', 'africa'),
    ('Eswatini', 'eswatini', 'SZ', 'africa'),
    ('Ethiopia', 'ethiopia', 'ET', 'africa'),
    ('Gabon', 'gabon', 'GA', 'africa'),
    ('Gambia', 'gambia', 'GM', 'africa'),
    ('Ghana', 'ghana', 'GH', 'africa'),
    ('Guinea', 'guinea', 'GN', 'africa'),
    ('Guinea-Bissau', 'guinea-bissau', 'GW', 'africa'),
    ('Kenya', 'kenya', 'KE', 'africa'),
    ('Lesotho', 'lesotho', 'LS', 'africa'),
    ('Liberia', 'liberia', 'LR', 'africa'),
    ('Libya', 'libya', 'LY', 'africa'),
    ('Madagascar', 'madagascar', 'MG', 'africa'),
    ('Malawi', 'malawi', 'MW', 'africa'),
    ('Mali', 'mali', 'ML', 'africa'),
    ('Mauritania', 'mauritania', 'MR', 'africa'),
    ('Mauritius', 'mauritius', 'MU', 'africa'),
    ('Morocco', 'morocco', 'MA', 'africa'),
    ('Mozambique', 'mozambique', 'MZ', 'africa'),
    ('Namibia', 'namibia', 'NA', 'africa'),
    ('Niger', 'niger', 'NE', 'africa'),
    ('Nigeria', 'nigeria', 'NG', 'africa'),
    ('Rwanda', 'rwanda', 'RW', 'africa'),
    ('Sao Tome and Principe', 'sao-tome-and-principe', 'ST', 'africa'),
    ('Senegal', 'senegal', 'SN', 'africa'),
    ('Seychelles', 'seychelles', 'SC', 'africa'),
    ('Sierra Leone', 'sierra-leone', 'SL', 'africa'),
    ('Somalia', 'somalia', 'SO', 'africa'),
    ('South Africa', 'south-africa', 'ZA', 'africa'),
    ('South Sudan', 'south-sudan', 'SS', 'africa'),
    ('Sudan', 'sudan', 'SD', 'africa'),
    ('Tanzania', 'tanzania', 'TZ', 'africa'),
    ('Togo', 'togo', 'TG', 'africa'),
    ('Tunisia', 'tunisia', 'TN', 'africa'),
    ('Uganda', 'uganda', 'UG', 'africa'),
    ('Zambia', 'zambia', 'ZM', 'africa'),
    ('Zimbabwe', 'zimbabwe', 'ZW', 'africa'),
    ('Afghanistan', 'afghanistan', 'AF', 'asia'),
    ('Armenia', 'armenia', 'AM', 'asia'),
    ('Azerbaijan', 'azerbaijan', 'AZ', 'asia'),
    ('Bangladesh', 'bangladesh', 'BD', 'asia'),
    ('Bhutan', 'bhutan', 'BT', 'asia'),
    ('Brunei', 'brunei', 'BN', 'asia'),
    ('Cambodia', 'cambodia', 'KH', 'asia'),
    ('China', 'china', 'CN', 'asia'),
    ('Georgia', 'georgia', 'GE', 'asia'),
    ('India', 'india', 'IN', 'asia'),
    ('Indonesia', 'indonesia', 'ID', 'asia'),
    ('Japan', 'japan', 'JP', 'asia'),
    ('Kazakhstan', 'kazakhstan', 'KZ', 'asia'),
    ('Kyrgyzstan', 'kyrgyzstan', 'KG', 'asia'),
    ('Laos', 'laos', 'LA', 'asia'),
    ('Malaysia', 'malaysia', 'MY', 'asia'),
    ('Maldives', 'maldives', 'MV', 'asia'),
    ('Mongolia', 'mongolia', 'MN', 'asia'),
    ('Myanmar', 'myanmar', 'MM', 'asia'),
    ('Nepal', 'nepal', 'NP', 'asia'),
    ('North Korea', 'north-korea', 'KP', 'asia'),
    ('Pakistan', 'pakistan', 'PK', 'asia'),
    ('Philippines', 'philippines', 'PH', 'asia'),
    ('Singapore', 'singapore', 'SG', 'asia'),
    ('South Korea', 'south-korea', 'KR', 'asia'),
    ('Sri Lanka', 'sri-lanka', 'LK', 'asia'),
    ('Taiwan', 'taiwan', 'TW', 'asia'),
    ('Tajikistan', 'tajikistan', 'TJ', 'asia'),
    ('Thailand', 'thailand', 'TH', 'asia'),
    ('Timor-Leste', 'timor-leste', 'TL', 'asia'),
    ('Turkmenistan', 'turkmenistan', 'TM', 'asia'),
    ('Uzbekistan', 'uzbekistan', 'UZ', 'asia'),
    ('Vietnam', 'vietnam', 'VN', 'asia'),
    ('Bahrain', 'bahrain', 'BH', 'middle-east'),
    ('Iran', 'iran', 'IR', 'middle-east'),
    ('Iraq', 'iraq', 'IQ', 'middle-east'),
    ('Israel', 'israel', 'IL', 'middle-east'),
    ('Jordan', 'jordan', 'JO', 'middle-east'),
    ('Kuwait', 'kuwait', 'KW', 'middle-east'),
    ('Lebanon', 'lebanon', 'LB', 'middle-east'),
    ('Oman', 'oman', 'OM', 'middle-east'),
    ('Palestine', 'palestine', 'PS', 'middle-east'),
    ('Qatar', 'qatar', 'QA', 'middle-east'),
    ('Saudi Arabia', 'saudi-arabia', 'SA', 'middle-east'),
    ('Syria', 'syria', 'SY', 'middle-east'),
    ('Turkey', 'turkey', 'TR', 'middle-east'),
    ('United Arab Emirates', 'united-arab-emirates', 'AE', 'middle-east'),
    ('Yemen', 'yemen', 'YE', 'middle-east'),
    ('Albania', 'albania', 'AL', 'europe'),
    ('Andorra', 'andorra', 'AD', 'europe'),
    ('Austria', 'austria', 'AT', 'europe'),
    ('Belarus', 'belarus', 'BY', 'europe'),
    ('Belgium', 'belgium', 'BE', 'europe'),
    ('Bosnia and Herzegovina', 'bosnia-and-herzegovina', 'BA', 'europe'),
    ('Bulgaria', 'bulgaria', 'BG', 'europe'),
    ('Croatia', 'croatia', 'HR', 'europe'),
    ('Cyprus', 'cyprus', 'CY', 'europe'),
    ('Czechia', 'czechia', 'CZ', 'europe'),
    ('Denmark', 'denmark', 'DK', 'europe'),
    ('Estonia', 'estonia', 'EE', 'europe'),
    ('Finland', 'finland', 'FI', 'europe'),
    ('France', 'france', 'FR', 'europe'),
    ('Germany', 'germany', 'DE', 'europe'),
    ('Greece', 'greece', 'GR', 'europe'),
    ('Hungary', 'hungary', 'HU', 'europe'),
    ('Iceland', 'iceland', 'IS', 'europe'),
    ('Ireland', 'ireland', 'IE', 'europe'),
    ('Italy', 'italy', 'IT', 'europe'),
    ('Kosovo', 'kosovo', 'XK', 'europe'),
    ('Latvia', 'latvia', 'LV', 'europe'),
    ('Liechtenstein', 'liechtenstein', 'LI', 'europe'),
    ('Lithuania', 'lithuania', 'LT', 'europe'),
    ('Luxembourg', 'luxembourg', 'LU', 'europe'),
    ('Malta', 'malta', 'MT', 'europe'),
    ('Moldova', 'moldova', 'MD', 'europe'),
    ('Monaco', 'monaco', 'MC', 'europe'),
    ('Montenegro', 'montenegro', 'ME', 'europe'),
    ('Netherlands', 'netherlands', 'NL', 'europe'),
    ('North Macedonia', 'north-macedonia', 'MK', 'europe'),
    ('Norway', 'norway', 'NO', 'europe'),
    ('Poland', 'poland', 'PL', 'europe'),
    ('Portugal', 'portugal', 'PT', 'europe'),
    ('Romania', 'romania', 'RO', 'europe'),
    ('Russia', 'russia', 'RU', 'europe'),
    ('San Marino', 'san-marino', 'SM', 'europe'),
    ('Serbia', 'serbia', 'RS', 'europe'),
    ('Slovakia', 'slovakia', 'SK', 'europe'),
    ('Slovenia', 'slovenia', 'SI', 'europe'),
    ('Spain', 'spain', 'ES', 'europe'),
    ('Sweden', 'sweden', 'SE', 'europe'),
    ('Switzerland', 'switzerland', 'CH', 'europe'),
    ('Ukraine', 'ukraine', 'UA', 'europe'),
    ('United Kingdom', 'united-kingdom', 'GB', 'europe'),
    ('Vatican City', 'vatican-city', 'VA', 'europe'),
    ('Canada', 'canada', 'CA', 'north-america'),
    ('United States', 'united-states', 'US', 'north-america'),
    ('Antigua and Barbuda', 'antigua-and-barbuda', 'AG', 'latin-america'),
    ('Argentina', 'argentina', 'AR', 'latin-america'),
    ('Bahamas', 'bahamas', 'BS', 'latin-america'),
    ('Barbados', 'barbados', 'BB', 'latin-america'),
    ('Belize', 'belize', 'BZ', 'latin-america'),
    ('Bolivia', 'bolivia', 'BO', 'latin-america'),
    ('Brazil', 'brazil', 'BR', 'latin-america'),
    ('Chile', 'chile', 'CL', 'latin-america'),
    ('Colombia', 'colombia', 'CO', 'latin-america'),
    ('Costa Rica', 'costa-rica', 'CR', 'latin-america'),
    ('Cuba', 'cuba', 'CU', 'latin-america'),
    ('Dominica', 'dominica', 'DM', 'latin-america'),
    ('Dominican Republic', 'dominican-republic', 'DO', 'latin-america'),
    ('Ecuador', 'ecuador', 'EC', 'latin-america'),
    ('El Salvador', 'el-salvador', 'SV', 'latin-america'),
    ('Grenada', 'grenada', 'GD', 'latin-america'),
    ('Guatemala', 'guatemala', 'GT', 'latin-america'),
    ('Guyana', 'guyana', 'GY', 'latin-america'),
    ('Haiti', 'haiti', 'HT', 'latin-america'),
    ('Honduras', 'honduras', 'HN', 'latin-america'),
    ('Jamaica', 'jamaica', 'JM', 'latin-america'),
    ('Mexico', 'mexico', 'MX', 'latin-america'),
    ('Nicaragua', 'nicaragua', 'NI', 'latin-america'),
    ('Panama', 'panama', 'PA', 'latin-america'),
    ('Paraguay', 'paraguay', 'PY', 'latin-america'),
    ('Peru', 'peru', 'PE', 'latin-america'),
    ('Saint Kitts and Nevis', 'saint-kitts-and-nevis', 'KN', 'latin-america'),
    ('Saint Lucia', 'saint-lucia', 'LC', 'latin-america'),
    ('Saint Vincent and the Grenadines', 'saint-vincent-and-the-grenadines', 'VC', 'latin-america'),
    ('Suriname', 'suriname', 'SR', 'latin-america'),
    ('Trinidad and Tobago', 'trinidad-and-tobago', 'TT', 'latin-america'),
    ('Uruguay', 'uruguay', 'UY', 'latin-america'),
    ('Venezuela', 'venezuela', 'VE', 'latin-america'),
    ('Australia', 'australia', 'AU', 'oceania'),
    ('Fiji', 'fiji', 'FJ', 'oceania'),
    ('Kiribati', 'kiribati', 'KI', 'oceania'),
    ('Marshall Islands', 'marshall-islands', 'MH', 'oceania'),
    ('Micronesia', 'micronesia', 'FM', 'oceania'),
    ('Nauru', 'nauru', 'NR', 'oceania'),
    ('New Zealand', 'new-zealand', 'NZ', 'oceania'),
    ('Palau', 'palau', 'PW', 'oceania'),
    ('Papua New Guinea', 'papua-new-guinea', 'PG', 'oceania'),
    ('Samoa', 'samoa', 'WS', 'oceania'),
    ('Solomon Islands', 'solomon-islands', 'SB', 'oceania'),
    ('Tonga', 'tonga', 'TO', 'oceania'),
    ('Tuvalu', 'tuvalu', 'TV', 'oceania'),
    ('Vanuatu', 'vanuatu', 'VU', 'oceania'),
    ('Global / Multiple countries', 'global', 'XX', 'global')
) as v(name, slug, iso2, region_slug)
join public.regions r on r.slug = v.region_slug
on conflict (slug) do nothing;
