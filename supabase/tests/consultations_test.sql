-- Consultations: who can book, see and change them, and the data rules.
-- Run with: npx supabase test db
begin;
select plan(14);

create or replace function pg_temp.make_user(p_id uuid, p_email text, p_role public.app_role)
returns void language plpgsql as $$
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (p_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', p_email,
          jsonb_build_object('role', p_role), jsonb_build_object('full_name', split_part(p_email, '@', 1)), now(), now());
end $$;

create or replace function pg_temp.login(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.make_user('a3000000-0000-0000-0000-000000000001', 'co-admin@sbs.test', 'admin');
select pg_temp.make_user('e3000000-0000-0000-0000-000000000001', 'co-emp1@sbs.test', 'employee');
select pg_temp.make_user('e3000000-0000-0000-0000-000000000002', 'co-emp2@sbs.test', 'employee');
select pg_temp.make_user('b3000000-0000-0000-0000-000000000001', 'co-rev@sbs.test', 'reviewer');

select pg_temp.login('a3000000-0000-0000-0000-000000000001');
insert into public.clients (id, name) values
  ('c3000000-0000-0000-0000-000000000001', 'Team client'),
  ('c3000000-0000-0000-0000-000000000002', 'Other client');
insert into public.projects (id, client_id, name, service) values
  ('d3000000-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000001', 'Team app', 'web_development'),
  ('d3000000-0000-0000-0000-000000000002', 'c3000000-0000-0000-0000-000000000002', 'Other app', 'web_development');
insert into public.project_members (project_id, employee_id) values
  ('d3000000-0000-0000-0000-000000000001', 'e3000000-0000-0000-0000-000000000001');

select lives_ok($$
  insert into public.consultations (id, client_id, project_id, host_id, scheduled_at, topic, mode, meeting_link)
  values ('f3000000-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000002',
          'd3000000-0000-0000-0000-000000000002', 'e3000000-0000-0000-0000-000000000002',
          now() + interval '1 day', 'Scope call', 'online', 'https://meet.example.com/abc');
$$, 'an admin can book a consultation for an employee');

select throws_ok($$
  insert into public.consultations (host_id, scheduled_at, topic, contact_name)
  values ('b3000000-0000-0000-0000-000000000001', now(), 'x', 'Someone');
$$, 'P0001', 'Consultations are hosted by admins or employees.', 'a reviewer cannot host');

select throws_ok($$
  insert into public.consultations (client_id, project_id, scheduled_at, topic)
  values ('c3000000-0000-0000-0000-000000000001', 'd3000000-0000-0000-0000-000000000002', now(), 'x');
$$, 'P0001', 'That project belongs to another client.', 'the project must belong to the client');

select throws_like($$
  insert into public.consultations (scheduled_at, topic) values (now(), 'Nobody');
$$, '%consultations_with_someone%', 'a consultation needs a client or a contact');

select throws_like($$
  insert into public.consultations (scheduled_at, topic, contact_name, mode, meeting_link)
  values (now(), 'x', 'P', 'online', 'javascript:alert(1)');
$$, '%meeting_link%', 'meeting links must be https');

-- Employee 1
select pg_temp.login('e3000000-0000-0000-0000-000000000001');

select lives_ok($$
  insert into public.consultations (id, contact_name, contact_phone, scheduled_at, topic, mode, location, host_id)
  values ('f3000000-0000-0000-0000-000000000002', 'Prospect Ravi', '+91 98765 43210', now() + interval '2 days',
          'Discovery call', 'phone', 'Should be dropped', 'e3000000-0000-0000-0000-000000000002');
$$, 'an employee can book a consultation with a prospect');

select is(
  (select host_id::text || '|' || coalesce(location, 'null') from public.consultations
    where id = 'f3000000-0000-0000-0000-000000000002'),
  'e3000000-0000-0000-0000-000000000001|null',
  'the employee is always the host, and fields for other modes are cleared');

select lives_ok($$
  insert into public.consultations (client_id, scheduled_at, topic)
  values ('c3000000-0000-0000-0000-000000000001', now(), 'Demo');
$$, 'an employee can book with a client of their project');

select throws_ok($$
  insert into public.consultations (client_id, scheduled_at, topic)
  values ('c3000000-0000-0000-0000-000000000002', now(), 'Demo');
$$, '42501', 'You can only book consultations with clients of your projects.', 'but not with other clients');

select is((select count(*)::int from public.consultations), 2, 'an employee sees only the ones they host');

update public.consultations set status = 'completed' where id = 'f3000000-0000-0000-0000-000000000001';
select pg_temp.login('a3000000-0000-0000-0000-000000000001');
select is((select status::text from public.consultations where id = 'f3000000-0000-0000-0000-000000000001'),
  'scheduled', 'an employee cannot change a consultation hosted by someone else');
select pg_temp.login('e3000000-0000-0000-0000-000000000001');

select lives_ok($$
  update public.consultations set status = 'completed', notes = 'Wants a quote'
  where id = 'f3000000-0000-0000-0000-000000000002';
$$, 'an employee can complete their own consultation');

-- Reviewer
select pg_temp.login('b3000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.consultations), 0, 'a reviewer sees no consultations');

-- Anonymous
select set_config('role', 'anon', true);
select throws_like($$ select 1 from public.consultations $$, '%permission denied%', 'anonymous users have no access');

select * from finish();
rollback;
