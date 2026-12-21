-- Phase 3 Example SQL: Verification, CRUD Operations & Constraint Tests
-- Run individual sections in the Supabase SQL Editor (do not run all at once).

-- ===========================================================================
-- SECTION A: VERIFY SCHEMA, INDEXES, CONSTRAINTS & SECURITY
-- ===========================================================================

-- A1. Confirm the three application tables exist and RLS is enabled
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('profiles', 'tickets', 'comments')
order by tablename;

-- A2. Inspect columns, data types, nullability, and defaults
select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('profiles', 'tickets', 'comments')
order by table_name, ordinal_position;

-- A3. Inspect primary keys, foreign keys, unique, and CHECK constraints
select
  cl.relname as table_name,
  con.conname as constraint_name,
  con.contype as constraint_type, -- p=PK, f=FK, u=UNIQUE, c=CHECK
  pg_get_constraintdef(con.oid) as definition
from pg_constraint con
join pg_class cl on cl.oid = con.conrelid
join pg_namespace ns on ns.oid = cl.relnamespace
where ns.nspname = 'public'
  and cl.relname in ('profiles', 'tickets', 'comments')
order by cl.relname, con.contype, con.conname;

-- A4. Inspect indexes
select tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in ('profiles', 'tickets', 'comments')
order by tablename, indexname;

-- A5. Confirm public, anon, and authenticated have NO table grants
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('profiles', 'tickets', 'comments')
  and grantee in ('PUBLIC', 'anon', 'authenticated')
order by table_name, grantee;
-- Expected: 0 rows.


-- ===========================================================================
-- SECTION B: CREATE (INSERT)
-- ===========================================================================

-- B1. Create a new ticket (priority defaults to 'medium', status to 'open')
insert into public.tickets (title, description, created_by)
values (
  'Email client asks for password repeatedly',
  'Outlook prompts for sign-in every time the laptop wakes from sleep.',
  (select id from public.profiles where email = 'employee@example.com')
)
returning id, title, priority, status, created_at;

-- B2. Add a comment to that ticket
insert into public.comments (ticket_id, author_id, body)
values (
  (select id from public.tickets where title = 'Email client asks for password repeatedly'),
  (select id from public.profiles where email = 'admin@example.com'),
  'Try clearing cached credentials in Credential Manager and re-authenticating.'
)
returning id, ticket_id, body, created_at;


-- ===========================================================================
-- SECTION C: READ (SELECT)
-- ===========================================================================

-- C1. List all tickets with requester and assignee names (newest first)
select
  t.id,
  t.title,
  t.priority,
  t.status,
  creator.full_name as created_by_name,
  assignee.full_name as assigned_to_name,
  t.created_at,
  t.updated_at
from public.tickets t
join public.profiles creator on creator.id = t.created_by
left join public.profiles assignee on assignee.id = t.assigned_to
order by t.created_at desc;

-- C2. Filter tickets by status (matches the Phase 2 status filter)
select id, title, priority, status, created_at
from public.tickets
where status = 'open'
order by created_at desc;

-- C3. Read comments for one ticket chronologically
select
  c.id,
  p.full_name as author_name,
  p.role as author_role,
  c.body,
  c.created_at
from public.comments c
join public.profiles p on p.id = c.author_id
where c.ticket_id = (
  select id from public.tickets where title = 'VPN disconnects every 15 minutes'
)
order by c.created_at asc;

-- C4. Compute dashboard summary statistics dynamically (matches TicketStats)
select
  count(*) as total_tickets,
  count(*) filter (where status = 'open') as open_tickets,
  count(*) filter (where status = 'in_progress') as in_progress_tickets,
  count(*) filter (where status = 'resolved') as resolved_tickets
from public.tickets;


-- ===========================================================================
-- SECTION D: UPDATE
-- ===========================================================================

-- D1. Assign the ticket and move its status to in_progress
-- Notice updated_at updates automatically via trg_tickets_updated_at.
update public.tickets
set
  status = 'in_progress',
  assigned_to = (select id from public.profiles where email = 'admin@example.com')
where title = 'Email client asks for password repeatedly'
returning id, title, status, assigned_to, created_at, updated_at;

-- D2. Resolve the ticket
update public.tickets
set status = 'resolved'
where title = 'Email client asks for password repeatedly'
returning id, title, status, updated_at;


-- ===========================================================================
-- SECTION E: DELETE
-- ===========================================================================

-- E1. Delete a single comment
delete from public.comments
where body = 'Try clearing cached credentials in Credential Manager and re-authenticating.'
returning id, body;

-- E2. Delete a ticket (also deletes any remaining comments on it via ON DELETE CASCADE)
delete from public.tickets
where title = 'Email client asks for password repeatedly'
returning id, title;


-- ===========================================================================
-- SECTION F: CONSTRAINT TESTS (UNCOMMENT ONE AT A TIME TO TEST)
-- Every statement below SHOULD FAIL with a PostgreSQL error.
-- ===========================================================================

-- F1. Invalid priority — violates tickets_priority_check
-- Expected error: new row for relation "tickets" violates check constraint
/*
insert into public.tickets (title, description, priority, created_by)
values (
  'Test invalid priority',
  'Should fail because urgent is not allowed.',
  'urgent',
  (select id from public.profiles where email = 'employee@example.com')
);
*/

-- F2. Invalid status — violates tickets_status_check
-- Expected error: new row for relation "tickets" violates check constraint
/*
insert into public.tickets (title, description, status, created_by)
values (
  'Test invalid status',
  'Should fail because closed is not allowed.',
  'closed',
  (select id from public.profiles where email = 'employee@example.com')
);
*/

-- F3. Invalid role — violates profiles_role_check
-- Expected error: new row for relation "profiles" violates check constraint
/*
update public.profiles
set role = 'superadmin'
where email = 'employee@example.com';
*/

-- F4. Whitespace-only title — violates tickets_title_check
-- Expected error: new row for relation "tickets" violates check constraint
/*
insert into public.tickets (title, description, created_by)
values (
  '   ',
  'Should fail because trimmed title is empty.',
  (select id from public.profiles where email = 'employee@example.com')
);
*/

-- F5. Nonexistent created_by UUID — violates foreign key constraint
-- Expected error: insert or update on table "tickets" violates foreign key constraint
/*
insert into public.tickets (title, description, created_by)
values (
  'Orphan ticket',
  'Should fail because profile UUID does not exist.',
  '00000000-0000-0000-0000-000000000000'
);
*/

-- F6. Duplicate email — violates UNIQUE constraint on profiles.email
-- Expected error: duplicate key value violates unique constraint
/*
insert into public.profiles (id, full_name, email, role)
values (
  '00000000-0000-0000-0000-000000000000',
  'Duplicate User',
  'employee@example.com',
  'employee'
);
*/

-- F7. Deleting a profile that owns tickets — blocked by ON DELETE RESTRICT
-- Expected error: update or delete on table "profiles" violates foreign key constraint
/*
delete from public.profiles
where email = 'employee@example.com';
*/
