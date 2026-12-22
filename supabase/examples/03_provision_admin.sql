-- Phase 5 Example SQL: Trusted Administrator Provisioning
--
-- NEVER expose admin role promotion in the frontend, public signup form, or
-- authenticated user APIs. Promote administrators ONLY through a trusted
-- administrative process such as the Supabase SQL Editor (postgres role) or a
-- secured server-only script using service_role.
--
-- Prerequisite: The user has already registered and verified their email
-- (so a matching row exists in both auth.users and public.profiles).

-- Step 1: Promote an existing profile to admin
update public.profiles
set role = 'admin'
where email = 'REPLACE_WITH_VERIFIED_USER_EMAIL@example.com'
returning id, full_name, email, role, updated_at;

-- Step 2: Verify current admins
select id, full_name, email, role, created_at
from public.profiles
where role = 'admin'
order by created_at asc;

-- Optional: Verify an employee cannot self-promote via SQL simulation
-- (Run ONLY in a rolled-back transaction to test.)
/*
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"REPLACE_EMPLOYEE_UUID","role":"authenticated"}';
  update public.profiles set role = 'admin' where id = 'REPLACE_EMPLOYEE_UUID';
  -- Expected: ERROR: permission denied for table profiles
rollback;
*/
