-- Business rules and access control for the mentorship + payments domain.
-- Run with: npx supabase test db
begin;
select plan(36);

-- ---------------------------------------------------------------------------
-- Fixtures (as superuser)
-- ---------------------------------------------------------------------------
create or replace function pg_temp.make_user(p_id uuid, p_email text, p_role public.app_role, p_active boolean default true)
returns void language plpgsql as $$
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (p_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', p_email,
          jsonb_build_object('role', p_role), jsonb_build_object('full_name', split_part(p_email, '@', 1)), now(), now());
  update public.profiles set is_active = p_active where id = p_id;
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

select pg_temp.make_user('a0000000-0000-0000-0000-000000000001', 'admin@sbs.test', 'admin');
select pg_temp.make_user('b0000000-0000-0000-0000-000000000001', 'rev1@sbs.test', 'reviewer');
select pg_temp.make_user('b0000000-0000-0000-0000-000000000002', 'rev2@sbs.test', 'reviewer');
select pg_temp.make_user('c0000000-0000-0000-0000-000000000001', 'stu1@sbs.test', 'student');
select pg_temp.make_user('c0000000-0000-0000-0000-000000000002', 'stu2@sbs.test', 'student');
select pg_temp.make_user('d0000000-0000-0000-0000-000000000001', 'gone@sbs.test', 'admin', false);

insert into public.reviewers (profile_id, is_external, hourly_rate_paise) values
  ('b0000000-0000-0000-0000-000000000001', true, 40000),
  ('b0000000-0000-0000-0000-000000000002', true, 40000);

select is(
  (select is_active from public.profiles where email = 'nobody@sbs.test'), null,
  'sanity: unknown profile does not exist');

-- Unprovisioned signups start inactive.
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'self@sbs.test', now(), now());
select ok(not (select is_active from public.profiles where id = 'e0000000-0000-0000-0000-000000000001'),
  'accounts without an admin-assigned role start inactive');

-- ---------------------------------------------------------------------------
-- Admin creates students
-- ---------------------------------------------------------------------------
select pg_temp.login('a0000000-0000-0000-0000-000000000001');

insert into public.students (id, profile_id, full_name, email, is_fresher, goal) values
  ('50000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Fresher One', 'stu1@sbs.test', true, 'Get a job in AI'),
  ('50000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', 'Experienced Two', 'stu2@sbs.test', false, 'Build agents');

select is((select count(*)::int from public.students where email like '%@sbs.test'), 2, 'admin can create and read students');

-- Fresher rule
select throws_like(
  $$ select public.enroll_student('50000000-0000-0000-0000-000000000001', 'gen_ai', false, '') $$,
  'Freshers cannot enroll in Gen AI%', 'freshers are blocked from Gen AI');

select lives_ok(
  $$ select public.enroll_student('50000000-0000-0000-0000-000000000001', 'agentic_ai', false, '') $$,
  'freshers can enroll in Agentic AI');

select lives_ok(
  $$ select public.enroll_student('50000000-0000-0000-0000-000000000001', 'gen_ai', true, 'Strong self-taught background') $$,
  'admin override allows a fresher into Gen AI (switching track)');

select is(
  (select array_agg(status::text order by created_at) from public.enrollments where student_id = '50000000-0000-0000-0000-000000000001'),
  array['switched', 'active'], 'switching closes the previous enrollment');

select lives_ok(
  $$ select public.enroll_student('50000000-0000-0000-0000-000000000002', 'agentic_ai', false, '') $$,
  'experienced student enrolls');

-- Orientation raises a payment; paying issues a receipt
insert into public.orientations (id, student_id, scheduled_at, fee_paise)
values ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000002', now() - interval '1 day', 150000);

select is((select amount_paise from public.payments where orientation_id = '60000000-0000-0000-0000-000000000001'),
  150000, 'scheduling an orientation raises a pending ₹1,500 payment');

update public.payments set status = 'paid', method = 'upi', transaction_ref = 'UTR1', paid_at = now()
where orientation_id = '60000000-0000-0000-0000-000000000001';

select matches((select receipt_number from public.payments where orientation_id = '60000000-0000-0000-0000-000000000001'),
  '^SBS-\d{4}-\d{6}$', 'paid payment gets a receipt number');

select throws_like(
  $$ update public.payments set status = 'cancelled' where orientation_id = '60000000-0000-0000-0000-000000000001' $$,
  'A paid payment can only be refunded%', 'paid payments cannot be cancelled');

select throws_like(
  $$ update public.payments set amount_paise = 1 where orientation_id = '60000000-0000-0000-0000-000000000001' $$,
  'The amount of a paid payment cannot change%', 'paid amounts are locked');

select lives_ok(
  $$ select public.complete_orientation('60000000-0000-0000-0000-000000000001', 'intermediate', 'Solid Python') $$,
  'admin completes orientation');
select is((select assessed_level::text from public.students where id = '50000000-0000-0000-0000-000000000002'),
  'intermediate', 'orientation records the assessed level');

-- Roadmap + review for student 2, assigned to reviewer 1
insert into public.roadmap_modules (id, enrollment_id, week_number, title)
select '70000000-0000-0000-0000-000000000001', id, 1, 'LLM basics' from public.enrollments
where student_id = '50000000-0000-0000-0000-000000000002' and status = 'active';

