-- Phase 5: Complete Auth, RBAC, Admin Workflows & Security Hardening
-- Apply AFTER:
--   1. 20261221090000_create_it_support_schema.sql
--   2. 20261221103000_add_rls_policies_and_grants.sql
--
-- Non-destructive: preserves all existing profiles, tickets, and comments rows.

begin;

-- ---------------------------------------------------------------------------
-- 1. Automatic profile creation for new Supabase Auth registrations
--    ALWAYS assigns role = 'employee' regardless of client-supplied metadata.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_full_name text;
begin
  v_email := nullif(pg_catalog.btrim(coalesce(new.email, '')), '');
  if v_email is null then
    raise exception 'Authenticated user must have a non-empty email address.';
  end if;

  v_full_name := nullif(
    pg_catalog.btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')),
    ''
  );
  if v_full_name is null then
    v_full_name := pg_catalog.split_part(v_email, '@', 1);
  end if;

  insert into public.profiles (id, full_name, email, role)
  values (new.id, v_full_name, v_email, 'employee')
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. Defense-in-depth trigger: block role changes outside trusted admin context
--    Allows SQL Editor (postgres / supabase_admin) and server service_role only.
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    if current_user not in ('postgres', 'supabase_admin')
       and coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'Role changes are restricted to trusted administrative processes.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_role on public.profiles;
create trigger trg_profiles_protect_role
  before update on public.profiles
  for each row
  execute function public.protect_profile_role();

-- ---------------------------------------------------------------------------
-- 3. Defense-in-depth trigger: tickets.assigned_to must reference an admin
-- ---------------------------------------------------------------------------
create or replace function public.validate_ticket_assignee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assigned_to is not null then
    if not exists (
      select 1
      from public.profiles
      where id = new.assigned_to
        and role = 'admin'
    ) then
      raise exception 'Tickets can only be assigned to administrator profiles.'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.validate_ticket_assignee() from public, anon, authenticated;

drop trigger if exists trg_tickets_validate_assignee on public.tickets;
create trigger trg_tickets_validate_assignee
  before insert or update of assigned_to on public.tickets
  for each row
  execute function public.validate_ticket_assignee();

-- ---------------------------------------------------------------------------
-- 4. Least-privilege grants (anonymous access stays completely disabled)
-- ---------------------------------------------------------------------------
revoke all on table public.profiles from public, anon, authenticated;
revoke all on table public.tickets from public, anon, authenticated;
revoke all on table public.comments from public, anon, authenticated;

-- Profiles: read-only for authenticated users (prevents self-promotion)
grant select on table public.profiles to authenticated;

-- Tickets: read, create, delete (admin via RLS), and update workflow columns ONLY
grant select, insert, delete on table public.tickets to authenticated;
grant update (status, priority, assigned_to, updated_at) on table public.tickets to authenticated;

-- Comments: read and create only
grant select, insert on table public.comments to authenticated;

-- ---------------------------------------------------------------------------
-- 5. RLS Policies (preserve Phase 4 policies + add admin delete policy)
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

drop policy if exists tickets_delete_admin_only on public.tickets;
create policy tickets_delete_admin_only
  on public.tickets
  for delete
  to authenticated
  using (public.is_admin());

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
