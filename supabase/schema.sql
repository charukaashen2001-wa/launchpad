-- =========================================================================
-- The Launchpad — Supabase schema
-- Run this once in Supabase Studio: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: guarded with "if not exists" / "or replace" where possible.
-- =========================================================================

create extension if not exists "pgcrypto";

-- -------------------------------------------------------------------------
-- ADMIN USERS (authorization allowlist on top of Supabase Auth)
-- Authentication happens via Supabase Auth (auth.users). This table decides
-- *authorization*: which authenticated users are allowed to act as admins.
-- There is no public sign-up flow in this app — rows here are only ever
-- inserted manually by the project owner (SQL editor or service-role script),
-- never from the browser. RLS on this table denies all client access, which
-- is what we want: it's an internal allowlist, not user-editable data.
-- -------------------------------------------------------------------------
create table if not exists public.admin_users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
-- No policies are created for admin_users -> RLS defaults to deny-all for
-- anon/authenticated roles. Only the service role (which bypasses RLS) or
-- the SQL editor can read/write it.

-- Helper: is the currently-authenticated user an admin?
-- SECURITY DEFINER lets this function read admin_users despite its RLS.
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.admin_users where id = auth.uid()
  );
$$;

-- -------------------------------------------------------------------------
-- Shared "touch updated_at" trigger
-- -------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -------------------------------------------------------------------------
-- PORTFOLIO PROJECTS
-- -------------------------------------------------------------------------
create table if not exists public.portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 2000),
  category text check (char_length(category) <= 100),
  website_url text check (website_url is null or website_url ~* '^https?://'),
  image_path text,   -- path inside the "media" storage bucket
  image_url text,    -- resolved public URL (denormalized for fast reads)
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_portfolio_updated_at on public.portfolio_projects;
create trigger trg_portfolio_updated_at
  before update on public.portfolio_projects
  for each row execute function public.set_updated_at();

alter table public.portfolio_projects enable row level security;

drop policy if exists "Public can read published projects" on public.portfolio_projects;
create policy "Public can read published projects"
  on public.portfolio_projects for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

drop policy if exists "Admins can insert projects" on public.portfolio_projects;
create policy "Admins can insert projects"
  on public.portfolio_projects for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update projects" on public.portfolio_projects;
create policy "Admins can update projects"
  on public.portfolio_projects for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete projects" on public.portfolio_projects;
create policy "Admins can delete projects"
  on public.portfolio_projects for delete
  to authenticated
  using (public.is_admin());

-- -------------------------------------------------------------------------
-- SERVICES
-- -------------------------------------------------------------------------
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 150),
  description text check (char_length(description) <= 1000),
  icon text not null default 'design',
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_services_updated_at on public.services;
create trigger trg_services_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

alter table public.services enable row level security;

drop policy if exists "Public can read published services" on public.services;
create policy "Public can read published services"
  on public.services for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

drop policy if exists "Admins can insert services" on public.services;
create policy "Admins can insert services"
  on public.services for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update services" on public.services;
create policy "Admins can update services"
  on public.services for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete services" on public.services;
create policy "Admins can delete services"
  on public.services for delete
  to authenticated
  using (public.is_admin());

-- -------------------------------------------------------------------------
-- TESTIMONIALS
-- -------------------------------------------------------------------------
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(customer_name) between 1 and 150),
  business_name text check (char_length(business_name) <= 150),
  quote text not null check (char_length(quote) between 1 and 1000),
  image_path text,
  image_url text,
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_testimonials_updated_at on public.testimonials;
create trigger trg_testimonials_updated_at
  before update on public.testimonials
  for each row execute function public.set_updated_at();

alter table public.testimonials enable row level security;

drop policy if exists "Public can read published testimonials" on public.testimonials;
create policy "Public can read published testimonials"
  on public.testimonials for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

drop policy if exists "Admins can insert testimonials" on public.testimonials;
create policy "Admins can insert testimonials"
  on public.testimonials for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update testimonials" on public.testimonials;
create policy "Admins can update testimonials"
  on public.testimonials for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete testimonials" on public.testimonials;
create policy "Admins can delete testimonials"
  on public.testimonials for delete
  to authenticated
  using (public.is_admin());

-- -------------------------------------------------------------------------
-- CONTACT ENQUIRIES
-- Public can INSERT (submit the form) but can never SELECT/UPDATE/DELETE —
-- that would leak every other visitor's enquiry. Only admins can read them.
-- -------------------------------------------------------------------------
create table if not exists public.contact_enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 200),
  business text check (char_length(business) <= 200),
  email text not null check (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  phone text check (char_length(phone) <= 50),
  message text not null check (char_length(message) between 1 and 5000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.contact_enquiries enable row level security;

drop policy if exists "Anyone can submit an enquiry" on public.contact_enquiries;
create policy "Anyone can submit an enquiry"
  on public.contact_enquiries for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Admins can read enquiries" on public.contact_enquiries;
create policy "Admins can read enquiries"
  on public.contact_enquiries for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update enquiries" on public.contact_enquiries;
create policy "Admins can update enquiries"
  on public.contact_enquiries for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete enquiries" on public.contact_enquiries;
create policy "Admins can delete enquiries"
  on public.contact_enquiries for delete
  to authenticated
  using (public.is_admin());

-- -------------------------------------------------------------------------
-- SITE SETTINGS (simple key/value store, e.g. contact email, social links)
-- -------------------------------------------------------------------------
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_settings_updated_at on public.site_settings;
create trigger trg_settings_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

alter table public.site_settings enable row level security;

drop policy if exists "Public can read settings" on public.site_settings;
create policy "Public can read settings"
  on public.site_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can upsert settings" on public.site_settings;
create policy "Admins can upsert settings"
  on public.site_settings for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update settings" on public.site_settings;
create policy "Admins can update settings"
  on public.site_settings for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

insert into public.site_settings (key, value) values
  ('contact_email', '"hello@thelaunchpad.studio"'),
  ('contact_phone', '""'),
  ('social_twitter', '""'),
  ('social_linkedin', '""')
on conflict (key) do nothing;

-- -------------------------------------------------------------------------
-- STORAGE — a single public "media" bucket for portfolio + testimonial images
-- -------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

drop policy if exists "Public read media" on storage.objects;
create policy "Public read media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'media');

drop policy if exists "Admins upload media" on storage.objects;
create policy "Admins upload media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'media' and public.is_admin());

drop policy if exists "Admins update media" on storage.objects;
create policy "Admins update media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'media' and public.is_admin());

drop policy if exists "Admins delete media" on storage.objects;
create policy "Admins delete media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'media' and public.is_admin());

-- -------------------------------------------------------------------------
-- Helpful indexes
-- -------------------------------------------------------------------------
create index if not exists idx_portfolio_published_sort on public.portfolio_projects (is_published, sort_order);
create index if not exists idx_services_published_sort on public.services (is_published, sort_order);
create index if not exists idx_testimonials_published_sort on public.testimonials (is_published, sort_order);
create index if not exists idx_enquiries_created on public.contact_enquiries (created_at desc);
create index if not exists idx_enquiries_read on public.contact_enquiries (is_read);

-- =========================================================================
-- Done. Next steps:
-- 1. Authentication -> Users -> Add user (create your first admin login).
-- 2. Run:  insert into public.admin_users (id, email)
--          select id, email from auth.users where email = 'you@example.com';
-- 3. Fill in assets/js/config.js with this project's URL + anon key.
-- =========================================================================
