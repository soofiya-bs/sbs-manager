-- Money ledger: admins see every credit and debit; nobody else sees others' money.
-- Run with: npx supabase test db
begin;
select plan(5);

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

select pg_temp.make_user('a4000000-0000-0000-0000-000000000001', 'ml-admin@sbs.test', 'admin');
select pg_temp.make_user('e4000000-0000-0000-0000-000000000001', 'ml-emp@sbs.test', 'employee');

-- An admin records a company expense; the owner (no RLS) works out the expected totals.
select pg_temp.login('a4000000-0000-0000-0000-000000000001');
insert into public.expenses (title, amount_paise, spent_on, status, vendor, category_id)
values ('Ledger test hosting', 12345, current_date, 'paid', 'Ledger Vendor',
        (select id from public.expense_categories limit 1));
select set_config('role', 'postgres', true);
create temp table expected as
  select count(*) as rows,
         coalesce(sum(amount_paise) filter (where direction = 'credit'), 0) as credited,
         coalesce(sum(amount_paise) filter (where direction = 'debit'), 0) as debited
  from public.money_ledger where occurred_on between current_date - 400 and current_date;
grant select on expected to authenticated;

select pg_temp.login('a4000000-0000-0000-0000-000000000001');
select is((select count(*) from public.money_ledger where occurred_on between current_date - 400 and current_date),
          (select rows from expected), 'an admin sees the whole ledger');
select is((select (credited_paise, debited_paise)::text from public.money_ledger_totals(current_date - 400, current_date)),
          (select (credited, debited)::text from expected), 'totals match the rows');
select ok((select debited_paise >= 12345 from public.money_ledger_totals(current_date, current_date)),
          'a paid company expense counts as debited');

select pg_temp.login('e4000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.money_ledger), 0, 'an employee sees none of the company''s money');

select set_config('role', 'anon', true);
select throws_like($$ select 1 from public.money_ledger $$, '%permission denied%', 'anonymous users have no access');

select * from finish();
rollback;
