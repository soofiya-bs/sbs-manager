-- =============================================================================
-- Reporting: aggregates computed in the database instead of shipping rows to
-- the application. Admin only.
-- =============================================================================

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
    'unpaid_reviewer_paise', (select coalesce(sum(amount_paise), 0) from public.reviewer_earnings where payout_id is null)
  ) into v_result;

  return v_result;
end;
$$;

revoke execute on function public.admin_dashboard_summary() from public, anon;
grant execute on function public.admin_dashboard_summary() to authenticated;

-- Unpaid earnings per reviewer, for the reviewers overview.
create or replace function public.reviewer_balances()
returns table (reviewer_id uuid, unpaid_paise bigint, unpaid_count bigint, paid_paise bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select r.profile_id,
         coalesce(sum(e.amount_paise) filter (where e.payout_id is null), 0),
         count(e.id) filter (where e.payout_id is null),
         coalesce(sum(e.amount_paise) filter (where e.payout_id is not null), 0)
  from public.reviewers r
  left join public.reviewer_earnings e on e.reviewer_id = r.profile_id
  where public.is_admin() or r.profile_id = auth.uid()
  group by r.profile_id
$$;

revoke execute on function public.reviewer_balances() from public, anon;
grant execute on function public.reviewer_balances() to authenticated;
