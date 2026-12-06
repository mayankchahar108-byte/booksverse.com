-- BOOKVERSE database foundation
-- Run this file in Supabase > SQL Editor > New query.
-- IMPORTANT: This creates the initial tables and safe starter policies.
-- Admin accounts must be granted by the project owner in the SQL Editor.
-- Do not put a Supabase service_role key or admin password in website JavaScript.

create extension if not exists pgcrypto;

-- 1) User profiles. A profile is created automatically after signup.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'reader'
    check (role in ('reader','student','professor','contributor','admin')),
  approval_status text not null default 'approved'
    check (approval_status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2) Book submissions. New submissions remain pending until an admin approves.
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author_name text not null,
  description text,
  language text,
  category text,
  cover_path text,
  pdf_path text,
  isbn text,
  publication_year integer,
  publisher text,
  submitted_by uuid references public.profiles(id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','hidden')),
  copyright_declaration boolean not null default false,
  review_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint books_year_reasonable check (
    publication_year is null or publication_year between 1000 and 2200
  )
);

create index if not exists books_status_created_idx
  on public.books(status, created_at desc);
create index if not exists books_category_idx
  on public.books(category);
create index if not exists books_language_idx
  on public.books(language);
create index if not exists books_submitted_by_idx
  on public.books(submitted_by);

-- 3) Keep updated_at current.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists books_set_updated_at on public.books;
create trigger books_set_updated_at
before update on public.books
for each row execute function public.set_updated_at();

-- 4) Create a basic reader profile whenever someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, role, approval_status)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    'reader',
    'approved'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 5) Admin check. The function reads profiles without causing RLS recursion.
create or replace function public.is_bookverse_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
      and approval_status = 'approved'
  );
$$;

revoke all on function public.is_bookverse_admin() from public;
grant execute on function public.is_bookverse_admin() to authenticated;

-- 6) Enable Row Level Security.
alter table public.profiles enable row level security;
alter table public.books enable row level security;

-- 7) Remove policies with these names first, so this script can be rerun.
drop policy if exists "Profiles: read own or admin" on public.profiles;
drop policy if exists "Profiles: admin manages" on public.profiles;
drop policy if exists "Books: public reads approved" on public.books;
drop policy if exists "Books: submit own pending" on public.books;
drop policy if exists "Books: submitter reads own" on public.books;
drop policy if exists "Books: submitter edits own pending" on public.books;
drop policy if exists "Books: admin manages" on public.books;

-- Profiles: users can read only their own profile; admins can read all.
create policy "Profiles: read own or admin"
on public.profiles for select
to authenticated
using (id = (select auth.uid()) or public.is_bookverse_admin());

-- Only admins can change roles, approvals, or profile records.
create policy "Profiles: admin manages"
on public.profiles for all
to authenticated
using (public.is_bookverse_admin())
with check (public.is_bookverse_admin());

-- Visitors can read only approved books.
create policy "Books: public reads approved"
on public.books for select
to anon, authenticated
using (status = 'approved' or submitted_by = (select auth.uid())
       or public.is_bookverse_admin());

-- Signed-in users can submit books, but only as pending and under their own account.
create policy "Books: submit own pending"
on public.books for insert
to authenticated
with check (
  submitted_by = (select auth.uid())
  and status = 'pending'
  and copyright_declaration = true
);

-- Submitters may update their own pending submission, but cannot approve it.
create policy "Books: submitter edits own pending"
on public.books for update
to authenticated
using (submitted_by = (select auth.uid()) and status = 'pending')
with check (
  submitted_by = (select auth.uid())
  and status = 'pending'
  and copyright_declaration = true
);

-- Admins can review, approve, reject, hide, and manage every book.
create policy "Books: admin manages"
on public.books for all
to authenticated
using (public.is_bookverse_admin())
with check (public.is_bookverse_admin());

-- 8) Grants needed by the browser client. RLS still controls which rows are visible.
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.books to anon, authenticated;

-- 9) After running this script, promote your own account to admin manually:
-- Find your account UUID in Supabase > Authentication > Users, then run:
-- update public.profiles
-- set role = 'admin', approval_status = 'approved'
-- where id = 'PASTE-YOUR-USER-UUID-HERE';
--
-- Never let the public website change a user's role to admin.
--
-- NOTE: Storage buckets and Storage RLS policies are not created here.
-- Create private buckets and their policies separately before enabling PDF uploads.
