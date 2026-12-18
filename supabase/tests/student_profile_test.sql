-- Students complete their own basic details; admins and their reviewers
-- own the evaluation.
-- Run with: npx supabase test db
begin;
select plan(16);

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

select pg_temp.make_user('a3000000-0000-0000-0000-000000000001', 'sp-admin@sbs.test', 'admin');
select pg_temp.make_user('b3000000-0000-0000-0000-000000000001', 'sp-rev@sbs.test', 'reviewer');
select pg_temp.make_user('b3000000-0000-0000-0000-000000000002', 'sp-rev2@sbs.test', 'reviewer');
select pg_temp.make_user('c3000000-0000-0000-0000-000000000001', 'sp-stu@sbs.test', 'student');
select pg_temp.make_user('c3000000-0000-0000-0000-000000000002', 'sp-stu2@sbs.test', 'student');

insert into public.reviewers (profile_id, is_external, hourly_rate_paise) values
  ('b3000000-0000-0000-0000-000000000001', true, 40000),
  ('b3000000-0000-0000-0000-000000000002', true, 40000);

-- Admin creates students with contact details only.
select pg_temp.login('a3000000-0000-0000-0000-000000000001');
select lives_ok($$
  insert into public.students (id, profile_id, full_name, email) values
    ('53000000-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000001', 'Self Filler', 'sp-stu@sbs.test'),
    ('53000000-0000-0000-0000-000000000002', 'c3000000-0000-0000-0000-000000000002', 'Other Student', 'sp-stu2@sbs.test');
$$, 'an admin can create a student with contact details only');
select is((select profile_completed_at from public.students where id = '53000000-0000-0000-0000-000000000001'), null,
  'the profile starts incomplete');

select throws_like($$
  insert into public.enrollments (student_id, track_id) values ('53000000-0000-0000-0000-000000000001', 'gen_ai')
$$, 'Freshers cannot enroll in Gen AI%', 'an unanswered fresher question counts as fresher for Gen AI');

select ok((select count(*) = 3 from public.tracks
  where id in ('maths_for_ai', 'statistics_for_ai', 'project_evaluation') and is_active),
  'the new tracks exist');

-- The student fills in their basic details.
select pg_temp.login('c3000000-0000-0000-0000-000000000001');
select throws_like($$
  update public.students set city = 'Pune' where id = '53000000-0000-0000-0000-000000000001'
$$, 'Your goal and whether you are a fresher are required%', 'a student must give a goal and fresher status');

select lives_ok($$
  update public.students
  set goal = 'Build AI agents', is_fresher = false, city = 'Pune', skills = array['python']
  where id = '53000000-0000-0000-0000-000000000001'
$$, 'a student can fill in their basic details');
select isnt((select profile_completed_at from public.students where id = '53000000-0000-0000-0000-000000000001'), null,
  'completing goal and fresher status marks the profile complete');

select throws_like($$
  update public.students set assessed_level = 'advanced' where id = '53000000-0000-0000-0000-000000000001'
$$, 'Students can change only their own basic details%', 'a student cannot assess themselves');
select throws_like($$
  update public.students set email = 'new@sbs.test' where id = '53000000-0000-0000-0000-000000000001'
$$, 'Students can change only their own basic details%', 'a student cannot change their login email');

update public.students set goal = 'Hijack' where id = '53000000-0000-0000-0000-000000000002';
select pg_temp.login('a3000000-0000-0000-0000-000000000001');
select is((select goal from public.students where id = '53000000-0000-0000-0000-000000000002'), null,
  'a student cannot edit another student');

-- Admin evaluates; the fresher answer is then locked for the student.
select lives_ok($$
  update public.students set assessed_level = 'intermediate', assessment_notes = 'Good Python'
  where id = '53000000-0000-0000-0000-000000000001'
$$, 'an admin records the assessment');

select pg_temp.login('c3000000-0000-0000-0000-000000000001');
select throws_like($$
  update public.students set is_fresher = true where id = '53000000-0000-0000-0000-000000000001'
$$, 'Your fresher status is locked%', 'fresher status locks after assessment');

-- Only the student's own reviewer can update the assessment, and nothing else.
select pg_temp.login('a3000000-0000-0000-0000-000000000001');
insert into public.enrollments (student_id, track_id) values ('53000000-0000-0000-0000-000000000001', 'agentic_ai');
insert into public.roadmap_modules (enrollment_id, week_number, title)
select id, 1, 'Agents 101' from public.enrollments where student_id = '53000000-0000-0000-0000-000000000001';
insert into public.reviews (enrollment_id, week_number, reviewer_id, scheduled_at, price_paise)
select id, 1, 'b3000000-0000-0000-0000-000000000001', now() + interval '1 day', 80000
from public.enrollments where student_id = '53000000-0000-0000-0000-000000000001';

select pg_temp.login('b3000000-0000-0000-0000-000000000001');
select lives_ok($$
  update public.students set assessment_notes = 'Strong on tools, weak on evals'
  where id = '53000000-0000-0000-0000-000000000001'
$$, 'the student''s reviewer can update the assessment');
select throws_like($$
  update public.students set goal = 'Something else' where id = '53000000-0000-0000-0000-000000000001'
$$, 'Reviewers can change only the assessment%', 'a reviewer cannot change basic details');

select pg_temp.login('b3000000-0000-0000-0000-000000000002');
update public.students set assessment_notes = 'Not my student' where id = '53000000-0000-0000-0000-000000000001';
select pg_temp.login('a3000000-0000-0000-0000-000000000001');
select is((select assessment_notes from public.students where id = '53000000-0000-0000-0000-000000000001'),
  'Strong on tools, weak on evals', 'another reviewer cannot touch the assessment');
select is((select goal from public.students where id = '53000000-0000-0000-0000-000000000001'),
  'Build AI agents', 'basic details are unchanged by others');

select * from finish();
rollback;
