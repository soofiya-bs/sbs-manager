-- =============================================================================
-- Money: student payments (with receipts) and reviewer earnings / payouts.
-- All amounts are integer paise to avoid floating point errors.
-- =============================================================================

create type public.payment_status as enum ('pending', 'paid', 'cancelled', 'refunded');
create type public.payment_purpose as enum ('orientation', 'review', 'other');

create sequence public.receipt_number_seq as bigint start 1;

-- -----------------------------------------------------------------------------
-- Student payments
-- -----------------------------------------------------------------------------
create table public.payments (
  id              uuid primary key default gen_random_uuid(),
  receipt_number  text unique,
  student_id      uuid not null references public.students (id) on delete restrict,
  purpose         public.payment_purpose not null,
  orientation_id  uuid references public.orientations (id) on delete restrict,
  review_id       uuid references public.reviews (id) on delete restrict,
  description     text check (description is null or char_length(description) <= 300),
  amount_paise    integer not null check (amount_paise > 0 and amount_paise <= 100000000),
  status          public.payment_status not null default 'pending',
  method          public.payment_method,
  transaction_ref text check (transaction_ref is null or char_length(transaction_ref) <= 100),
  paid_at         timestamptz,
  notes           text check (notes is null or char_length(notes) <= 2000),
  recorded_by     uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint payments_purpose_link check (
    (purpose = 'orientation' and orientation_id is not null and review_id is null) or
    (purpose = 'review' and review_id is not null and orientation_id is null) or
    (purpose = 'other' and orientation_id is null and review_id is null and description is not null)
  ),
  constraint payments_paid_fields check (
    status not in ('paid', 'refunded') or (method is not null and paid_at is not null)
  )
);

create unique index payments_one_open_per_orientation
  on public.payments (orientation_id) where status in ('pending', 'paid');
create unique index payments_one_open_per_review
  on public.payments (review_id) where status in ('pending', 'paid');
create index payments_student_idx on public.payments (student_id, created_at desc);
create index payments_status_idx on public.payments (status, created_at desc);
create index payments_paid_at_idx on public.payments (paid_at) where status = 'paid';

create trigger payments_set_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

-- Guard state transitions and issue a receipt number exactly once.
create or replace function public.payments_before_write()
returns trigger
language plpgsql
security definer -- needs the receipt sequence, which API roles cannot touch
set search_path = ''
as $$
declare
  v_prefix text;
begin
  if tg_op = 'UPDATE' then
    if old.status in ('cancelled', 'refunded') and new.status is distinct from old.status then
      raise exception 'A % payment cannot change status.', old.status
        using errcode = 'P0001', hint = 'payment_final';
    end if;
    if old.status = 'paid' and new.status not in ('paid', 'refunded') then
      raise exception 'A paid payment can only be refunded.'
        using errcode = 'P0001', hint = 'payment_paid_locked';
    end if;
    if old.status = 'paid' and new.amount_paise <> old.amount_paise then
      raise exception 'The amount of a paid payment cannot change.'
        using errcode = 'P0001', hint = 'payment_paid_locked';
    end if;
    if old.receipt_number is not null and new.receipt_number is distinct from old.receipt_number then
      raise exception 'Receipt numbers are immutable.' using errcode = 'P0001';
    end if;
  end if;

  if new.status = 'paid' and new.receipt_number is null then
    select s.receipt_prefix into v_prefix from public.app_settings s where s.id = 1;
    new.receipt_number := coalesce(v_prefix, 'SBS') || '-'
      || to_char(coalesce(new.paid_at, now()) at time zone 'Asia/Kolkata', 'YYYY') || '-'
      || lpad(nextval('public.receipt_number_seq')::text, 6, '0');
  end if;
  return new;
end;
$$;

create trigger payments_before_write
  before insert or update on public.payments
  for each row execute function public.payments_before_write();

-- -----------------------------------------------------------------------------
-- Automation: orientations and reviews raise / adjust / cancel their charge.
-- SECURITY DEFINER because they run on behalf of whoever changed the session.
-- -----------------------------------------------------------------------------
create or replace function public.sync_orientation_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.fee_paise > 0 then
      insert into public.payments (student_id, purpose, orientation_id, amount_paise, recorded_by)
      values (new.student_id, 'orientation', new.id, new.fee_paise, auth.uid());
    end if;
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then
    update public.payments set status = 'cancelled'
    where orientation_id = new.id and status = 'pending';
  elsif new.fee_paise <> old.fee_paise then
    update public.payments set amount_paise = new.fee_paise
    where orientation_id = new.id and status = 'pending' and new.fee_paise > 0;
  end if;
  return new;
