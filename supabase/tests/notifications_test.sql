-- Notifications, email outbox, review reminders, Razorpay confirmation and
-- student weekly progress.
-- Run with: npx supabase test db
begin;
select plan(36);

create or replace function pg_temp.make_user(p_id uuid, p_email text, p_role public.app_role, p_active boolean default true)
returns void language plpgsql as $$
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (p_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', p_email,
          jsonb_build_object('role', p_role), jsonb_build_object('full_name', split_part(p_email, '@', 1)), now(), now());
  update public.profiles set is_active = p_active, role = p_role where id = p_id;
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

create or replace function pg_temp.inbox(p_id uuid) returns text[] language sql as $$
  select coalesce(array_agg(kind::text order by created_at, kind::text), '{}')
  from public.notifications where recipient_id = p_id;
$$;

-- Fixtures ---------------------------------------------------------------------
select pg_temp.make_user('9a000000-0000-4000-8000-000000000001', 'n.rev@sbs.test', 'reviewer');
select pg_temp.make_user('9a000000-0000-4000-8000-000000000002', 'n.rev2@sbs.test', 'reviewer');
select pg_temp.make_user('9a000000-0000-4000-8000-000000000003', 'n.stu@sbs.test', 'student');
select pg_temp.make_user('9a000000-0000-4000-8000-000000000004', 'n.other@sbs.test', 'student');
select pg_temp.make_user('9a000000-0000-4000-8000-000000000005', 'n.gone@sbs.test', 'student', false);
select pg_temp.make_user('9a000000-0000-4000-8000-000000000006', 'n.admin@sbs.test', 'admin');

insert into public.reviewers (profile_id, is_external, hourly_rate_paise) values
  ('9a000000-0000-4000-8000-000000000001', true, 40000),
  ('9a000000-0000-4000-8000-000000000002', true, 40000);

insert into public.students (id, profile_id, full_name, email, is_fresher, goal) values
  ('9b000000-0000-4000-8000-000000000001', '9a000000-0000-4000-8000-000000000003', 'Notify Student', 'n.stu@sbs.test', false, 'Agents'),
  ('9b000000-0000-4000-8000-000000000002', '9a000000-0000-4000-8000-000000000005', 'Inactive Student', 'n.gone@sbs.test', false, 'Agents');

insert into public.enrollments (id, student_id, track_id) values
  ('9c000000-0000-4000-8000-000000000001', '9b000000-0000-4000-8000-000000000001', 'agentic_ai'),
  ('9c000000-0000-4000-8000-000000000002', '9b000000-0000-4000-8000-000000000002', 'agentic_ai');

insert into public.roadmap_modules (id, enrollment_id, week_number, title) values
  ('9d000000-0000-4000-8000-000000000001', '9c000000-0000-4000-8000-000000000001', 1, 'Tool calling basics');

-- Reviews ------------------------------------------------------------------------
insert into public.reviews (id, enrollment_id, week_number, reviewer_id, scheduled_at, price_paise, meeting_url) values
  ('9e000000-0000-4000-8000-000000000001', '9c000000-0000-4000-8000-000000000001', 1,
   '9a000000-0000-4000-8000-000000000001', now() + interval '3 days', 100000, 'https://meet.example.com/abc');

select ok('review_scheduled' = any (pg_temp.inbox('9a000000-0000-4000-8000-000000000003')),
  'student is told about a new review');
select ok('review_scheduled' = any (pg_temp.inbox('9a000000-0000-4000-8000-000000000001')),
  'reviewer is told about a new review');
select is(
  (select data #>> '{event,method}' from public.notifications
   where recipient_id = '9a000000-0000-4000-8000-000000000003' and kind = 'review_scheduled'),
  'REQUEST', 'the review email carries a calendar invite');
select is(
  (select data #>> '{event,uid}' from public.notifications
   where recipient_id = '9a000000-0000-4000-8000-000000000003' and kind = 'review_scheduled'),
  'review-9e000000-0000-4000-8000-000000000001@sbs-manager', 'the invite UID is stable per review');

