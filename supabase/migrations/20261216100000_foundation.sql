-- =============================================================================
-- Foundation: extensions, enums, shared helpers, identity (profiles), settings,
-- and an append-only audit log.
-- =============================================================================

create extension if not exists citext with schema extensions;

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'reviewer', 'employee', 'student');
create type public.skill_level as enum ('beginner', 'intermediate', 'advanced');
create type public.payment_method as enum ('upi', 'bank_transfer', 'cash', 'other');

-- -----------------------------------------------------------------------------
-- Generic trigger: keep updated_at current
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Profiles: one row per auth user. Role is the single source of authorization.
-- -----------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null check (char_length(full_name) between 1 and 120),
  email       extensions.citext not null unique,
  phone       text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  role        public.app_role not null default 'student',
  is_active   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.profiles is 'Application identity for every auth user. Inactive profiles have no access.';
comment on column public.profiles.is_active is 'Only accounts provisioned by an admin are activated.';

create index profiles_role_idx on public.profiles (role) where is_active;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Authorization helpers. SECURITY DEFINER so policies can call them without
-- recursive RLS evaluation; search_path pinned to prevent hijacking.
-- -----------------------------------------------------------------------------
create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid() and p.is_active
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_app_role() = 'admin', false)
$$;

revoke execute on function public.current_app_role() from public, anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- -----------------------------------------------------------------------------
-- New auth user -> profile. Accounts start inactive unless an admin provisioned
-- them with a role in app_metadata (which end users cannot write).
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role;
begin
  begin
    v_role := (new.raw_app_meta_data ->> 'role')::public.app_role;
  exception when invalid_text_representation then
    v_role := null;
  end;

  insert into public.profiles (id, full_name, email, role, is_active)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(new.email, '@', 1)
    ),
    new.email,
    coalesce(v_role, 'student'),
    v_role is not null
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Keep profile email in sync when the auth email changes.
create or replace function public.handle_auth_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_auth_user_email_change();

-- -----------------------------------------------------------------------------
-- Company settings (singleton row)
-- -----------------------------------------------------------------------------
create table public.app_settings (
  id                            smallint primary key default 1 check (id = 1),
  company_name                  text not null default 'SBS',
  upi_vpa                       text check (upi_vpa is null or upi_vpa ~ '^[A-Za-z0-9._-]{2,255}@[A-Za-z][A-Za-z0-9.-]{1,64}$'),
  upi_payee_name                text check (upi_payee_name is null or char_length(upi_payee_name) <= 60),
  bank_details                  text check (bank_details is null or char_length(bank_details) <= 1000),
  default_orientation_fee_paise integer not null default 150000 check (default_orientation_fee_paise >= 0),
  default_reviewer_rate_paise   integer not null default 40000 check (default_reviewer_rate_paise >= 0),
  receipt_prefix                text not null default 'SBS' check (receipt_prefix ~ '^[A-Z0-9]{2,10}$'),
  updated_at                    timestamptz not null default now()
);

insert into public.app_settings (id) values (1);

create trigger app_settings_set_updated_at
  before update on public.app_settings
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Audit log (append-only; written only by trigger)
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  table_name  text not null,
  record_id   text not null,
  action      text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  actor_id    uuid,
  old_data    jsonb,
  new_data    jsonb,
  created_at  timestamptz not null default now()
);

create index audit_log_record_idx on public.audit_log (table_name, record_id, created_at desc);
create index audit_log_created_idx on public.audit_log (created_at desc);

create or replace function public.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_record jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  -- Skip no-op updates to keep the log meaningful.
  if tg_op = 'UPDATE' and to_jsonb(old) = to_jsonb(new) then
    return new;
  end if;

  insert into public.audit_log (table_name, record_id, action, actor_id, old_data, new_data)
  values (
    tg_table_name,
    coalesce(v_record ->> 'id', v_record ->> 'review_id', '?'),
    tg_op,
    auth.uid(),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;

create trigger profiles_audit
  after insert or update or delete on public.profiles
  for each row execute function public.write_audit_log();

create trigger app_settings_audit
  after update on public.app_settings
  for each row execute function public.write_audit_log();

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.audit_log enable row level security;

-- Profiles: users read themselves; admins read everyone. Further read access
-- (e.g. a student seeing their reviewer's name) is added in later migrations.
create policy profiles_select_self on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_select_admin on public.profiles
  for select to authenticated
  using ((select public.is_admin()));

-- Users may edit only their own contact details (column grants below);
-- role / activation changes go through admin RPCs.
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and (select public.current_app_role()) is not null)
  with check (id = (select auth.uid()));

revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

create policy app_settings_select on public.app_settings
  for select to authenticated
  using ((select public.current_app_role()) is not null);

create policy app_settings_update_admin on public.app_settings
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

revoke insert, delete on public.app_settings from anon, authenticated;

create policy audit_log_select_admin on public.audit_log
  for select to authenticated
  using ((select public.is_admin()));

revoke insert, update, delete on public.audit_log from anon, authenticated;

-- Nothing in this application is readable anonymously.
revoke all on all tables in schema public from anon;
