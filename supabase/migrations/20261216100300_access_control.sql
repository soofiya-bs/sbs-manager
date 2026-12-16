-- =============================================================================
-- Row Level Security for the mentorship and payments domains, plus the
-- SECURITY DEFINER procedures that implement multi-row business operations.
--
-- Model:
--   admin    : full access
--   reviewer : students/enrollments/modules they are assigned to review,
--              their own reviews, scorecards, earnings and payouts
--   student  : their own record, roadmap, reviews, visible feedback, payments
--   employee : no mentorship access
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
create or replace function public.current_student_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id
  from public.students s
  join public.profiles p on p.id = s.profile_id
  where s.profile_id = auth.uid() and p.is_active and p.role = 'student'
$$;

create or replace function public.reviewer_can_access_enrollment(p_enrollment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.reviews r
    join public.profiles p on p.id = r.reviewer_id
    where r.enrollment_id = p_enrollment_id
      and r.reviewer_id = auth.uid()
      and r.status <> 'cancelled'
      and p.is_active
  )
$$;

create or replace function public.reviewer_can_access_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.reviews r
    join public.enrollments e on e.id = r.enrollment_id
    join public.profiles p on p.id = r.reviewer_id
    where e.student_id = p_student_id
      and r.reviewer_id = auth.uid()
      and r.status <> 'cancelled'
      and p.is_active
  )
$$;

create or replace function public.student_owns_enrollment(p_enrollment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.enrollments e
    where e.id = p_enrollment_id and e.student_id = public.current_student_id()
  )
$$;

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.current_student_id()',
    'public.reviewer_can_access_enrollment(uuid)',
    'public.reviewer_can_access_student(uuid)',
    'public.student_owns_enrollment(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- Enable RLS everywhere
-- -----------------------------------------------------------------------------
alter table public.tracks enable row level security;
alter table public.reviewers enable row level security;
alter table public.leads enable row level security;
alter table public.students enable row level security;
alter table public.enrollments enable row level security;
alter table public.orientations enable row level security;
alter table public.roadmap_modules enable row level security;
alter table public.reviews enable row level security;
alter table public.review_scorecards enable row level security;
alter table public.payments enable row level security;
alter table public.reviewer_payouts enable row level security;
alter table public.reviewer_earnings enable row level security;

-- Admin: full read/write on every domain table.
do $$
declare
  t text;
begin
  foreach t in array array[
    'tracks', 'reviewers', 'leads', 'students', 'enrollments', 'orientations',
    'roadmap_modules', 'reviews', 'payments'
  ] loop
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',
      t || '_admin_all', t
    );
  end loop;
end;
$$;

-- Scorecards, earnings and payouts are written only through procedures.
create policy review_scorecards_admin_select on public.review_scorecards
  for select to authenticated using ((select public.is_admin()));
create policy reviewer_earnings_admin_select on public.reviewer_earnings
  for select to authenticated using ((select public.is_admin()));
create policy reviewer_payouts_admin_select on public.reviewer_payouts
  for select to authenticated using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- Catalogue: any active user may read tracks.
-- -----------------------------------------------------------------------------
create policy tracks_select_active_users on public.tracks
  for select to authenticated
  using ((select public.current_app_role()) is not null);

-- -----------------------------------------------------------------------------
-- Reviewer access
-- -----------------------------------------------------------------------------
create policy reviewers_select_self on public.reviewers
  for select to authenticated
  using (profile_id = (select auth.uid()) and (select public.current_app_role()) is not null);

create policy students_select_reviewer on public.students
  for select to authenticated
  using ((select public.reviewer_can_access_student(id)));

create policy enrollments_select_reviewer on public.enrollments
  for select to authenticated
  using ((select public.reviewer_can_access_enrollment(id)));

create policy roadmap_modules_select_reviewer on public.roadmap_modules
  for select to authenticated
  using ((select public.reviewer_can_access_enrollment(enrollment_id)));

create policy reviews_select_reviewer on public.reviews
  for select to authenticated
  using (reviewer_id = (select auth.uid()) and (select public.current_app_role()) is not null);

-- Reviewers also see past reviews of students they review, for continuity.
create policy reviews_select_reviewer_history on public.reviews
  for select to authenticated
  using ((select public.reviewer_can_access_enrollment(enrollment_id)));

create policy review_scorecards_select_reviewer on public.review_scorecards
  for select to authenticated
  using (exists (
    select 1 from public.reviews r
    where r.id = review_id and (select public.reviewer_can_access_enrollment(r.enrollment_id))
  ));

create policy reviewer_earnings_select_self on public.reviewer_earnings
  for select to authenticated
  using (reviewer_id = (select auth.uid()) and (select public.current_app_role()) is not null);

create policy reviewer_payouts_select_self on public.reviewer_payouts
  for select to authenticated
  using (reviewer_id = (select auth.uid()) and (select public.current_app_role()) is not null);