update public.reviews set scheduled_at = scheduled_at + interval '1 hour'
where id = '9e000000-0000-4000-8000-000000000001';
select ok('review_updated' = any (pg_temp.inbox('9a000000-0000-4000-8000-000000000003')),
  'moving a review updates the student');

update public.reviews set reviewer_id = '9a000000-0000-4000-8000-000000000002'
where id = '9e000000-0000-4000-8000-000000000001';
select ok('review_cancelled' = any (pg_temp.inbox('9a000000-0000-4000-8000-000000000001')),
  'the previous reviewer gets a cancellation when the review is reassigned');
select ok('review_updated' = any (pg_temp.inbox('9a000000-0000-4000-8000-000000000002')),
  'the new reviewer gets the session');

update public.reviews set price_paise = 120000 where id = '9e000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.notifications
           where recipient_id = '9a000000-0000-4000-8000-000000000002' and kind in ('review_updated', 'review_scheduled')),
  1, 'changes that do not affect the session (price) do not notify');

-- Payments ------------------------------------------------------------------------
select ok('payment_due' = any (pg_temp.inbox('9a000000-0000-4000-8000-000000000003')),
  'the review fee raises a payment-due notice');

-- Inactive accounts keep an in-app record but are not emailed.
insert into public.reviews (enrollment_id, week_number, reviewer_id, scheduled_at, price_paise) values
  ('9c000000-0000-4000-8000-000000000002', 1, '9a000000-0000-4000-8000-000000000001', now() + interval '3 days', 0);
select is(
  (select array_agg(distinct email_status::text) from public.notifications where recipient_id = '9a000000-0000-4000-8000-000000000005'),
  array['skipped'], 'inactive accounts are not emailed');

-- Access to notifications ----------------------------------------------------------
select pg_temp.login('9a000000-0000-4000-8000-000000000004');
select is((select count(*)::int from public.notifications), 0, 'users cannot see other people''s notifications');
select throws_ok(
  $$ insert into public.notifications (recipient_id, kind, title) values ('9a000000-0000-4000-8000-000000000004', 'payment_due', 'Fake') $$,
  '42501', null, 'users cannot create notifications');
select throws_ok($$ select * from public.claim_notification_emails(10) $$, '42501', null,
  'users cannot claim the email outbox');
select pg_temp.logout();

select pg_temp.login('9a000000-0000-4000-8000-000000000003');
select ok((select count(*) from public.notifications) > 0, 'students see their own notifications');
update public.notifications set read_at = now();
select throws_ok($$ update public.notifications set title = 'Changed' $$, '42501', null,
  'users can only mark notifications read');
select pg_temp.logout();
select is((select count(*)::int from public.notifications
           where recipient_id = '9a000000-0000-4000-8000-000000000003' and read_at is null), 0,
  'marking read works');

-- Email outbox ---------------------------------------------------------------------
create temp table claimed as select * from public.claim_notification_emails(100);
select ok((select count(*) from claimed where email = 'n.stu@sbs.test') > 0, 'the worker claims pending emails');
select is((select count(*)::int from claimed where email = 'n.gone@sbs.test'), 0, 'skipped emails are never claimed');
select is((select count(*)::int from public.claim_notification_emails(100) where email = 'n.stu@sbs.test'), 0,
  'claimed rows are not handed out twice');

select public.complete_notification_email(id, true) from claimed where email = 'n.stu@sbs.test';
select is(
  (select array_agg(distinct email_status::text) from public.notifications where recipient_id = '9a000000-0000-4000-8000-000000000003'),
  array['sent'], 'successful sends are recorded');

select public.complete_notification_email(id, false, 'smtp timeout') from claimed where email = 'n.rev@sbs.test';
select ok(
  (select bool_and(email_status = 'pending' and next_attempt_at > now() and email_error = 'smtp timeout')
   from public.notifications where recipient_id = '9a000000-0000-4000-8000-000000000001'),
  'failed sends are retried later');
