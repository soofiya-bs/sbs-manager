-- Business rules and access control for expenses, claims and receipts.
-- Run with: npx supabase test db
begin;
select plan(30);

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

-- Expenses that already exist in the database (e.g. local sample data) and that
-- the report would count, so the assertions below only measure this test's rows.
create temp table baseline as
  select coalesce(sum(amount_paise), 0)::bigint as expense_paise
  from public.expenses
  where status in ('paid', 'approved', 'reimbursed') and spent_on between current_date - 30 and current_date;
grant select on baseline to authenticated;

select pg_temp.make_user('a1000000-0000-0000-0000-000000000001', 'fin-admin@sbs.test', 'admin');
select pg_temp.make_user('e1000000-0000-0000-0000-000000000001', 'emp1@sbs.test', 'employee');
select pg_temp.make_user('e1000000-0000-0000-0000-000000000002', 'emp2@sbs.test', 'employee');
select pg_temp.make_user('b1000000-0000-0000-0000-000000000001', 'fin-rev@sbs.test', 'reviewer');
select pg_temp.make_user('c1000000-0000-0000-0000-000000000001', 'fin-stu@sbs.test', 'student');

-- ---------------------------------------------------------------------------
-- Employee submits claims
-- ---------------------------------------------------------------------------
select pg_temp.login('e1000000-0000-0000-0000-000000000001');

select lives_ok($$
  insert into public.expenses (id, category_id, title, amount_paise, spent_on, receipt_path, claimant_id, status, reviewed_by)
  values ('f1000000-0000-0000-0000-000000000001', 'travel', 'Cab to client', 45000, current_date - 2,
          'e1000000-0000-0000-0000-000000000001/11111111-1111-1111-1111-111111111111.pdf',
          'e1000000-0000-0000-0000-000000000002', 'approved', 'e1000000-0000-0000-0000-000000000001')
$$, 'an employee can submit a claim');

select is(
  (select row(claimant_id, status::text, reviewed_by)::text from public.expenses where id = 'f1000000-0000-0000-0000-000000000001'),
  row('e1000000-0000-0000-0000-000000000001'::uuid, 'pending', null::uuid)::text,
  'claims are forced to the submitter, pending and unreviewed');

select throws_like($$
  insert into public.expenses (category_id, title, amount_paise, spent_on, receipt_path)
  values ('meals', 'Lunch', 30000, current_date,
          'e1000000-0000-0000-0000-000000000002/22222222-2222-2222-2222-222222222222.jpg')
$$, 'That receipt file does not belong%', 'cannot attach another person''s receipt');

select throws_ok($$
  insert into public.expenses (category_id, title, amount_paise, spent_on)
  values ('meals', 'Lunch', 30000, current_date)
$$, '23514', null, 'a claim needs a receipt');

select throws_like($$
  insert into public.expenses (category_id, title, amount_paise, spent_on, receipt_path)
  values ('meals', 'Lunch', 30000, current_date + 5,
          'e1000000-0000-0000-0000-000000000001/33333333-3333-3333-3333-333333333333.png')
$$, 'The expense date cannot be in the future%', 'future-dated expenses are rejected');

insert into public.expenses (id, category_id, title, amount_paise, spent_on, receipt_path) values
  ('f1000000-0000-0000-0000-000000000002', 'software', 'Cursor subscription', 170000, current_date - 1,
   'e1000000-0000-0000-0000-000000000001/44444444-4444-4444-4444-444444444444.pdf'),
  ('f1000000-0000-0000-0000-000000000003', 'meals', 'Team lunch', 90000, current_date - 1,
   'e1000000-0000-0000-0000-000000000001/55555555-5555-5555-5555-555555555555.jpg'),
  ('f1000000-0000-0000-0000-000000000004', 'internet', 'Mobile data', 60000, current_date - 1,
   'e1000000-0000-0000-0000-000000000001/66666666-6666-6666-6666-666666666666.png');

update public.expenses set amount_paise = 50000 where id = 'f1000000-0000-0000-0000-000000000001';
select is((select amount_paise from public.expenses where id = 'f1000000-0000-0000-0000-000000000001'), 50000,
  'the claimant can edit a pending claim');

select throws_like($$
  update public.expenses set status = 'approved' where id = 'f1000000-0000-0000-0000-000000000001'
$$, 'Only an administrator can review%', 'an employee cannot approve their own claim');

select is((select count(*)::int from public.expenses), 4, 'an employee sees their own claims');

-- Receipts in Storage: own folder only
select lives_ok($$
  insert into storage.objects (bucket_id, name, owner_id)
  values ('expense-receipts', 'e1000000-0000-0000-0000-000000000001/77777777-7777-7777-7777-777777777777.pdf',
          'e1000000-0000-0000-0000-000000000001')
$$, 'an employee can upload into their own receipt folder');

select throws_ok($$
  insert into storage.objects (bucket_id, name, owner_id)
  values ('expense-receipts', 'e1000000-0000-0000-0000-000000000002/88888888-8888-8888-8888-888888888888.pdf',
          'e1000000-0000-0000-0000-000000000001')
$$, '42501', null, 'an employee cannot upload into someone else''s folder');