-- -----------------------------------------------------------------------------
-- Student access (read-only)
-- -----------------------------------------------------------------------------
create policy students_select_self on public.students
  for select to authenticated
  using (id = (select public.current_student_id()));

create policy enrollments_select_student on public.enrollments
  for select to authenticated
  using (student_id = (select public.current_student_id()));

create policy orientations_select_student on public.orientations
  for select to authenticated
  using (student_id = (select public.current_student_id()));

create policy roadmap_modules_select_student on public.roadmap_modules
  for select to authenticated
  using ((select public.student_owns_enrollment(enrollment_id)));

create policy reviews_select_student on public.reviews
  for select to authenticated
  using ((select public.student_owns_enrollment(enrollment_id)));

create policy review_scorecards_select_student on public.review_scorecards
  for select to authenticated
  using (visible_to_student and exists (
    select 1 from public.reviews r
    where r.id = review_id and (select public.student_owns_enrollment(r.enrollment_id))
  ));

create policy payments_select_student on public.payments
  for select to authenticated
  using (student_id = (select public.current_student_id()));

-- Names of people a user works with (reviewer <-> student) are visible.
create policy profiles_select_counterparts on public.profiles
  for select to authenticated
  using (
    exists (
      select 1 from public.reviews r
      where r.reviewer_id = profiles.id
        and (select public.student_owns_enrollment(r.enrollment_id))
    )
  );

-- -----------------------------------------------------------------------------
-- Table privileges: least privilege on top of RLS.
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke insert, update, delete on public.review_scorecards, public.reviewer_earnings, public.reviewer_payouts
  from authenticated;
revoke all on sequence public.receipt_number_seq from anon, authenticated;

-- =============================================================================
-- Procedures (business operations that span rows / need elevated checks)
-- =============================================================================