update public.notifications set email_attempts = 5 where recipient_id = '9a000000-0000-4000-8000-000000000001';
select public.complete_notification_email(id, false, 'still failing') from claimed where email = 'n.rev@sbs.test';
select is(
  (select array_agg(distinct email_status::text) from public.notifications where recipient_id = '9a000000-0000-4000-8000-000000000001'),
  array['failed'], 'sends give up after 5 attempts');

-- Razorpay -------------------------------------------------------------------------
select public.attach_razorpay_order(p.id, 'order_TEST123456')
from public.payments p where p.review_id = '9e000000-0000-4000-8000-000000000001';
select is(public.confirm_razorpay_payment('order_TEST123456', 'pay_TEST999999', 1), 'amount_mismatch',
  'a confirmation for the wrong amount is refused');
select is(public.confirm_razorpay_payment('order_UNKNOWN0000', 'pay_TEST999999', 120000), 'unknown_order',
  'unknown orders are ignored');
select is(public.confirm_razorpay_payment('order_TEST123456', 'pay_TEST999999', 120000), 'paid',
  'a verified payment marks the fee paid');
select ok(
  (select status = 'paid' and method = 'razorpay' and receipt_number is not null and transaction_ref = 'pay_TEST999999'
   from public.payments where razorpay_order_id = 'order_TEST123456'),
  'the payment gets a receipt number and the Razorpay reference');
select is(public.confirm_razorpay_payment('order_TEST123456', 'pay_TEST999999', 120000), 'already_paid',
  'repeat confirmations (callback + webhook) are harmless');
select ok('payment_received' = any (pg_temp.inbox('9a000000-0000-4000-8000-000000000003')),
  'the student is told the payment was received');

select is(public.confirm_razorpay_payment('order_TEST123456', 'pay_SECOND00000', 120000), 'paid_elsewhere',
  'a second Razorpay payment for a settled fee is not recorded');
select ok('payment_issue' = any (pg_temp.inbox('9a000000-0000-4000-8000-000000000006')),
  'admins are alerted when Razorpay takes money that cannot be recorded');
select is((select transaction_ref from public.payments where razorpay_order_id = 'order_TEST123456'), 'pay_TEST999999',
  'the original payment record is untouched');

select pg_temp.login('9a000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.confirm_razorpay_payment('order_TEST123456', 'pay_TEST999999', 120000) $$,
  '42501', null, 'users cannot confirm payments themselves');
select pg_temp.logout();

-- Weekly progress ------------------------------------------------------------------
select pg_temp.login('9a000000-0000-4000-8000-000000000003');
select public.submit_module_progress('9d000000-0000-4000-8000-000000000001', true, 'https://github.com/x/agent', 'Done');
select pg_temp.logout();
select ok(
  (select student_done_at is not null and submission_url = 'https://github.com/x/agent' and submitted_at is not null
   from public.roadmap_modules where id = '9d000000-0000-4000-8000-000000000001'),
  'students record their week as done with a link');
select ok('work_submitted' = any (pg_temp.inbox('9a000000-0000-4000-8000-000000000002')),
  'the reviewer of that week is told about the submission');

select pg_temp.login('9a000000-0000-4000-8000-000000000004');
select throws_ok(
  $$ select public.submit_module_progress('9d000000-0000-4000-8000-000000000001', true, null, null) $$,
  'P0002', null, 'students cannot update someone else''s roadmap');
select pg_temp.logout();

-- Reminders ------------------------------------------------------------------------
update public.reviews
set scheduled_at = now() + interval '20 hours', created_at = now() - interval '2 days', reminder_sent_at = null
where id = '9e000000-0000-4000-8000-000000000001';
select public.enqueue_review_reminders();
select ok('review_reminder' = any (pg_temp.inbox('9a000000-0000-4000-8000-000000000003')),
  'students get a reminder the day before');

select * from finish();
rollback;