-- ---------------------------------------------------------------------------
-- Other roles
-- ---------------------------------------------------------------------------
select pg_temp.login('e1000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.expenses), 0, 'employees cannot see each other''s claims');
select is((select count(*)::int from storage.objects where bucket_id = 'expense-receipts'), 0,
  'employees cannot see each other''s receipt files');
update public.expenses set amount_paise = 1 where id = 'f1000000-0000-0000-0000-000000000001';
select pg_temp.logout();
select is((select amount_paise from public.expenses where id = 'f1000000-0000-0000-0000-000000000001'), 50000,
  'employees cannot edit each other''s claims');

select pg_temp.login('b1000000-0000-0000-0000-000000000001');
select throws_ok($$
  insert into public.expenses (category_id, title, amount_paise, spent_on, receipt_path)
  values ('travel', 'Train', 1000, current_date,
          'b1000000-0000-0000-0000-000000000001/99999999-9999-9999-9999-999999999999.pdf')
$$, '42501', null, 'reviewers cannot submit expense claims');

select pg_temp.login('c1000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.expenses), 0, 'students cannot see expenses');
select throws_like($$ select public.finance_report(current_date - 30, current_date) $$,
  'Only admins can view finance reports%', 'only admins can run the finance report');

-- ---------------------------------------------------------------------------
-- Admin reviews, reimburses and records company spend
-- ---------------------------------------------------------------------------
select pg_temp.login('a1000000-0000-0000-0000-000000000001');

select is(((public.admin_dashboard_summary()) ->> 'claims_pending')::int,
  (select count(*)::int from public.expenses where status = 'pending'), 'the dashboard counts pending claims');

update public.expenses set status = 'approved' where id = 'f1000000-0000-0000-0000-000000000001';
select is(
  (select reviewed_by from public.expenses where id = 'f1000000-0000-0000-0000-000000000001'),
  'a1000000-0000-0000-0000-000000000001'::uuid, 'approval records who reviewed it');

select throws_like($$
  update public.expenses set amount_paise = 99999 where id = 'f1000000-0000-0000-0000-000000000001'
$$, 'The amount and receipt of an approved claim are locked%', 'an approved claim''s amount is locked');

select throws_like($$
  update public.expenses set status = 'reimbursed' where id = 'f1000000-0000-0000-0000-000000000002'
$$, 'A claim cannot move from pending to reimbursed%', 'a claim must be approved before reimbursement');

select throws_ok($$
  update public.expenses set status = 'rejected' where id = 'f1000000-0000-0000-0000-000000000003'
$$, '23514', null, 'rejecting needs a reason');

update public.expenses set status = 'rejected', review_note = 'Personal expense'
where id = 'f1000000-0000-0000-0000-000000000003';
select throws_like($$
  update public.expenses set status = 'approved' where id = 'f1000000-0000-0000-0000-000000000003'
$$, 'A rejected claim can no longer be changed%', 'a rejected claim is final');

update public.expenses set status = 'approved' where id = 'f1000000-0000-0000-0000-000000000002';
update public.expenses set status = 'reimbursed', reimbursement_ref = 'UPI-1'
where id = 'f1000000-0000-0000-0000-000000000002';
select isnt((select reimbursed_on from public.expenses where id = 'f1000000-0000-0000-0000-000000000002'), null,
  'reimbursement is dated automatically');

select throws_like($$ delete from public.expenses where id = 'f1000000-0000-0000-0000-000000000002' $$,
  'A reimbursed claim cannot be deleted%', 'reimbursed claims cannot be deleted');

insert into public.expenses (id, category_id, title, amount_paise, spent_on, claimant_id, status)
values ('f1000000-0000-0000-0000-000000000005', 'cloud', 'Vercel Pro', 200000, current_date,
        'e1000000-0000-0000-0000-000000000001', 'pending');
select is(
  (select row(claimant_id, status::text)::text from public.expenses where id = 'f1000000-0000-0000-0000-000000000005'),
  row(null::uuid, 'paid')::text, 'admin entries are company expenses, already paid');

-- Report: company 2,000 + approved 500 + reimbursed 1,700; pending/rejected excluded
select is(((public.finance_report(current_date - 30, current_date)) ->> 'expense_paise')::bigint,
  420000::bigint + (select expense_paise from baseline)
    + (select coalesce(sum(amount_paise), 0)::bigint from public.reviewer_payouts
                    where paid_on between current_date - 30 and current_date),
  'the report counts company spend and approved claims only');
select is(((public.finance_report(current_date - 30, current_date)) ->> 'income_paise')::bigint,
  (select coalesce(sum(amount_paise), 0)::bigint from public.payments
   where status = 'paid' and (paid_at at time zone 'Asia/Kolkata')::date between current_date - 30 and current_date)
  + (select coalesce(sum(amount_paise), 0)::bigint from public.project_billing
     where status = 'received' and received_on between current_date - 30 and current_date),
  'the report''s income matches paid fees and project payments in the range');
select throws_like($$ select public.finance_report(current_date, current_date - 1) $$,
  'Choose a valid date range%', 'the report rejects an inverted range');

-- ---------------------------------------------------------------------------
-- Claimant tidies up
-- ---------------------------------------------------------------------------
select pg_temp.login('e1000000-0000-0000-0000-000000000001');
update public.expenses set amount_paise = 1 where id = 'f1000000-0000-0000-0000-000000000001';
delete from public.expenses where id = 'f1000000-0000-0000-0000-000000000004';
select pg_temp.logout();

select is((select amount_paise from public.expenses where id = 'f1000000-0000-0000-0000-000000000001'), 50000,
  'a claimant cannot edit a claim once it is approved');
select is((select count(*)::int from public.expenses where id = 'f1000000-0000-0000-0000-000000000004'), 0,
  'a claimant can delete their own pending claim');

select * from finish();
rollback;
