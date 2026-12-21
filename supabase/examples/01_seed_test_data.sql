-- Phase 3 Example SQL: Seed Test Data (DO NOT run as a migration)
--
-- PREREQUISITE:
-- Because public.profiles.id references auth.users(id), you MUST create two
-- test users in the Supabase Dashboard BEFORE running the inserts below:
--   1. Supabase Dashboard -> Authentication -> Users -> Add user -> Create new user
--   2. Create one employee user: employee@example.com
--   3. Create one admin user:    admin@example.com
--   4. Copy each user's UUID from the Users table (or run Step 0 below).

-- Step 0 (Optional): List Auth users to copy their UUIDs
select id, email, created_at
from auth.users
order by created_at desc;

-- Step 1: Insert matching profiles
-- Replace <EMPLOYEE_AUTH_USER_UUID> and <ADMIN_AUTH_USER_UUID> with the real UUIDs.
insert into public.profiles (id, full_name, email, role)
values
  ('<EMPLOYEE_AUTH_USER_UUID>', 'Alex Rivera', 'employee@example.com', 'employee'),
  ('<ADMIN_AUTH_USER_UUID>', 'Jordan Patel', 'admin@example.com', 'admin');

-- Step 2: Insert sample tickets covering all priorities and statuses
insert into public.tickets (title, description, priority, status, created_by, assigned_to)
values
  (
    'VPN disconnects every 15 minutes',
    'Corporate VPN drops on macOS 15 when switching between office Wi-Fi networks.',
    'high',
    'in_progress',
    (select id from public.profiles where email = 'employee@example.com'),
    (select id from public.profiles where email = 'admin@example.com')
  ),
  (
    'Request dual monitor adapter',
    'Need a USB-C to HDMI adapter for the second monitor at Desk 4B.',
    'low',
    'open',
    (select id from public.profiles where email = 'employee@example.com'),
    null
  ),
  (
    'Payroll portal returns 500 error',
    'Unable to download monthly payslips; page shows an internal server error.',
    'critical',
    'open',
    (select id from public.profiles where email = 'employee@example.com'),
    (select id from public.profiles where email = 'admin@example.com')
  ),
  (
    'Laptop battery replacement',
    'Battery health dropped below 60% and no longer holds charge for meetings.',
    'medium',
    'resolved',
    (select id from public.profiles where email = 'employee@example.com'),
    (select id from public.profiles where email = 'admin@example.com')
  );

-- Step 3: Insert sample comments on tickets
insert into public.comments (ticket_id, author_id, body)
values
  (
    (select id from public.tickets where title = 'VPN disconnects every 15 minutes'),
    (select id from public.profiles where email = 'admin@example.com'),
    'Investigating gateway logs and checking whether the latest VPN client update resolves the timeout.'
  ),
  (
    (select id from public.tickets where title = 'VPN disconnects every 15 minutes'),
    (select id from public.profiles where email = 'employee@example.com'),
    'Thanks! It happened again around 10:15 AM if that helps narrow down the log window.'
  ),
  (
    (select id from public.tickets where title = 'Laptop battery replacement'),
    (select id from public.profiles where email = 'admin@example.com'),
    'Battery replaced and tested. Closing this ticket.'
  );
