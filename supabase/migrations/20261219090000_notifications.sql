-- Phase 4: notifications (in-app inbox + email outbox), review reminders and
-- student weekly progress.
--
-- Design
--  * One row per recipient per event. The row is the in-app notification AND
--    the email job: the app's delivery worker claims pending rows, sends the
--    email (with a calendar invite when `data.event` is present) and records
--    the outcome. Retries back off; rows give up after 5 attempts.
--  * Rows are written only by SECURITY DEFINER triggers on the business
--    tables, so no code path can forget to notify and users cannot forge them.
--  * Recipients read their own rows and may only set `read_at`.

create type public.notification_kind as enum (
  'review_scheduled',
  'review_updated',
  'review_cancelled',
  'review_reminder',
  'feedback_published',
  'orientation_scheduled',
  'orientation_updated',
  'orientation_cancelled',
  'payment_due',
  'payment_received',
  'payment_issue',
  'claim_decided',
  'claim_reimbursed',
  'leave_decided',
  'task_assigned',
  'work_submitted'
);

create type public.email_status as enum ('pending', 'sending', 'sent', 'failed', 'skipped');

create table public.notifications (
  id              uuid primary key default gen_random_uuid(),
  recipient_id    uuid not null references public.profiles (id) on delete cascade,
  kind            public.notification_kind not null,
  title           text not null check (char_length(title) between 1 and 200),
  body            text check (body is null or char_length(body) <= 2000),
  -- In-app link; always a path on this site.
  href            text check (href is null or href ~ '^/[^/\\]'),
  -- Extra data for the email, e.g. {"event": {...}} for a calendar invite.
  data            jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  read_at         timestamptz,
  email_status    public.email_status not null default 'pending',
  email_attempts  smallint not null default 0 check (email_attempts between 0 and 10),
  email_error     text check (email_error is null or char_length(email_error) <= 500),
  next_attempt_at timestamptz not null default now(),
  emailed_at      timestamptz,
  created_at      timestamptz not null default now()
);

create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_unread_idx on public.notifications (recipient_id) where read_at is null;
create index notifications_outbox_idx on public.notifications (next_attempt_at)
  where email_status in ('pending', 'sending');

alter table public.notifications enable row level security;

create policy notifications_select_own on public.notifications
  for select to authenticated
  using (recipient_id = (select auth.uid()));

create policy notifications_update_own on public.notifications
  for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

revoke insert, update, delete on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

-- -----------------------------------------------------------------------------
-- Writing notifications
-- -----------------------------------------------------------------------------

