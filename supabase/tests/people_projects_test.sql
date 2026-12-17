-- Access control and business rules for employees, projects, tasks, work
-- logs, leave, client visits and project billing.
-- Run with: npx supabase test db
begin;
select plan(46);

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

create or replace function pg_temp.logout() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Income already in the database (local sample data), so report checks
-- measure only this test's rows.
create temp table baseline as
  select coalesce(sum(amount_paise), 0)::bigint as project_income
  from public.project_billing
  where status = 'received' and received_on between current_date - 30 and current_date;
grant select on baseline to authenticated;

select pg_temp.make_user('a2000000-0000-0000-0000-000000000001', 'pp-admin@sbs.test', 'admin');
select pg_temp.make_user('e2000000-0000-0000-0000-000000000001', 'pp-emp1@sbs.test', 'employee');
select pg_temp.make_user('e2000000-0000-0000-0000-000000000002', 'pp-emp2@sbs.test', 'employee');
select pg_temp.make_user('e2000000-0000-0000-0000-000000000003', 'pp-emp3@sbs.test', 'employee');
select pg_temp.make_user('b2000000-0000-0000-0000-000000000001', 'pp-rev@sbs.test', 'reviewer');

-- ---------------------------------------------------------------------------
-- Admin sets up a client, a project and its team
-- ---------------------------------------------------------------------------
select pg_temp.login('a2000000-0000-0000-0000-000000000001');

select lives_ok($$
  insert into public.clients (id, name, company, city) values
    ('c2000000-0000-0000-0000-000000000001', 'Asha Rao', 'Acme Retail', 'Bengaluru'),
    ('c2000000-0000-0000-0000-000000000002', 'Other Client', null, null);
  insert into public.projects (id, client_id, name, service, start_on, due_on) values
    ('d2000000-0000-0000-0000-000000000001', 'c2000000-0000-0000-0000-000000000001', 'Store agent', 'custom_agent',
     current_date - 10, current_date + 30),
    ('d2000000-0000-0000-0000-000000000002', 'c2000000-0000-0000-0000-000000000002', 'Other app', 'web_development',
     null, null);
  insert into public.project_members (project_id, employee_id, role) values
    ('d2000000-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-000000000001', 'Lead developer'),
    ('d2000000-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-000000000002', null);
$$, 'an admin can create clients, projects and teams');

select throws_like($$
  insert into public.project_members (project_id, employee_id)
  values ('d2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001')
$$, 'Only team members with the employee role%', 'only employees can join a project');

select throws_like($$
  insert into public.employees (profile_id) values ('b2000000-0000-0000-0000-000000000001')
$$, 'Only team members with the employee role%', 'only employees get an HR record');

select lives_ok($$
  insert into public.employees (profile_id, employment_type, designation, pay_type, pay_rate_paise, upi_id)
  values ('e2000000-0000-0000-0000-000000000001', 'freelancer', 'AI engineer', 'hourly', 80000, 'emp1@okaxis'),
         ('e2000000-0000-0000-0000-000000000002', 'part_time', 'Designer', 'monthly', 3000000, null)
$$, 'an admin can record pay and employment type');

select throws_ok($$
  insert into public.employees (profile_id, pay_type) values ('e2000000-0000-0000-0000-000000000003', 'hourly')
$$, '23514', null, 'a pay type needs a rate');

select lives_ok($$
  insert into public.milestones (id, project_id, title, due_on) values
    ('f2000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000001', 'MVP', current_date + 7),
    ('f2000000-0000-0000-0000-000000000002', 'd2000000-0000-0000-0000-000000000002', 'Design', null);
  insert into public.project_billing (id, project_id, milestone_id, title, amount_paise, due_on) values
    ('92000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000001',
     'f2000000-0000-0000-0000-000000000001', 'MVP payment', 5000000, current_date + 7);
$$, 'an admin can plan milestones and billing');

select throws_like($$
  insert into public.project_billing (project_id, milestone_id, title, amount_paise)
  values ('d2000000-0000-0000-0000-000000000001', 'f2000000-0000-0000-0000-000000000002', 'Wrong', 100)
$$, 'That milestone belongs to another project%', 'billing cannot use another project''s milestone');

-- ---------------------------------------------------------------------------
-- Visibility: members only, and never the money
-- ---------------------------------------------------------------------------
select pg_temp.login('e2000000-0000-0000-0000-000000000001');

select is((select count(*)::int from public.projects where id::text like 'd2000000%'), 1,
  'a member sees only their own project');
select is((select count(*)::int from public.project_billing), 0, 'employees never see project billing');
select is((select count(*)::int from public.clients where id::text like 'c2000000%'), 1,
  'a member sees the client of their project only');
select is((select count(*)::int from public.profiles where email like 'pp-emp%'), 2,
  'a member sees themselves and teammates, not other employees');
select is((select count(*)::int from public.employees where profile_id::text like 'e2000000%'), 1,
  'an employee sees only their own HR record');

