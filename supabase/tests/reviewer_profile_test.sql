-- Reviewer background fields: limits and who may change them.
-- Run with: npx supabase test db
begin;
select plan(9);

create or replace function pg_temp.login(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('7e000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated',
        'authenticated', 'rv.profile.test@sbs.local', '{"role":"reviewer"}', '{"full_name":"Rv Test"}', now(), now());
update public.profiles set role = 'reviewer', is_active = true where id = '7e000000-0000-4000-8000-000000000001';

insert into public.reviewers (profile_id, is_external, hourly_rate_paise, qualification, experience_years, companies, projects)
values ('7e000000-0000-4000-8000-000000000001', true, 40000, 'M.Tech, Computer Science', 8,
        'Acme Labs — ML engineer', 'Fraud detection pipeline');

select is(
  (select qualification from public.reviewers where profile_id = '7e000000-0000-4000-8000-000000000001'),
  'M.Tech, Computer Science', 'stores the qualification');

select throws_ok(
  $$update public.reviewers set experience_years = 61 where profile_id = '7e000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'experience is capped at 60 years');

select throws_ok(
  $$update public.reviewers set qualification = '' where profile_id = '7e000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'an empty qualification is refused');

select throws_ok(
  $$update public.reviewers set projects = repeat('x', 4001) where profile_id = '7e000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'projects text is length-limited');

update public.reviewers set available_slots = '{early_morning,night}'
  where profile_id = '7e000000-0000-4000-8000-000000000001';
select is(
  (select available_slots::text[] from public.reviewers where profile_id = '7e000000-0000-4000-8000-000000000001'),
  array['early_morning', 'night'], 'stores several available slots');

select throws_ok(
  $$update public.reviewers set available_slots = '{lunch}' where profile_id = '7e000000-0000-4000-8000-000000000001'$$,
  '22P02', null, 'unknown slots are refused');

select is(
  (select available_slots from public.reviewers where profile_id = (select profile_id from public.reviewers where profile_id <> '7e000000-0000-4000-8000-000000000001' limit 1)) is not null,
  true, 'existing reviewers default to no slots rather than null');

-- The reviewer can read their own background but not change it.
select pg_temp.login('7e000000-0000-4000-8000-000000000001');
select is(
  (select experience_years::int from public.reviewers where profile_id = '7e000000-0000-4000-8000-000000000001'),
  8, 'reviewer sees their own background');
update public.reviewers set qualification = 'PhD' where profile_id = '7e000000-0000-4000-8000-000000000001';
reset role;
select is(
  (select qualification from public.reviewers where profile_id = '7e000000-0000-4000-8000-000000000001'),
  'M.Tech, Computer Science', 'reviewer cannot edit their own qualification');

select * from finish();
rollback;
