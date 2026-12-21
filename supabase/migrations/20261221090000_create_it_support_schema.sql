-- Phase 3: Internal IT Support Desk — Initial PostgreSQL Schema
-- Matches TypeScript models in src/types/ticket.ts:
--   priority: 'low' | 'medium' | 'high' | 'critical'
--   status:   'open' | 'in_progress' | 'resolved'
--   role:     'employee' | 'admin'
--
-- Note: Apply this migration manually via the Supabase SQL Editor
-- (or Supabase CLI in a later workflow). Do not add test data to migrations.

begin;

-- Ensure pgcrypto is available for gen_random_uuid() on older setups.
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helper trigger function: automatically keep updated_at current on UPDATE
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. profiles — extends Supabase Auth users (auth.users) with app data/role
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) > 0),
  email text not null unique check (char_length(trim(email)) > 0),
  role text not null default 'employee'
    check (role in ('employee', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. tickets — IT support requests submitted by employees
-- ---------------------------------------------------------------------------
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) > 0),
  description text not null check (char_length(trim(description)) > 0),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'critical')),
  status text not null default 'open'
    check (status in ('open', 'in_progress', 'resolved')),
  created_by uuid not null references public.profiles (id) on delete restrict,
  assigned_to uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_tickets_updated_at
  before update on public.tickets
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. comments — discussion/updates attached to a ticket
-- ---------------------------------------------------------------------------
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete restrict,
  body text not null check (char_length(trim(body)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_comments_updated_at
  before update on public.comments
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Indexes for common query patterns (ownership, status, sorting, comments)
-- ---------------------------------------------------------------------------
create index if not exists idx_profiles_role
  on public.profiles (role);

create index if not exists idx_tickets_created_by
  on public.tickets (created_by);

create index if not exists idx_tickets_assigned_to
  on public.tickets (assigned_to)
  where assigned_to is not null;

create index if not exists idx_tickets_status_created_at
  on public.tickets (status, created_at desc);

create index if not exists idx_tickets_created_at
  on public.tickets (created_at desc);

create index if not exists idx_comments_ticket_id_created_at
  on public.comments (ticket_id, created_at asc);

create index if not exists idx_comments_author_id
  on public.comments (author_id);

-- ---------------------------------------------------------------------------
-- Row Level Security (RLS) & Privilege Lockdown
-- ---------------------------------------------------------------------------
-- Enable RLS on every application table. With zero policies defined, Postgres
-- denies all access for non-privileged roles by default.
alter table public.profiles enable row level security;
alter table public.tickets enable row level security;
alter table public.comments enable row level security;

-- Revoke table privileges from public, anon, and authenticated until proper
-- authorization policies and backend API handlers are implemented.
-- Note: postgres (SQL Editor) and service_role (server-only) retain access.
revoke all on table public.profiles from public, anon, authenticated;
revoke all on table public.tickets from public, anon, authenticated;
revoke all on table public.comments from public, anon, authenticated;

commit;