update public.employees set pay_rate_paise = 999999 where profile_id = 'e2000000-0000-0000-0000-000000000001';
select is((select pay_rate_paise from public.employees where profile_id = 'e2000000-0000-0000-0000-000000000001'), 80000,
  'an employee cannot change their own pay');

select pg_temp.login('e2000000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.projects where id::text like 'd2000000%'), 0,
  'a non-member sees no projects');
select is((select count(*)::int from public.milestones where id::text like 'f2000000%'), 0,
  'a non-member sees no milestones');

-- ---------------------------------------------------------------------------
-- Kanban tasks
-- ---------------------------------------------------------------------------
select pg_temp.login('e2000000-0000-0000-0000-000000000001');

select lives_ok($$
  insert into public.tasks (id, project_id, milestone_id, title, assignee_id, created_by)
  values ('72000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000001',
          'f2000000-0000-0000-0000-000000000001', 'Build the RAG pipeline',
          'e2000000-0000-0000-0000-000000000002', 'e2000000-0000-0000-0000-000000000002')
$$, 'a member can add a task for a teammate');
select is((select created_by from public.tasks where id = '72000000-0000-0000-0000-000000000001'),
  'e2000000-0000-0000-0000-000000000001'::uuid, 'the task author is always the caller');

select throws_like($$
  insert into public.tasks (project_id, title, assignee_id)
  values ('d2000000-0000-0000-0000-000000000001', 'x', 'e2000000-0000-0000-0000-000000000003')
$$, 'Tasks can only be assigned to members%', 'tasks cannot be assigned outside the project');

select throws_like($$
  insert into public.tasks (project_id, milestone_id, title)
  values ('d2000000-0000-0000-0000-000000000001', 'f2000000-0000-0000-0000-000000000002', 'x')
$$, 'That milestone belongs to another project%', 'tasks cannot use another project''s milestone');

update public.tasks set status = 'done' where id = '72000000-0000-0000-0000-000000000001';
select isnt((select completed_at from public.tasks where id = '72000000-0000-0000-0000-000000000001'), null,
  'finishing a task stamps its completion time');

select throws_like($$
  update public.tasks set project_id = 'd2000000-0000-0000-0000-000000000002'
  where id = '72000000-0000-0000-0000-000000000001'
$$, 'A task cannot move to another project%', 'tasks stay in their project');

select pg_temp.login('e2000000-0000-0000-0000-000000000002');
delete from public.tasks where id = '72000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.tasks where id = '72000000-0000-0000-0000-000000000001'), 1,
  'only the author can delete a task');

select pg_temp.login('e2000000-0000-0000-0000-000000000003');
select throws_ok($$
  insert into public.tasks (project_id, title) values ('d2000000-0000-0000-0000-000000000001', 'Sneaky')
$$, '42501', null, 'a non-member cannot add tasks');

-- ---------------------------------------------------------------------------
-- Work logs
-- ---------------------------------------------------------------------------
select pg_temp.login('e2000000-0000-0000-0000-000000000001');

select lives_ok($$
  insert into public.work_logs (id, project_id, work_date, minutes, summary)
  values ('62000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000001',
          public.ist_today(), 120, 'Wired up retrieval')
$$, 'an employee can log time on their project');
select throws_like($$
  insert into public.work_logs (work_date, minutes, summary) values (public.ist_today() + 1, 60, 'x')
$$, 'Work cannot be logged for a future date%', 'no future work logs');
select throws_like($$
  insert into public.work_logs (work_date, minutes, summary) values (public.ist_today() - 8, 60, 'x')
$$, 'You can log work for the last 7 days only%', 'old days are locked for employees');
select throws_like($$
  insert into public.work_logs (work_date, minutes, summary) values (public.ist_today(), 900, 'x')
$$, 'That would be more than 16 hours%', 'no more than 16 hours a day');

select pg_temp.login('e2000000-0000-0000-0000-000000000003');
select throws_like($$
  insert into public.work_logs (project_id, work_date, minutes, summary)
  values ('d2000000-0000-0000-0000-000000000001', public.ist_today(), 60, 'x')
$$, 'You can only log time on your own projects%', 'no logging on other people''s projects');
select is((select count(*)::int from public.work_logs where id = '62000000-0000-0000-0000-000000000001'), 0,
  'employees cannot read each other''s logs');

-- ---------------------------------------------------------------------------
-- Leave
-- ---------------------------------------------------------------------------
select pg_temp.login('e2000000-0000-0000-0000-000000000001');

insert into public.leave_requests (id, leave_type, start_on, end_on, status, reviewed_by)
values ('52000000-0000-0000-0000-000000000001', 'casual', current_date + 10, current_date + 11, 'approved',
        'e2000000-0000-0000-0000-000000000001');
select is((select row(status::text, reviewed_by)::text from public.leave_requests
           where id = '52000000-0000-0000-0000-000000000001'),
  row('pending', null::uuid)::text, 'new leave is always pending and unreviewed');