/** "18 Dec 2026, 10:00 PM" in IST. */
create or replace function public.ist_label(p_at timestamptz)
returns text
language sql
immutable
set search_path = ''
as $$
  select to_char(p_at at time zone 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM') || ' IST';
$$;

create or replace function public.notify(
  p_recipient uuid,
  p_kind public.notification_kind,
  p_title text,
  p_body text,
  p_href text,
  p_data jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_active boolean;
  v_status public.email_status := 'pending';
begin
  if p_recipient is null then
    return;
  end if;
  select p.is_active into v_active from public.profiles p where p.id = p_recipient;
  if v_active is null then
    return;
  end if;
  -- Inactive accounts keep the in-app record but are not emailed.
  if not v_active then
    v_status := 'skipped';
  end if;
  insert into public.notifications (recipient_id, kind, title, body, href, data, email_status)
  values (p_recipient, p_kind, left(p_title, 200), left(p_body, 2000), p_href, coalesce(p_data, '{}'::jsonb), v_status);
end;
$$;

revoke execute on function public.notify(uuid, public.notification_kind, text, text, text, jsonb)
  from public, anon, authenticated;

/** Calendar payload for an emailed invite (UID is stable per session). */
create or replace function public.calendar_event(
  p_uid text,
  p_title text,
  p_start timestamptz,
  p_minutes integer,
  p_url text,
  p_method text
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'uid', p_uid,
    'title', p_title,
    'start', p_start,
    'minutes', p_minutes,
    'url', p_url,
    'method', p_method,
    -- Later updates must carry a higher SEQUENCE; seconds since epoch only grow.
    'sequence', floor(extract(epoch from clock_timestamp()))::bigint
  );
$$;

-- Reviews -> student and reviewer ------------------------------------------------

create or replace function public.reviews_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_profile uuid;
  v_student_name text;
  v_track text;
  v_title text;
  v_when text;
  v_event jsonb;
  v_kind public.notification_kind;
  v_method text := 'REQUEST';
begin
  select s.profile_id, s.full_name, t.name
    into v_student_profile, v_student_name, v_track
  from public.enrollments e
  join public.students s on s.id = e.student_id
  join public.tracks t on t.id = e.track_id
  where e.id = new.enrollment_id;

  if tg_op = 'INSERT' then
    if new.status <> 'scheduled' then
      return new;
    end if;
    v_kind := 'review_scheduled';
  elsif new.status = 'cancelled' and old.status = 'scheduled' then
    v_kind := 'review_cancelled';
    v_method := 'CANCEL';
  elsif new.status = 'scheduled' and (
    new.scheduled_at is distinct from old.scheduled_at
    or new.duration_minutes is distinct from old.duration_minutes
    or new.meeting_url is distinct from old.meeting_url
    or new.reviewer_id is distinct from old.reviewer_id
  ) then
    v_kind := 'review_updated';
  else
    return new;
  end if;

  v_title := v_track || ' review · week ' || new.week_number;
  v_when := public.ist_label(new.scheduled_at);
  v_event := public.calendar_event(
    'review-' || new.id::text || '@sbs-manager', 'SBS ' || v_title, new.scheduled_at,
    new.duration_minutes, new.meeting_url, v_method
  );

  if v_kind = 'review_scheduled' then
    perform public.notify(v_student_profile, v_kind, 'Review scheduled: week ' || new.week_number,
      v_when || coalesce(' · join at ' || new.meeting_url, ''), '/reviews/' || new.id,
      jsonb_build_object('event', v_event));
    perform public.notify(new.reviewer_id, v_kind, 'New review: ' || v_student_name || ', week ' || new.week_number,
      v_when || ' · ' || v_track, '/reviews/' || new.id, jsonb_build_object('event', v_event));
  elsif v_kind = 'review_updated' then
    perform public.notify(v_student_profile, v_kind, 'Review updated: week ' || new.week_number,
      'Now ' || v_when || coalesce(' · join at ' || new.meeting_url, ''), '/reviews/' || new.id,
      jsonb_build_object('event', v_event));
    perform public.notify(new.reviewer_id, v_kind, 'Review updated: ' || v_student_name || ', week ' || new.week_number,
      'Now ' || v_when, '/reviews/' || new.id, jsonb_build_object('event', v_event));
    -- A reassigned reviewer's calendar loses the session.
    if new.reviewer_id is distinct from old.reviewer_id then
      perform public.notify(old.reviewer_id, 'review_cancelled',
        'Review reassigned: ' || v_student_name || ', week ' || new.week_number,
        'This session was moved to another reviewer.', '/reviews',
        jsonb_build_object('event', public.calendar_event(
          'review-' || new.id::text || '@sbs-manager', 'SBS ' || v_title, old.scheduled_at,
          old.duration_minutes, old.meeting_url, 'CANCEL')));
    end if;
  else
    perform public.notify(v_student_profile, v_kind, 'Review cancelled: week ' || new.week_number,
      'The session on ' || v_when || ' was cancelled.', '/dashboard', jsonb_build_object('event', v_event));
    perform public.notify(new.reviewer_id, v_kind, 'Review cancelled: ' || v_student_name || ', week ' || new.week_number,
      'The session on ' || v_when || ' was cancelled.', '/reviews', jsonb_build_object('event', v_event));
  end if;
  return new;
end;
$$;

create trigger reviews_notify
  after insert or update of status, scheduled_at, duration_minutes, meeting_url, reviewer_id on public.reviews
  for each row execute function public.reviews_notify();

-- Scorecards -> student ---------------------------------------------------------

create or replace function public.scorecards_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_profile uuid;
  v_week integer;
begin
  if not new.visible_to_student then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.visible_to_student then
    return new;
  end if;
  select s.profile_id, r.week_number into v_student_profile, v_week
  from public.reviews r
  join public.enrollments e on e.id = r.enrollment_id
  join public.students s on s.id = e.student_id
  where r.id = new.review_id;

  perform public.notify(v_student_profile, 'feedback_published', 'Feedback ready: week ' || v_week,
    'Your reviewer has shared scores and notes.', '/reviews/' || new.review_id);
  return new;
end;
$$;

create trigger review_scorecards_notify
  after insert or update of visible_to_student on public.review_scorecards
  for each row execute function public.scorecards_notify();

-- Orientations -> student (and whoever conducts it) -----------------------------

create or replace function public.orientations_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_profile uuid;
  v_student_name text;
  v_event jsonb;
  v_kind public.notification_kind;
  v_method text := 'REQUEST';
  v_title text;
  v_body text;
begin
  select s.profile_id, s.full_name into v_student_profile, v_student_name
  from public.students s where s.id = new.student_id;

  if tg_op = 'INSERT' then
    if new.status <> 'scheduled' then
      return new;
    end if;
    v_kind := 'orientation_scheduled';
    v_title := 'Orientation scheduled';
    v_body := public.ist_label(new.scheduled_at) || coalesce(' · join at ' || new.meeting_url, '');
  elsif new.status = 'cancelled' and old.status = 'scheduled' then
    v_kind := 'orientation_cancelled';
    v_method := 'CANCEL';
    v_title := 'Orientation cancelled';
    v_body := 'The session on ' || public.ist_label(new.scheduled_at) || ' was cancelled.';
  elsif new.status = 'scheduled' and (
    new.scheduled_at is distinct from old.scheduled_at or new.meeting_url is distinct from old.meeting_url
  ) then
    v_kind := 'orientation_updated';
    v_title := 'Orientation updated';
    v_body := 'Now ' || public.ist_label(new.scheduled_at) || coalesce(' · join at ' || new.meeting_url, '');
  else
    return new;
  end if;

  v_event := public.calendar_event('orientation-' || new.id::text || '@sbs-manager', 'SBS orientation',
    new.scheduled_at, 60, new.meeting_url, v_method);
  perform public.notify(v_student_profile, v_kind, v_title, v_body, '/dashboard', jsonb_build_object('event', v_event));
  if new.conducted_by is not null then
    perform public.notify(new.conducted_by, v_kind, v_title || ': ' || v_student_name, v_body,
      '/students/' || new.student_id, jsonb_build_object('event', v_event));
  end if;
  return new;
end;
$$;

create trigger orientations_notify
  after insert or update of status, scheduled_at, meeting_url on public.orientations
  for each row execute function public.orientations_notify();

-- Payments -> student -----------------------------------------------------------

create or replace function public.payments_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_profile uuid;
  v_amount text;
begin
  select s.profile_id into v_student_profile from public.students s where s.id = new.student_id;
  v_amount := '₹' || to_char(new.amount_paise / 100.0, 'FM99,99,99,990.00');
  v_amount := regexp_replace(v_amount, '\.00$', '');

  if new.status = 'pending' and (tg_op = 'INSERT' or new.amount_paise <> old.amount_paise) then
    perform public.notify(v_student_profile, 'payment_due', 'Payment due: ' || v_amount,
      coalesce(new.description, 'Pay online from your SBS portal.'), '/payments/' || new.id);
  elsif new.status = 'paid' and (tg_op = 'INSERT' or old.status <> 'paid') then
    perform public.notify(v_student_profile, 'payment_received', 'Payment received: ' || v_amount,
      'Receipt ' || new.receipt_number || '. Thank you!', '/payments/' || new.id);
  end if;
  return new;
end;
$$;

create trigger payments_notify
  after insert or update of status, amount_paise on public.payments
  for each row execute function public.payments_notify();

-- Expense claims -> claimant ----------------------------------------------------

create or replace function public.expenses_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.claimant_id is null or new.status is not distinct from old.status then
    return new;
  end if;
  if new.status = 'approved' then
    perform public.notify(new.claimant_id, 'claim_decided', 'Claim approved: ' || new.title,
      'It will be paid back soon.', '/expenses/' || new.id);
  elsif new.status = 'rejected' then
    perform public.notify(new.claimant_id, 'claim_decided', 'Claim rejected: ' || new.title,
      coalesce('Reason: ' || new.review_note, 'See the claim for details.'), '/expenses/' || new.id);
  elsif new.status = 'reimbursed' then
    perform public.notify(new.claimant_id, 'claim_reimbursed', 'Claim paid back: ' || new.title,
      'The amount has been reimbursed to you.', '/expenses/' || new.id);
  end if;
  return new;
end;
$$;

create trigger expenses_notify
  after update of status on public.expenses
  for each row execute function public.expenses_notify();

-- Leave -> employee -------------------------------------------------------------

create or replace function public.leave_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dates text;
begin
  if new.status is not distinct from old.status or new.status not in ('approved', 'rejected') then
    return new;
  end if;
  v_dates := to_char(new.start_on, 'DD Mon');
  if new.end_on <> new.start_on then
    v_dates := v_dates || ' – ' || to_char(new.end_on, 'DD Mon');
  end if;
  if new.status = 'approved' then
    perform public.notify(new.employee_id, 'leave_decided', 'Leave approved: ' || v_dates, null, '/leave');
  else
    perform public.notify(new.employee_id, 'leave_decided', 'Leave not approved: ' || v_dates,
      'Reason: ' || new.review_note, '/leave');
  end if;
  return new;
end;
$$;

create trigger leave_requests_notify
  after update of status on public.leave_requests
  for each row execute function public.leave_notify();

-- Tasks -> new assignee ---------------------------------------------------------

create or replace function public.tasks_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project text;
begin
  if new.assignee_id is null or new.assignee_id = (select auth.uid()) then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.assignee_id is not distinct from old.assignee_id then
    return new;
  end if;
  select p.name into v_project from public.projects p where p.id = new.project_id;
  perform public.notify(new.assignee_id, 'task_assigned', 'Task assigned: ' || new.title,
    v_project || coalesce(' · due ' || to_char(new.due_on, 'DD Mon'), ''), '/tasks/' || new.id);
  return new;
end;
$$;

create trigger tasks_notify
  after insert or update of assignee_id on public.tasks
  for each row execute function public.tasks_notify();

-- -----------------------------------------------------------------------------
-- Email delivery (called by the app's worker with the service role only)
-- -----------------------------------------------------------------------------

/**
 * Claims up to p_limit emails to send, oldest first. Rows stuck in `sending`
 * for 10 minutes (a crashed worker) are claimed again. SKIP LOCKED lets
 * several workers run at once without sending anything twice.
 */
create or replace function public.claim_notification_emails(p_limit integer default 25)
returns table (
  id uuid,
  kind public.notification_kind,
  title text,
  body text,
  href text,
  data jsonb,
  email text,
  full_name text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with picked as (
    select n.id
    from public.notifications n
    where n.next_attempt_at <= now()
      and (n.email_status = 'pending'
           or (n.email_status = 'sending' and n.next_attempt_at <= now() - interval '10 minutes'))
    order by n.next_attempt_at
    limit least(greatest(p_limit, 1), 100)
    for update skip locked
  ), claimed as (
    update public.notifications n
    set email_status = 'sending', email_attempts = n.email_attempts + 1, next_attempt_at = now()
    from picked
    where n.id = picked.id
    returning n.id, n.kind, n.title, n.body, n.href, n.data, n.recipient_id
  )
  select c.id, c.kind, c.title, c.body, c.href, c.data, p.email::text, p.full_name
  from claimed c
  join public.profiles p on p.id = c.recipient_id;
end;
$$;

/** Records a send result; failures retry after 1, 4, 9, 16 minutes, then give up. */
create or replace function public.complete_notification_email(p_id uuid, p_ok boolean, p_error text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_ok then
    update public.notifications
    set email_status = 'sent', emailed_at = now(), email_error = null
    where id = p_id;
  else
    update public.notifications
    set email_status = 'pending',
        email_error = left(p_error, 500),
        next_attempt_at = now() + make_interval(mins => email_attempts * email_attempts)
    where id = p_id and email_attempts < 5;
    update public.notifications
    set email_status = 'failed', email_error = left(p_error, 500)
    where id = p_id and email_attempts >= 5;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Review reminders (run hourly by the app's cron endpoint)
-- -----------------------------------------------------------------------------

alter table public.reviews add column reminder_sent_at timestamptz;

create or replace function public.enqueue_review_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_review record;
  v_count integer := 0;
begin
  for v_review in
    select r.id, r.week_number, r.scheduled_at, r.meeting_url, r.reviewer_id, s.profile_id as student_profile,
           s.full_name as student_name
    from public.reviews r
    join public.enrollments e on e.id = r.enrollment_id
    join public.students s on s.id = e.student_id
    where r.status = 'scheduled'
      and r.reminder_sent_at is null
      and r.scheduled_at between now() + interval '1 hour' and now() + interval '24 hours'
      -- Sessions booked at short notice already got a "scheduled" email.
      and r.created_at < now() - interval '1 hour'
    for update of r skip locked
  loop
    perform public.notify(v_review.student_profile, 'review_reminder', 'Reminder: review tomorrow, week ' || v_review.week_number,
      public.ist_label(v_review.scheduled_at) || coalesce(' · join at ' || v_review.meeting_url, ''),
      '/reviews/' || v_review.id);
    perform public.notify(v_review.reviewer_id, 'review_reminder', 'Reminder: review with ' || v_review.student_name,
      public.ist_label(v_review.scheduled_at) || ', week ' || v_review.week_number, '/reviews/' || v_review.id);
    update public.reviews set reminder_sent_at = now() where id = v_review.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.claim_notification_emails(integer) from public, anon, authenticated;
revoke execute on function public.complete_notification_email(uuid, boolean, text) from public, anon, authenticated;
revoke execute on function public.enqueue_review_reminders() from public, anon, authenticated;
grant execute on function public.claim_notification_emails(integer) to service_role;
grant execute on function public.complete_notification_email(uuid, boolean, text) to service_role;
grant execute on function public.enqueue_review_reminders() to service_role;

-- -----------------------------------------------------------------------------
-- Student weekly progress
-- -----------------------------------------------------------------------------

alter table public.roadmap_modules
  add column student_done_at timestamptz,
  add column submission_url  text check (submission_url is null or (submission_url ~ '^https://' and char_length(submission_url) <= 500)),
  add column submission_note text check (submission_note is null or char_length(submission_note) <= 2000),
  add column submitted_at    timestamptz;

/**
 * The student's own update to a roadmap week: done flag plus an optional link
 * to their work. Students cannot touch any other module field.
 */
create or replace function public.submit_module_progress(
  p_module_id uuid,
  p_done boolean,
  p_url text,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_module public.roadmap_modules%rowtype;
  v_url text := nullif(btrim(p_url), '');
  v_done_at timestamptz;
  v_submitted_at timestamptz;
  v_reviewer uuid;
  v_review uuid;
  v_student_name text;
begin
  select * into v_module from public.roadmap_modules m where m.id = p_module_id for update;
  if not found or not public.student_owns_enrollment(v_module.enrollment_id) then
    raise exception 'Roadmap week not found.' using errcode = 'P0002';
  end if;
  if v_url is not null and v_url !~ '^https://' then
    raise exception 'Links must start with https://' using errcode = 'P0001';
  end if;

  v_done_at := null;
  if p_done then
    v_done_at := coalesce(v_module.student_done_at, now());
  end if;
  v_submitted_at := v_module.submitted_at;
  if v_url is not null and v_url is distinct from v_module.submission_url then
    v_submitted_at := now();
  end if;

  update public.roadmap_modules
  set student_done_at = v_done_at,
      submission_url  = v_url,
      submission_note = nullif(btrim(p_note), ''),
      submitted_at    = v_submitted_at
  where id = p_module_id;

  -- Tell the reviewer of this week's upcoming session about new work.
  if v_url is not null and v_url is distinct from v_module.submission_url then
    select r.reviewer_id, r.id into v_reviewer, v_review
    from public.reviews r
    where r.enrollment_id = v_module.enrollment_id
      and r.week_number = v_module.week_number
      and r.status = 'scheduled'
    order by r.scheduled_at
    limit 1;
    if v_reviewer is not null then
      select s.full_name into v_student_name
      from public.enrollments e join public.students s on s.id = e.student_id
      where e.id = v_module.enrollment_id;
      perform public.notify(v_reviewer, 'work_submitted', v_student_name || ' submitted week ' || v_module.week_number,
        v_module.title, '/reviews/' || v_review);
    end if;
  end if;
end;
$$;

revoke execute on function public.submit_module_progress(uuid, boolean, text, text) from public, anon;
grant execute on function public.submit_module_progress(uuid, boolean, text, text) to authenticated;
