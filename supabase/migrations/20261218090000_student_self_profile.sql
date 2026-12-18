-- Students fill in their own basic details; SBS (admins and the student's
-- reviewers) fills in the evaluation. Also adds three new tracks.

-- -----------------------------------------------------------------------------
-- Basic details may be empty until the student completes them.
-- -----------------------------------------------------------------------------
alter table public.students
  alter column goal drop not null,
  alter column is_fresher drop not null,
  add column profile_completed_at timestamptz;

update public.students
set profile_completed_at = created_at
where goal is not null and is_fresher is not null;

create index students_profile_incomplete_idx on public.students (created_at)
  where profile_completed_at is null;

-- -----------------------------------------------------------------------------
-- New tracks (also offered as "Interested in" on leads).
-- -----------------------------------------------------------------------------
insert into public.tracks (id, name, description, allows_freshers, sort_order) values
  ('maths_for_ai',       'Maths for AI',       'Linear algebra, calculus and probability for machine learning.', true, 4),
  ('statistics_for_ai',  'Statistics for AI',  'Statistics and data analysis for building and evaluating models.', true, 5),
  ('project_evaluation', 'Project Evaluation', 'Review of and feedback on a project the candidate has built.',     true, 6)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- A student who has not said whether they are a fresher counts as one, so
-- tracks closed to freshers stay closed until they answer (or an admin
-- records an override).
-- -----------------------------------------------------------------------------
create or replace function public.enforce_track_eligibility()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_allows boolean;
  v_track_name text;
  v_is_fresher boolean;
begin
  select t.allows_freshers, t.name into v_allows, v_track_name
  from public.tracks t where t.id = new.track_id;

  select coalesce(s.is_fresher, true) into v_is_fresher
  from public.students s where s.id = new.student_id;

  if not v_allows and v_is_fresher and not new.fresher_override then
    raise exception 'Freshers cannot enroll in %. Record an admin override with a reason to proceed.', v_track_name
      using errcode = 'P0001', hint = 'fresher_not_allowed';
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Who may change which columns. RLS decides which rows; this decides which
-- fields. Admins may change anything.
-- -----------------------------------------------------------------------------
create or replace function public.students_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_role public.app_role := public.current_app_role();
  v_student_fields text[] := array[
    'full_name', 'phone', 'city', 'is_fresher', 'education', 'past_experience', 'current_activity',
    'goal', 'skills', 'github_url', 'linkedin_url', 'portfolio_url', 'updated_at'
  ];
  v_reviewer_fields text[] := array['assessed_level', 'assessment_notes', 'updated_at'];
begin
  if tg_op = 'UPDATE' and v_role = 'student' then
    if (to_jsonb(new) - v_student_fields) is distinct from (to_jsonb(old) - v_student_fields) then
      raise exception 'Students can change only their own basic details.' using errcode = '42501';
    end if;
    if old.assessed_level is not null and new.is_fresher is distinct from old.is_fresher then
      raise exception 'Your fresher status is locked after your orientation. Ask SBS to change it.'
        using errcode = 'P0001';
    end if;
    if new.goal is null or new.is_fresher is null then
      raise exception 'Your goal and whether you are a fresher are required.' using errcode = '23502';
    end if;
  elsif tg_op = 'UPDATE' and v_role = 'reviewer' then
    if (to_jsonb(new) - v_reviewer_fields) is distinct from (to_jsonb(old) - v_reviewer_fields) then
      raise exception 'Reviewers can change only the assessment.' using errcode = '42501';
    end if;
  end if;

  if new.goal is not null and new.is_fresher is not null and new.profile_completed_at is null then
    new.profile_completed_at := now();
  end if;
  return new;
end;
$$;

create trigger students_before_write
  before insert or update on public.students
  for each row execute function public.students_before_write();

-- -----------------------------------------------------------------------------
-- Row access for the new writers.
-- -----------------------------------------------------------------------------
create policy students_update_self on public.students
  for update to authenticated
  using (id = (select public.current_student_id()))
  with check (id = (select public.current_student_id()));

create policy students_update_reviewer on public.students
  for update to authenticated
  using ((select public.reviewer_can_access_student(id)))
  with check ((select public.reviewer_can_access_student(id)));
