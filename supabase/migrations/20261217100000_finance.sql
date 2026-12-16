-- =============================================================================
-- Phase 2: Finance.
--
--   * expense_categories  — admin-managed list (seeded).
--   * expenses            — one table for two kinds of spend:
--       - company expenses  (claimant_id is null, status 'paid', recorded by admins)
--       - expense claims    (claimant_id = an employee who paid out of pocket)
--         pending -> approved | rejected ; approved -> reimbursed
--   * expense-receipts    — private Storage bucket, one folder per uploader.
--   * finance_report()    — income vs. expenses for a date range (admin only).
--
-- As with payments, the rules live in the database so no client can bypass
-- them: employees cannot approve, edit reviewed claims or attach files that
-- are not theirs; reviewed and reimbursed claims are locked.
-- =============================================================================

create type public.expense_status as enum ('pending', 'approved', 'rejected', 'reimbursed', 'paid');

-- -----------------------------------------------------------------------------
-- Categories
-- -----------------------------------------------------------------------------
create table public.expense_categories (
  id          text primary key check (id ~ '^[a-z][a-z0-9_]{1,39}$'),
  name        text not null unique check (char_length(name) between 1 and 60),
  is_active   boolean not null default true,
  sort_order  integer not null default 100,
  created_at  timestamptz not null default now()
);

insert into public.expense_categories (id, name, sort_order) values
  ('software', 'Software & subscriptions', 10),
  ('cloud', 'Cloud & hosting', 20),
  ('ai_apis', 'AI APIs & models', 30),
  ('travel', 'Travel & client visits', 40),
  ('meals', 'Meals & hospitality', 50),
  ('equipment', 'Equipment & office', 60),
  ('internet', 'Internet & phone', 70),
  ('marketing', 'Marketing & ads', 80),
  ('professional', 'Professional services', 90),
  ('learning', 'Training & learning', 100),
  ('other', 'Other', 999);

-- -----------------------------------------------------------------------------
-- Expenses
-- -----------------------------------------------------------------------------
create table public.expenses (
  id                 uuid primary key default gen_random_uuid(),
  category_id        text not null references public.expense_categories (id) on update cascade,
  title              text not null check (char_length(title) between 1 and 120),
  vendor             text check (vendor is null or char_length(vendor) <= 120),
  notes              text check (notes is null or char_length(notes) <= 2000),
  amount_paise       integer not null check (amount_paise > 0 and amount_paise <= 100000000),
  spent_on           date not null check (spent_on >= date '2020-01-01'),
  payment_method     public.payment_method,
  claimant_id        uuid references public.profiles (id) on delete restrict,
  status             public.expense_status not null,
  -- "<uploader uuid>/<file uuid>.<ext>" inside the expense-receipts bucket
  receipt_path       text check (receipt_path is null or receipt_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|png|jpg|webp)$'),
  review_note        text check (review_note is null or char_length(review_note) <= 1000),
  reviewed_by        uuid references public.profiles (id) on delete set null,
  reviewed_at        timestamptz,
  reimbursed_on      date,
  reimbursement_ref  text check (reimbursement_ref is null or char_length(reimbursement_ref) <= 100),
  created_by         uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint expenses_kind_status check (
    (claimant_id is null and status = 'paid') or (claimant_id is not null and status <> 'paid')),
  constraint expenses_claim_receipt check (claimant_id is null or receipt_path is not null),
  constraint expenses_rejection_note check (status <> 'rejected' or review_note is not null),
  constraint expenses_reviewed check ((status in ('approved', 'rejected', 'reimbursed')) = (reviewed_at is not null)),
  constraint expenses_reimbursed check ((status = 'reimbursed') = (reimbursed_on is not null))
);

create index expenses_spent_idx on public.expenses (spent_on desc, created_at desc);
create index expenses_status_idx on public.expenses (status, spent_on desc);
create index expenses_claimant_idx on public.expenses (claimant_id, created_at desc) where claimant_id is not null;
create index expenses_category_idx on public.expenses (category_id, spent_on desc);
create index expenses_reviewed_by_idx on public.expenses (reviewed_by) where reviewed_by is not null;

create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