-- Admin: change another user's role or activation. Prevents self-lockout.
create or replace function public.admin_update_profile(
  p_profile_id uuid,
  p_role public.app_role,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can manage users.' using errcode = '42501';
  end if;
  if p_profile_id = auth.uid() and (p_role <> 'admin' or not p_is_active) then
    raise exception 'You cannot remove your own admin access.' using errcode = 'P0001', hint = 'self_lockout';
  end if;

  update public.profiles
  set role = p_role, is_active = p_is_active
  where id = p_profile_id;

  if not found then
    raise exception 'User not found.' using errcode = 'P0002';
  end if;

  -- Promoting someone to reviewer makes them assignable at the default rate.
  if p_role = 'reviewer' then
    insert into public.reviewers (profile_id, is_external, hourly_rate_paise)
    select p_profile_id, true, s.default_reviewer_rate_paise from public.app_settings s where s.id = 1
    on conflict (profile_id) do nothing;
  end if;
end;
$$;

-- Admin: complete an orientation and record the assessed level on the student.
create or replace function public.complete_orientation(
  p_orientation_id uuid,
  p_level public.skill_level,
  p_notes text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid;
begin
  if not public.is_admin() then
    raise exception 'Only admins can complete orientations.' using errcode = '42501';
  end if;

  update public.orientations
  set status = 'completed',
      completed_at = now(),
      conducted_by = coalesce(conducted_by, auth.uid()),
      notes = coalesce(nullif(trim(p_notes), ''), notes)
  where id = p_orientation_id and status = 'scheduled'
  returning student_id into v_student;

  if v_student is null then
    raise exception 'Orientation not found or not in a scheduled state.' using errcode = 'P0002';
  end if;

  update public.students
  set assessed_level = p_level,
      assessment_notes = coalesce(nullif(trim(p_notes), ''), assessment_notes),
      status = case when status = 'orientation_pending' then 'active'::public.student_status else status end
  where id = v_student;
end;
$$;

-- Reviewer (or admin): submit the scorecard and close the review atomically.
create or replace function public.submit_review_scorecard(
  p_review_id uuid,
  p_outcome public.review_outcome,
  p_concept_clarity smallint,
  p_implementation smallint,
  p_problem_solving smallint,
  p_communication smallint,
  p_summary text,
  p_strengths text,
  p_improvements text,
  p_visible_to_student boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_review public.reviews%rowtype;
  v_role public.app_role := public.current_app_role();
begin
  select * into v_review from public.reviews where id = p_review_id for update;

  if not found then
    raise exception 'Review not found.' using errcode = 'P0002';
  end if;
  if v_role is null or (v_role <> 'admin' and v_review.reviewer_id <> auth.uid()) then
    raise exception 'You are not assigned to this review.' using errcode = '42501';
  end if;
  if v_review.status <> 'scheduled' then
    raise exception 'This review is already %.', v_review.status using errcode = 'P0001', hint = 'review_closed';
  end if;
  if v_review.scheduled_at > now() + interval '1 hour' then
    raise exception 'A review cannot be scored before it takes place.' using errcode = 'P0001', hint = 'review_in_future';
  end if;

  insert into public.review_scorecards (
    review_id, concept_clarity, implementation, problem_solving, communication,
    summary, strengths, improvements, visible_to_student, submitted_by
  ) values (
    p_review_id, p_concept_clarity, p_implementation, p_problem_solving, p_communication,
    trim(p_summary), nullif(trim(p_strengths), ''), nullif(trim(p_improvements), ''),
    coalesce(p_visible_to_student, true), auth.uid()
  );

  update public.reviews
  set status = 'completed', outcome = p_outcome, completed_at = now()
  where id = p_review_id;
end;
$$;

-- Admin: pay a reviewer for a set of unpaid earnings in one transaction.
create or replace function public.record_reviewer_payout(
  p_reviewer_id uuid,
  p_earning_ids uuid[],
  p_method public.payment_method,
  p_reference text,
  p_paid_on date,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total bigint;
  v_count integer;
  v_payout uuid;
begin
  if not public.is_admin() then
    raise exception 'Only admins can record payouts.' using errcode = '42501';
  end if;
  if p_earning_ids is null or cardinality(p_earning_ids) = 0 then
    raise exception 'Select at least one earning to pay.' using errcode = 'P0001';
  end if;

  -- Lock the rows so two concurrent payouts cannot claim the same earning.
  select count(*), coalesce(sum(e.amount_paise), 0)
  into v_count, v_total
  from (
    select amount_paise from public.reviewer_earnings
    where id = any (p_earning_ids) and reviewer_id = p_reviewer_id and payout_id is null
    for update
  ) e;

  if v_count <> cardinality(p_earning_ids) then
    raise exception 'Some earnings are already paid or belong to another reviewer.'
      using errcode = 'P0001', hint = 'earnings_mismatch';
  end if;
  if v_total <= 0 then
    raise exception 'Payout total must be greater than zero.' using errcode = 'P0001';
  end if;

  insert into public.reviewer_payouts (reviewer_id, amount_paise, method, reference, paid_on, notes, recorded_by)
  values (p_reviewer_id, v_total, p_method, nullif(trim(p_reference), ''), coalesce(p_paid_on, current_date),
          nullif(trim(p_notes), ''), auth.uid())
  returning id into v_payout;

  update public.reviewer_earnings set payout_id = v_payout where id = any (p_earning_ids);
  return v_payout;
end;
$$;

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.admin_update_profile(uuid, public.app_role, boolean)',
    'public.complete_orientation(uuid, public.skill_level, text)',
    'public.submit_review_scorecard(uuid, public.review_outcome, smallint, smallint, smallint, smallint, text, text, text, boolean)',
    'public.record_reviewer_payout(uuid, uuid[], public.payment_method, text, date, text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end;
$$;

-- Internal trigger functions must never be callable through the API.
revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;
revoke execute on function public.handle_auth_user_email_change() from public, anon, authenticated;
revoke execute on function public.write_audit_log() from public, anon, authenticated;
revoke execute on function public.sync_orientation_payment() from public, anon, authenticated;
revoke execute on function public.sync_review_payment() from public, anon, authenticated;
revoke execute on function public.on_review_completed() from public, anon, authenticated;
revoke execute on function public.payments_before_write() from public, anon, authenticated;

-- Admin: enroll a student on a track. Any current active enrollment is closed
-- as 'switched' in the same transaction, so a rejected enrollment (e.g. the
-- fresher rule) leaves the existing one untouched.
create or replace function public.enroll_student(
  p_student_id uuid,
  p_track_id text,
  p_fresher_override boolean,
  p_override_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enrollment uuid;
begin
  if not public.is_admin() then
    raise exception 'Only admins can enroll students.' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.enrollments
    where student_id = p_student_id and status = 'active' and track_id = p_track_id
  ) then
    raise exception 'The student is already enrolled in this track.' using errcode = 'P0001';
  end if;

  update public.enrollments
  set status = 'switched', ended_on = current_date
  where student_id = p_student_id and status = 'active';

  insert into public.enrollments (student_id, track_id, fresher_override, override_reason, created_by)
  values (
    p_student_id,
    p_track_id,
    coalesce(p_fresher_override, false),
    case when coalesce(p_fresher_override, false) then nullif(trim(p_override_reason), '') end,
    auth.uid()
  )
  returning id into v_enrollment;

  update public.students
  set status = 'active'
  where id = p_student_id and status in ('orientation_pending', 'paused', 'completed', 'dropped');

  return v_enrollment;
end;
$$;

revoke execute on function public.enroll_student(uuid, text, boolean, text) from public, anon;
grant execute on function public.enroll_student(uuid, text, boolean, text) to authenticated;
