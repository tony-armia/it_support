-- Phase 4: Grants and Row Level Security (RLS) Policies
-- Apply AFTER 20261221090000_create_it_support_schema.sql in Supabase SQL Editor.
--
-- Security model:
--   - Anonymous (anon / public) access remains completely disabled.
--   - Employees can read their own profile, create/read their own tickets, and
--     read/add comments on their own tickets.
--   - Admins can read profiles, view all tickets, update ticket status only,
--     and read/add comments on any ticket.
--   - No authenticated user can edit profiles (prevents role escalation) or
--     delete tickets/comments.

begin;

-- Ensure anonymous and public access stays revoked.
revoke all on table public.profiles from public, anon;
revoke all on table public.tickets from public, anon;
revoke all on table public.comments from public, anon;

-- ---------------------------------------------------------------------------
-- Helper function: public.is_admin()
-- SECURITY DEFINER avoids RLS recursion when policies on profiles/tickets/comments
-- need to check whether the current authenticated user has role = 'admin'.
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Table & column privileges for authenticated users (least privilege)
-- ---------------------------------------------------------------------------
revoke all on table public.profiles from authenticated;
revoke all on table public.tickets from authenticated;
revoke all on table public.comments from authenticated;

-- Profiles: read-only (no INSERT/UPDATE/DELETE -> prevents role escalation)
grant select on table public.profiles to authenticated;

-- Tickets: read, create, and update status/updated_at ONLY
grant select, insert on table public.tickets to authenticated;
grant update (status, updated_at) on table public.tickets to authenticated;

-- Comments: read and create only
grant select, insert on table public.comments to authenticated;

-- ---------------------------------------------------------------------------
-- RLS Policies: public.profiles
-- ---------------------------------------------------------------------------
drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or public.is_admin()
  );

-- ---------------------------------------------------------------------------
-- RLS Policies: public.tickets
-- ---------------------------------------------------------------------------
drop policy if exists tickets_select_own_or_admin on public.tickets;
create policy tickets_select_own_or_admin
  on public.tickets
  for select
  to authenticated
  using (
    created_by = (select auth.uid())
    or public.is_admin()
  );

drop policy if exists tickets_insert_own on public.tickets;
create policy tickets_insert_own
  on public.tickets
  for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and status = 'open'
    and assigned_to is null
  );

drop policy if exists tickets_update_admin_only on public.tickets;
create policy tickets_update_admin_only
  on public.tickets
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- RLS Policies: public.comments
-- ---------------------------------------------------------------------------
drop policy if exists comments_select_accessible_tickets on public.comments;
create policy comments_select_accessible_tickets
  on public.comments
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.tickets t
      where t.id = comments.ticket_id
        and (
          t.created_by = (select auth.uid())
          or public.is_admin()
        )
    )
  );

drop policy if exists comments_insert_accessible_tickets on public.comments;
create policy comments_insert_accessible_tickets
  on public.comments
  for insert
  to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1
      from public.tickets t
      where t.id = comments.ticket_id
        and (
          t.created_by = (select auth.uid())
          or public.is_admin()
        )
    )
  );

commit;
