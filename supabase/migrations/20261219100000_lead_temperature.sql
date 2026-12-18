-- Leads: status becomes a lead temperature (cold, unqualified, warm, hot,
-- future: interested later,
-- junk) and notes become "details". Conversion is no longer a status: a lead
-- is converted when a student links to it (students.lead_id).

create type public.lead_temperature as enum ('cold', 'unqualified', 'warm', 'hot', 'future', 'junk');

alter table public.leads add column temperature public.lead_temperature not null default 'unqualified';

-- Map the old pipeline stages (no CASE: the CLI splits those badly).
update public.leads set temperature = 'warm' where status = 'contacted';
update public.leads set temperature = 'hot' where status in ('orientation_booked', 'converted');
update public.leads set temperature = 'cold' where status = 'lost';

drop index if exists public.leads_status_idx;
alter table public.leads drop column status;
alter table public.leads rename column temperature to status;
drop type public.lead_status;
alter type public.lead_temperature rename to lead_status;

create index leads_status_idx on public.leads (status, next_follow_up_on);

alter table public.leads rename column notes to details;
alter table public.leads rename constraint leads_notes_check to leads_details_check;

-- Open = not junk and not yet a student.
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
    'open_leads', (select count(*) from public.leads l
                   where l.status <> 'junk'
                     and not exists (select 1 from public.students s where s.lead_id = l.id)),
    'leads_due', (select count(*) from public.leads l
                  where l.status <> 'junk' and l.next_follow_up_on <= v_today
                    and not exists (select 1 from public.students s where s.lead_id = l.id)),
    'reviews_awaiting_scorecard', (select count(*) from public.reviews
                                   where status = 'scheduled' and scheduled_at < now()),
    'unpaid_reviewer_paise', (select coalesce(sum(amount_paise), 0) from public.reviewer_earnings where payout_id is null),
    'claims_pending', (select count(*) from public.expenses where status = 'pending'),
    'claims_to_reimburse_paise', (select coalesce(sum(amount_paise), 0) from public.expenses where status = 'approved'),
    'spent_month_paise', (select coalesce(sum(amount_paise), 0) from public.expenses
                          where status in ('paid', 'approved', 'reimbursed') and spent_on >= date_trunc('month', v_today)::date),
    'active_projects', (select count(*) from public.projects where status = 'active'),
    'leave_pending', (select count(*) from public.leave_requests where status = 'pending'),
    'tasks_overdue', (select count(*) from public.tasks t join public.projects p on p.id = t.project_id
                      where t.status <> 'done' and t.due_on < v_today and p.status = 'active'),
    'billing_due_paise', (select coalesce(sum(amount_paise), 0) from public.project_billing where status = 'due'),
    'project_income_month_paise', (select coalesce(sum(amount_paise), 0) from public.project_billing
                                   where status = 'received' and received_on >= date_trunc('month', v_today)::date)
  ) into v_result;

  return v_result;
end;
$$;