select throws_like($$
  update public.leave_requests set status = 'approved' where id = '52000000-0000-0000-0000-000000000001'
$$, 'Only an admin can review leave%', 'employees cannot approve their own leave');

select throws_like($$
  insert into public.leave_requests (leave_type, start_on, end_on) values ('sick', current_date + 11, current_date + 12)
$$, 'These dates overlap another leave request%', 'overlapping leave is refused');

select pg_temp.login('a2000000-0000-0000-0000-000000000001');
select throws_ok($$
  update public.leave_requests set status = 'rejected' where id = '52000000-0000-0000-0000-000000000001'
$$, '23514', null, 'rejecting leave needs a reason');
update public.leave_requests set status = 'approved' where id = '52000000-0000-0000-0000-000000000001';
select is((select reviewed_by from public.leave_requests where id = '52000000-0000-0000-0000-000000000001'),
  'a2000000-0000-0000-0000-000000000001'::uuid, 'approval records the reviewer');

select pg_temp.login('e2000000-0000-0000-0000-000000000001');
update public.leave_requests set status = 'cancelled', start_on = current_date
where id = '52000000-0000-0000-0000-000000000001';
select is((select row(status::text, start_on)::text from public.leave_requests
           where id = '52000000-0000-0000-0000-000000000001'),
  row('cancelled', current_date + 10)::text, 'an employee can cancel future leave but not rewrite it');

-- ---------------------------------------------------------------------------
-- Client visits and travel claims
-- ---------------------------------------------------------------------------
select lives_ok($$
  insert into public.client_visits (id, client_id, project_id, visited_on, location, purpose, employee_id)
  values ('42000000-0000-0000-0000-000000000001', 'c2000000-0000-0000-0000-000000000001',
          'd2000000-0000-0000-0000-000000000001', current_date, 'Acme HQ, Bengaluru', 'Demo the MVP',
          'e2000000-0000-0000-0000-000000000002')
$$, 'an employee can record a visit to their client');
select is((select employee_id from public.client_visits where id = '42000000-0000-0000-0000-000000000001'),
  'e2000000-0000-0000-0000-000000000001'::uuid, 'visits are always recorded as the caller''s');

select throws_like($$
  insert into public.client_visits (client_id, project_id, visited_on, location, purpose)
  values ('c2000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000002', current_date, 'x', 'y')
$$, 'That project belongs to another client%', 'a visit''s project must belong to the client');

select lives_ok($$
  insert into public.expenses (category_id, title, amount_paise, spent_on, receipt_path, client_visit_id)
  values ('travel', 'Cab to Acme', 60000, current_date,
          'e2000000-0000-0000-0000-000000000001/33333333-3333-3333-3333-333333333333.pdf',
          '42000000-0000-0000-0000-000000000001')
$$, 'a travel claim can be linked to one''s own visit');

select pg_temp.login('e2000000-0000-0000-0000-000000000003');
select throws_like($$
  insert into public.client_visits (client_id, visited_on, location, purpose)
  values ('c2000000-0000-0000-0000-000000000001', current_date, 'x', 'y')
$$, 'You can only record visits to clients of your projects%', 'no visits to other teams'' clients');

select pg_temp.login('e2000000-0000-0000-0000-000000000002');
select throws_like($$
  insert into public.expenses (category_id, title, amount_paise, spent_on, receipt_path, client_visit_id)
  values ('travel', 'Cab', 60000, current_date,
          'e2000000-0000-0000-0000-000000000002/44444444-4444-4444-4444-444444444444.pdf',
          '42000000-0000-0000-0000-000000000001')
$$, 'A claim can only be linked to your own client visit%', 'a claim cannot use someone else''s visit');

-- ---------------------------------------------------------------------------
-- Project income and reporting
-- ---------------------------------------------------------------------------
select pg_temp.login('a2000000-0000-0000-0000-000000000001');

select throws_like($$
  update public.project_billing set status = 'received', received_on = current_date + 1
  where id = '92000000-0000-0000-0000-000000000001'
$$, 'A payment cannot be received in the future%', 'no payments received in the future');

update public.project_billing set status = 'received', received_on = current_date, payment_method = 'bank_transfer'
where id = '92000000-0000-0000-0000-000000000001';
select is(
  (select value ->> 'paise' from jsonb_array_elements(public.finance_report(current_date - 30, current_date) -> 'income_by_source')
   where value ->> 'key' = 'projects')::bigint,
  5000000::bigint + (select project_income from baseline),
  'received project payments count as income');

select throws_like($$ delete from public.project_billing where id = '92000000-0000-0000-0000-000000000001' $$,
  'A received payment cannot be deleted%', 'received payments cannot be deleted');

update public.projects set status = 'completed' where id = 'd2000000-0000-0000-0000-000000000001';
select is((select completed_on from public.projects where id = 'd2000000-0000-0000-0000-000000000001'),
  public.ist_today(), 'completing a project dates it');

select ok((public.admin_dashboard_summary() ->> 'leave_pending') is not null, 'the dashboard reports pending leave');

select pg_temp.logout();
select * from finish();
rollback;