insert into public.reviews (id, enrollment_id, week_number, reviewer_id, scheduled_at, price_paise)
select '80000000-0000-0000-0000-000000000001', id, 1, 'b0000000-0000-0000-0000-000000000001', now() - interval '10 minutes', 80000
from public.enrollments where student_id = '50000000-0000-0000-0000-000000000002' and status = 'active';

select is((select module_id from public.reviews where id = '80000000-0000-0000-0000-000000000001'),
  '70000000-0000-0000-0000-000000000001'::uuid, 'review links to the week''s module automatically');
select is((select amount_paise from public.payments where review_id = '80000000-0000-0000-0000-000000000001'),
  80000, 'scheduling a review raises its payment');

select throws_like(
  $$ insert into public.reviews (enrollment_id, week_number, reviewer_id, scheduled_at, price_paise)
     select id, 1, 'b0000000-0000-0000-0000-000000000001', now(), 80000 from public.enrollments
     where student_id = '50000000-0000-0000-0000-000000000002' and status = 'active' $$,
  'A review for week 1 is already scheduled%', 'cannot double-book the same week');

select throws_like(
  $$ select public.admin_update_profile('a0000000-0000-0000-0000-000000000001', 'reviewer', true) $$,
  'You cannot remove your own admin access%', 'admins cannot lock themselves out');

-- ---------------------------------------------------------------------------
-- Reviewer isolation
-- ---------------------------------------------------------------------------
select pg_temp.login('b0000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.students), 0, 'unassigned reviewer sees no students');
select is((select count(*)::int from public.payments), 0, 'reviewers never see payments');
select throws_like(
  $$ select public.submit_review_scorecard('80000000-0000-0000-0000-000000000001', 'pass', 4::smallint, 4::smallint, 4::smallint, 4::smallint, 'x', '', '', true) $$,
  'You are not assigned to this review%', 'other reviewers cannot score the review');

select pg_temp.login('b0000000-0000-0000-0000-000000000001');
select is((select array_agg(full_name) from public.students), array['Experienced Two'],
  'assigned reviewer sees only their student');
select is((select count(*)::int from public.reviewer_earnings), 0, 'no earnings before completion');

select lives_ok(
  $$ select public.submit_review_scorecard('80000000-0000-0000-0000-000000000001', 'repeat', 2::smallint, 3::smallint, 2::smallint, 4::smallint, 'Needs another week', 'Good attitude', 'Revise RAG', false) $$,
  'assigned reviewer submits a scorecard');

select is((select amount_paise from public.reviewer_earnings where review_id = '80000000-0000-0000-0000-000000000001'),
  40000, 'external reviewer earns ₹400 for a 60-minute review');

select pg_temp.login('a0000000-0000-0000-0000-000000000001');
select is((select status::text from public.roadmap_modules where id = '70000000-0000-0000-0000-000000000001'),
  'repeat', 'a repeat outcome marks the module for repetition');

-- Repeat attempt is a new paid review
insert into public.reviews (id, enrollment_id, week_number, reviewer_id, scheduled_at, price_paise)
select '80000000-0000-0000-0000-000000000002', id, 1, 'b0000000-0000-0000-0000-000000000001', now() - interval '5 minutes', 80000
from public.enrollments where student_id = '50000000-0000-0000-0000-000000000002' and status = 'active';
select is((select attempt from public.reviews where id = '80000000-0000-0000-0000-000000000002'), 2,
  'the repeat review is attempt 2');
select is((select count(*)::int from public.payments where student_id = '50000000-0000-0000-0000-000000000002'
                                                  and review_id is not null and status = 'pending'), 2,
  'the repeat review is charged again');

select pg_temp.login('b0000000-0000-0000-0000-000000000001');
select lives_ok(
  $$ select public.submit_review_scorecard('80000000-0000-0000-0000-000000000002', 'pass', 4::smallint, 4::smallint, 4::smallint, 4::smallint, 'Great', '', '', true) $$,
  'second attempt passes');

select pg_temp.login('a0000000-0000-0000-0000-000000000001');
select is((select current_week from public.enrollments where student_id = '50000000-0000-0000-0000-000000000002' and status = 'active'),
  2, 'passing advances the student to the next week');

-- Payouts cannot double-pay
select lives_ok(
  $$ select public.record_reviewer_payout('b0000000-0000-0000-0000-000000000001',
       array(select id from public.reviewer_earnings where reviewer_id = 'b0000000-0000-0000-0000-000000000001'), 'upi', 'UTR9', current_date, '') $$,
  'admin pays the reviewer');
select throws_like(
  $$ select public.record_reviewer_payout('b0000000-0000-0000-0000-000000000001',
       array(select id from public.reviewer_earnings), 'upi', 'UTR9', current_date, '') $$,
  'Some earnings are already paid%', 'the same earnings cannot be paid twice');

-- ---------------------------------------------------------------------------
-- Student isolation
-- ---------------------------------------------------------------------------
select pg_temp.login('c0000000-0000-0000-0000-000000000002');
select is((select array_agg(full_name) from public.students), array['Experienced Two'], 'students see only themselves');
select is((select count(*)::int from public.review_scorecards), 1,
  'students see shared feedback only (the hidden scorecard is excluded)');
select is((select count(*)::int from public.reviewer_earnings), 0, 'students cannot see reviewer pay');

-- Deactivated admin has no access
select pg_temp.login('d0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.students), 0, 'deactivated accounts see nothing');

select pg_temp.logout();
select * from finish();
rollback;