end;
$$;

create trigger orientations_sync_payment
  after insert or update of status, fee_paise on public.orientations
  for each row execute function public.sync_orientation_payment();

create or replace function public.sync_review_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid;
begin
  if tg_op = 'INSERT' then
    if new.price_paise > 0 then
      select e.student_id into v_student from public.enrollments e where e.id = new.enrollment_id;
      insert into public.payments (student_id, purpose, review_id, amount_paise, recorded_by)
      values (v_student, 'review', new.id, new.price_paise, auth.uid());
    end if;
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then
    update public.payments set status = 'cancelled'
    where review_id = new.id and status = 'pending';
  elsif new.price_paise <> old.price_paise then
    update public.payments set amount_paise = new.price_paise
    where review_id = new.id and status = 'pending' and new.price_paise > 0;
  end if;
  return new;
end;
$$;

create trigger reviews_sync_payment
  after insert or update of status, price_paise on public.reviews
  for each row execute function public.sync_review_payment();

-- -----------------------------------------------------------------------------
-- Reviewer earnings (accrued per completed review) and payouts
-- -----------------------------------------------------------------------------
create table public.reviewer_payouts (
  id           uuid primary key default gen_random_uuid(),
  reviewer_id  uuid not null references public.reviewers (profile_id) on delete restrict,
  amount_paise integer not null check (amount_paise > 0),
  method       public.payment_method not null,
  reference    text check (reference is null or char_length(reference) <= 100),
  paid_on      date not null default current_date,
  notes        text check (notes is null or char_length(notes) <= 2000),
  recorded_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now()
);

create index reviewer_payouts_reviewer_idx on public.reviewer_payouts (reviewer_id, paid_on desc);

create table public.reviewer_earnings (
  id           uuid primary key default gen_random_uuid(),
  review_id    uuid not null unique references public.reviews (id) on delete restrict,
  reviewer_id  uuid not null references public.reviewers (profile_id) on delete restrict,
  minutes      integer not null check (minutes > 0),
  rate_paise   integer not null check (rate_paise >= 0),
  amount_paise integer generated always as (round(minutes * rate_paise / 60.0)::integer) stored,
  payout_id    uuid references public.reviewer_payouts (id) on delete restrict,
  created_at   timestamptz not null default now()
);

create index reviewer_earnings_unpaid_idx on public.reviewer_earnings (reviewer_id) where payout_id is null;

-- On completion: accrue the reviewer's earning (rate snapshotted), advance the
-- roadmap, and mark the module as completed or to be repeated.
create or replace function public.on_review_completed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rate integer;
  v_external boolean;
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    select r.hourly_rate_paise, r.is_external into v_rate, v_external
    from public.reviewers r where r.profile_id = new.reviewer_id;

    if v_external and v_rate > 0 then
      insert into public.reviewer_earnings (review_id, reviewer_id, minutes, rate_paise)
      values (new.id, new.reviewer_id, new.duration_minutes, v_rate)
      on conflict (review_id) do nothing;
    end if;

    if new.module_id is not null then
      update public.roadmap_modules
      set status = case when new.outcome = 'pass' then 'completed'::public.module_status
                        else 'repeat'::public.module_status end
      where id = new.module_id;
    end if;

    if new.outcome = 'pass' then
      update public.enrollments
      set current_week = greatest(current_week, least(new.week_number + 1, 104))
      where id = new.enrollment_id;
    end if;
  end if;
  return new;
end;
$$;

create trigger reviews_on_completed
  after update of status on public.reviews
  for each row execute function public.on_review_completed();

-- -----------------------------------------------------------------------------
-- Audit
-- -----------------------------------------------------------------------------
create trigger payments_audit after insert or update or delete on public.payments
  for each row execute function public.write_audit_log();
create trigger reviewer_payouts_audit after insert or update or delete on public.reviewer_payouts
  for each row execute function public.write_audit_log();
create trigger reviewer_earnings_audit after insert or update or delete on public.reviewer_earnings
  for each row execute function public.write_audit_log();