create or replace function public.expenses_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := coalesce(public.is_admin(), false);
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_previous_receipt text;
begin
  if tg_op = 'DELETE' then
    if old.status = 'reimbursed' then
      raise exception 'A reimbursed claim cannot be deleted.' using errcode = 'P0001';
    end if;
    if not v_admin and (old.claimant_id is distinct from v_uid or old.status <> 'pending') then
      raise exception 'You can only delete your own pending claims.' using errcode = '42501';
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    if v_admin then
      -- Admins record company spend; employees submit their own claims.
      new.claimant_id := null;
      new.status := 'paid';
    else
      if public.current_app_role() is distinct from 'employee' then
        raise exception 'Only team members can submit expense claims.' using errcode = '42501';
      end if;
      new.claimant_id := v_uid;
      new.status := 'pending';
    end if;
    new.review_note := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.reimbursed_on := null;
    new.reimbursement_ref := null;
  else
    v_previous_receipt := old.receipt_path;
    if new.claimant_id is distinct from old.claimant_id then
      raise exception 'The person who made a claim cannot change.' using errcode = 'P0001';
    end if;
    if old.status in ('rejected', 'reimbursed') then
      raise exception 'A % claim can no longer be changed.', old.status using errcode = 'P0001';
    end if;

    if not v_admin then
      if old.claimant_id is distinct from v_uid or old.status <> 'pending' then
        raise exception 'You can only edit your own claims while they are pending.' using errcode = '42501';
      end if;
      if new.status <> 'pending'
         or new.review_note is distinct from old.review_note
         or new.reviewed_by is distinct from old.reviewed_by
         or new.reviewed_at is distinct from old.reviewed_at
         or new.reimbursed_on is distinct from old.reimbursed_on
         or new.reimbursement_ref is distinct from old.reimbursement_ref then
        raise exception 'Only an administrator can review or reimburse claims.' using errcode = '42501';
      end if;
    elsif new.status is distinct from old.status then
      if not (
        (old.status = 'pending' and new.status in ('approved', 'rejected'))
        or (old.status = 'approved' and new.status = 'reimbursed')
      ) then
        raise exception 'A claim cannot move from % to %.', old.status, new.status using errcode = 'P0001';
      end if;
      if new.status in ('approved', 'rejected') then
        new.reviewed_by := v_uid;
        new.reviewed_at := now();
      end if;
      if new.status = 'reimbursed' then
        new.reimbursed_on := coalesce(new.reimbursed_on, v_today);
      end if;
    end if;

    if old.status = 'approved' and (
      new.amount_paise <> old.amount_paise or new.receipt_path is distinct from old.receipt_path
    ) then
      raise exception 'The amount and receipt of an approved claim are locked.' using errcode = 'P0001';
    end if;
  end if;

  if new.spent_on > v_today then
    raise exception 'The expense date cannot be in the future.' using errcode = 'P0001';
  end if;
  if new.reimbursed_on is not null and new.reimbursed_on < new.spent_on then
    raise exception 'Reimbursement cannot be dated before the expense.' using errcode = 'P0001';
  end if;

  -- A receipt must live in the folder of the person who uploaded it: the
  -- claimant for claims, the recording admin for company expenses.
  if new.receipt_path is not null and new.receipt_path is distinct from v_previous_receipt then
    if split_part(new.receipt_path, '/', 1) <> coalesce(new.claimant_id, v_uid)::text then
      raise exception 'That receipt file does not belong to this expense.' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

create trigger expenses_before_write
  before insert or update or delete on public.expenses
  for each row execute function public.expenses_before_write();

revoke execute on function public.expenses_before_write() from public, anon, authenticated;

create trigger expense_categories_audit after insert or update or delete on public.expense_categories
  for each row execute function public.write_audit_log();
create trigger expenses_audit after insert or update or delete on public.expenses
  for each row execute function public.write_audit_log();

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.expense_categories enable row level security;
alter table public.expenses enable row level security;

revoke all on public.expense_categories, public.expenses from anon;

create policy expense_categories_read on public.expense_categories
  for select to authenticated
  using ((select public.current_app_role()) is not null);

create policy expense_categories_admin_all on public.expense_categories
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy expenses_admin_all on public.expenses
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy expenses_select_own on public.expenses
  for select to authenticated
  using (claimant_id = (select auth.uid()) and (select public.current_app_role()) is not null);

create policy expenses_insert_own on public.expenses
  for insert to authenticated
  with check (
    claimant_id = (select auth.uid())
    and status = 'pending'
    and (select public.current_app_role()) = 'employee'
  );

create policy expenses_update_own on public.expenses
  for update to authenticated
  using (claimant_id = (select auth.uid()) and status = 'pending' and (select public.current_app_role()) = 'employee')
  with check (claimant_id = (select auth.uid()) and status = 'pending');

create policy expenses_delete_own on public.expenses
  for delete to authenticated
  using (claimant_id = (select auth.uid()) and status = 'pending' and (select public.current_app_role()) = 'employee');

