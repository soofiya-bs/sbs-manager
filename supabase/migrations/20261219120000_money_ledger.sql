-- =============================================================================
-- Money ledger: every rupee in or out, in one list.
--
--   credit  student fees received, project billing received
--   debit   company expenses paid, expense claims reimbursed, reviewer
--           payouts, refunds of student fees
--
-- security_invoker: the caller's RLS applies to every source table, so only
-- admins see the whole ledger. Dates are IST calendar days.
-- =============================================================================

create view public.money_ledger
with (security_invoker = true)
as
  select
    p.id,
    'credit'::text as direction,
    'student_payment'::text as source,
    (p.paid_at at time zone 'Asia/Kolkata')::date as occurred_on,
    p.amount_paise::bigint as amount_paise,
    case
      when p.purpose = 'orientation' then 'Orientation session'
      when p.purpose = 'review' and rv.id is not null then
        'Week ' || rv.week_number || ' review' || case when rv.attempt > 1 then ' (attempt ' || rv.attempt || ')' else '' end
      else coalesce(p.description, 'Payment')
    end as title,
    s.full_name as party,
    p.receipt_number as reference
  from public.payments p
  left join public.students s on s.id = p.student_id
  left join public.reviews rv on rv.id = p.review_id
  where p.status in ('paid', 'refunded') and p.paid_at is not null

  union all
  select
    p.id,
    'debit',
    'refund',
    (p.updated_at at time zone 'Asia/Kolkata')::date,
    p.amount_paise,
    'Refund: ' || case
      when p.purpose = 'orientation' then 'Orientation session'
      when p.purpose = 'review' and rv.id is not null then
        'Week ' || rv.week_number || ' review' || case when rv.attempt > 1 then ' (attempt ' || rv.attempt || ')' else '' end
      else coalesce(p.description, 'Payment')
    end,
    s.full_name,
    p.receipt_number
  from public.payments p
  left join public.students s on s.id = p.student_id
  left join public.reviews rv on rv.id = p.review_id
  where p.status = 'refunded'

  union all
  select
    b.id,
    'credit',
    'project_billing',
    b.received_on,
    b.amount_paise,
    b.title,
    coalesce(c.company, c.name),
    b.reference
  from public.project_billing b
  join public.projects pr on pr.id = b.project_id
  left join public.clients c on c.id = pr.client_id
  where b.status = 'received'

  union all
  select
    e.id,
    'debit',
    case when e.claimant_id is null then 'expense' else 'reimbursement' end,
    case when e.claimant_id is null then e.spent_on else e.reimbursed_on end,
    e.amount_paise,
    e.title,
    case when e.claimant_id is null then e.vendor else pf.full_name end,
    null
  from public.expenses e
  left join public.profiles pf on pf.id = e.claimant_id
  where e.status in ('paid', 'reimbursed')

  union all
  select
    r.id,
    'debit',
    'reviewer_payout',
    r.paid_on,
    r.amount_paise,
    'Reviewer payout',
    pf.full_name,
    r.reference
  from public.reviewer_payouts r
  left join public.profiles pf on pf.id = r.reviewer_id;

comment on view public.money_ledger is
  'Every credit (money received) and debit (money paid out). RLS of the source tables applies.';

revoke all on public.money_ledger from anon, public;
grant select on public.money_ledger to authenticated;

-- Totals for a date range, so the page never has to load every row to add up.
create or replace function public.money_ledger_totals(p_from date, p_to date)
returns table (credited_paise bigint, debited_paise bigint, credit_count bigint, debit_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce(sum(amount_paise) filter (where direction = 'credit'), 0)::bigint,
    coalesce(sum(amount_paise) filter (where direction = 'debit'), 0)::bigint,
    count(*) filter (where direction = 'credit'),
    count(*) filter (where direction = 'debit')
  from public.money_ledger
  where occurred_on between p_from and p_to;
$$;

revoke execute on function public.money_ledger_totals(date, date) from public, anon;
grant execute on function public.money_ledger_totals(date, date) to authenticated;

-- Date filters on the ledger's sources.
create index if not exists expenses_reimbursed_idx on public.expenses (reimbursed_on) where status = 'reimbursed';
create index if not exists reviewer_payouts_paid_on_idx on public.reviewer_payouts (paid_on desc);