-- -----------------------------------------------------------------------------
-- Receipt storage: private bucket, one folder per uploader.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('expense-receipts', 'expense-receipts', false, 5242880,
        array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy expense_receipts_upload_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'expense-receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.current_app_role()) in ('admin', 'employee')
  );

create policy expense_receipts_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'expense-receipts'
    and (
      ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.current_app_role()) is not null)
      or (select public.is_admin())
    )
  );

create policy expense_receipts_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'expense-receipts'
    and (
      ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.current_app_role()) is not null)
      or (select public.is_admin())
    )
  );

-- -----------------------------------------------------------------------------
-- Reporting
-- -----------------------------------------------------------------------------

-- Income vs. expenses for a date range (inclusive, IST dates). Expenses are
-- company spend, approved/reimbursed claims (by the date spent) and reviewer
-- payouts (by the date paid).
create or replace function public.finance_report(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only admins can view finance reports.' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'Choose a valid date range.' using errcode = 'P0001';
  end if;
  if p_to - p_from > 366 * 3 then
    raise exception 'Choose a range of three years or less.' using errcode = 'P0001';
  end if;

  with
  income as (
    select p.purpose::text as key, (p.paid_at at time zone 'Asia/Kolkata')::date as day, p.amount_paise
    from public.payments p
    where p.status = 'paid'
      and (p.paid_at at time zone 'Asia/Kolkata')::date between p_from and p_to
  ),
  spend as (
    select e.category_id as key, c.name, e.spent_on as day, e.amount_paise
    from public.expenses e
    join public.expense_categories c on c.id = e.category_id
    where e.status in ('paid', 'approved', 'reimbursed')
      and e.spent_on between p_from and p_to
    union all
    select 'reviewer_payouts', 'Reviewer payouts', rp.paid_on, rp.amount_paise
    from public.reviewer_payouts rp
    where rp.paid_on between p_from and p_to
  ),
  months as (
    select to_char(m, 'YYYY-MM') as month
    from generate_series(date_trunc('month', p_from), date_trunc('month', p_to), interval '1 month') as m
  )
  select jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'income_paise', (select coalesce(sum(amount_paise), 0) from income),
    'expense_paise', (select coalesce(sum(amount_paise), 0) from spend),
    'income_by_source', coalesce((
      select jsonb_agg(jsonb_build_object('key', key, 'paise', total) order by total desc)
      from (select key, sum(amount_paise) as total from income group by key) t), '[]'::jsonb),
    'expenses_by_category', coalesce((
      select jsonb_agg(jsonb_build_object('key', key, 'name', name, 'paise', total) order by total desc)
      from (select key, name, sum(amount_paise) as total from spend group by key, name) t), '[]'::jsonb),
    'months', coalesce((
      select jsonb_agg(jsonb_build_object(
        'month', mo.month,
        'income_paise', (select coalesce(sum(amount_paise), 0) from income where to_char(day, 'YYYY-MM') = mo.month),
        'expense_paise', (select coalesce(sum(amount_paise), 0) from spend where to_char(day, 'YYYY-MM') = mo.month)
      ) order by mo.month)
      from months mo), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke execute on function public.finance_report(date, date) from public, anon;
grant execute on function public.finance_report(date, date) to authenticated;

-- Dashboard summary gains the claims that need the admin's attention.
create or replace function public.admin_dashboard_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_month_start timestamptz := date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only admins can view the summary.' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'pending_payments_count', (select count(*) from public.payments where status = 'pending'),
    'pending_payments_paise', (select coalesce(sum(amount_paise), 0) from public.payments where status = 'pending'),
    'collected_month_paise', (select coalesce(sum(amount_paise), 0) from public.payments
                              where status = 'paid' and paid_at >= v_month_start),
    'active_students', (select count(*) from public.students where status = 'active'),
    'open_leads', (select count(*) from public.leads where status not in ('converted', 'lost')),
    'leads_due', (select count(*) from public.leads
                  where status not in ('converted', 'lost') and next_follow_up_on <= v_today),
    'reviews_awaiting_scorecard', (select count(*) from public.reviews
                                   where status = 'scheduled' and scheduled_at < now()),
    'unpaid_reviewer_paise', (select coalesce(sum(amount_paise), 0) from public.reviewer_earnings where payout_id is null),
    'claims_pending', (select count(*) from public.expenses where status = 'pending'),
    'claims_to_reimburse_paise', (select coalesce(sum(amount_paise), 0) from public.expenses where status = 'approved'),
    'spent_month_paise', (select coalesce(sum(amount_paise), 0) from public.expenses
                          where status in ('paid', 'approved', 'reimbursed') and spent_on >= date_trunc('month', v_today)::date)
  ) into v_result;

  return v_result;
end;
$$;
