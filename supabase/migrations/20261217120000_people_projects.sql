-- =============================================================================
-- Phase 3: People & projects.
--
--   * employees        — HR details for profiles with the employee role
--                        (freelancer / part-time / full-time, pay, UPI).
--   * work_logs        — daily hours + what was done (remote stand-up).
--   * leave_requests   — pending -> approved | rejected ; pending/approved -> cancelled
--   * clients          — the companies and people SBS builds for.
--   * projects         — web / software / AI apps / custom agents, with members.
--   * milestones       — delivery checkpoints of a project.
--   * tasks            — the Kanban board (todo -> in_progress -> review -> done).
--   * project_billing  — what the client owes and pays, per milestone. Admin only:
--                        freelancers on a project never see its money.
--   * client_visits    — the only in-person work; travel claims can link to one.
--
-- Employees see only the projects they are members of, and only their own
-- HR record, logs, leave and visits. Every rule is enforced here, not in the UI.
-- =============================================================================

create type public.employment_type as enum ('freelancer', 'part_time', 'full_time');
create type public.pay_type as enum ('hourly', 'monthly', 'per_project');
create type public.project_service as enum
  ('web_development', 'software_development', 'ai_application', 'custom_agent', 'other');
create type public.project_status as enum ('proposed', 'active', 'on_hold', 'completed', 'cancelled');
create type public.milestone_status as enum ('planned', 'in_progress', 'completed');
create type public.task_status as enum ('todo', 'in_progress', 'review', 'done');
create type public.task_priority as enum ('low', 'medium', 'high', 'urgent');
create type public.leave_type as enum ('casual', 'sick', 'unpaid', 'other');
create type public.leave_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create type public.billing_status as enum ('due', 'received', 'cancelled');

-- -----------------------------------------------------------------------------
-- Employees
-- -----------------------------------------------------------------------------
create table public.employees (
  profile_id       uuid primary key references public.profiles (id) on delete cascade,
  employment_type  public.employment_type not null default 'freelancer',
  designation      text check (designation is null or char_length(designation) <= 80),
  skills           text[] not null default '{}' check (cardinality(skills) <= 30),
  location         text check (location is null or char_length(location) <= 120),
  joined_on        date check (joined_on is null or joined_on >= date '2015-01-01'),
  pay_type         public.pay_type,
  pay_rate_paise   integer check (pay_rate_paise is null or (pay_rate_paise > 0 and pay_rate_paise <= 100000000)),
  upi_id           text check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,255}@[A-Za-z][A-Za-z0-9.-]{1,64}$'),
  notes            text check (notes is null or char_length(notes) <= 2000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint employees_pay_complete check ((pay_type is null) = (pay_rate_paise is null))
);
comment on table public.employees is 'HR details for employee profiles. Pay is visible only to admins and the employee.';

-- -----------------------------------------------------------------------------
-- Clients & projects
-- -----------------------------------------------------------------------------
create table public.clients (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 120),
  company     text check (company is null or char_length(company) <= 120),
  email       text check (email is null or (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  phone       text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  city        text check (city is null or char_length(city) <= 80),
  notes       text check (notes is null or char_length(notes) <= 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.projects (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid references public.clients (id) on delete restrict,
  name          text not null check (char_length(name) between 1 and 120),
  service       public.project_service not null,
  status        public.project_status not null default 'active',
  description   text check (description is null or char_length(description) <= 4000),
  start_on      date,
  due_on        date,
  completed_on  date,
  created_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint projects_dates check (due_on is null or start_on is null or due_on >= start_on),
  constraint projects_completed check ((status = 'completed') = (completed_on is not null))
);
comment on column public.projects.client_id is 'Null for internal SBS projects.';

create table public.project_members (
  project_id   uuid not null references public.projects (id) on delete cascade,
  employee_id  uuid not null references public.profiles (id) on delete cascade,
  role         text check (role is null or char_length(role) <= 60),
  added_at     timestamptz not null default now(),
  primary key (project_id, employee_id)
);

create table public.milestones (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 120),
  description   text check (description is null or char_length(description) <= 2000),
  due_on        date,
  status        public.milestone_status not null default 'planned',
  completed_on  date,
  sort_order    integer not null default 100,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint milestones_completed check ((status = 'completed') = (completed_on is not null))
);

create table public.tasks (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects (id) on delete cascade,
  milestone_id  uuid references public.milestones (id) on delete set null,
  title         text not null check (char_length(title) between 1 and 160),
  description   text check (description is null or char_length(description) <= 4000),
  status        public.task_status not null default 'todo',
  priority      public.task_priority not null default 'medium',
  assignee_id   uuid references public.profiles (id) on delete set null,
  due_on        date,
  position      double precision not null default 0,
  completed_at  timestamptz,
  created_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint tasks_completed check ((status = 'done') = (completed_at is not null))
);

create table public.project_billing (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references public.projects (id) on delete restrict,
  milestone_id    uuid references public.milestones (id) on delete set null,
  title           text not null check (char_length(title) between 1 and 120),
  amount_paise    integer not null check (amount_paise > 0 and amount_paise <= 1000000000),
  due_on          date,
  status          public.billing_status not null default 'due',
  received_on     date,
  payment_method  public.payment_method,
  reference       text check (reference is null or char_length(reference) <= 100),
  notes           text check (notes is null or char_length(notes) <= 1000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint project_billing_received check ((status = 'received') = (received_on is not null))
);
comment on table public.project_billing is 'Amounts billed to and received from clients. Admin only.';

-- -----------------------------------------------------------------------------
-- Work logs, leave, client visits
-- -----------------------------------------------------------------------------
create table public.work_logs (
  id           uuid primary key default gen_random_uuid(),
  employee_id  uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  project_id   uuid references public.projects (id) on delete set null,
  work_date    date not null,
  minutes      integer not null check (minutes between 5 and 960),
  summary      text not null check (char_length(summary) between 1 and 2000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.leave_requests (
  id           uuid primary key default gen_random_uuid(),
  employee_id  uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  leave_type   public.leave_type not null,
  start_on     date not null,
  end_on       date not null,
  reason       text check (reason is null or char_length(reason) <= 1000),
  status       public.leave_status not null default 'pending',
  review_note  text check (review_note is null or char_length(review_note) <= 1000),
  reviewed_by  uuid references public.profiles (id) on delete set null,
  reviewed_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint leave_dates check (end_on >= start_on and end_on - start_on < 90),
  constraint leave_rejected_note check (status <> 'rejected' or review_note is not null)
);

create table public.client_visits (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references public.clients (id) on delete restrict,
  project_id   uuid references public.projects (id) on delete set null,
  employee_id  uuid not null references public.profiles (id) on delete restrict default auth.uid(),
  visited_on   date not null,
  location     text not null check (char_length(location) between 1 and 200),
  purpose      text not null check (char_length(purpose) between 1 and 300),
  outcome      text check (outcome is null or char_length(outcome) <= 4000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- A travel claim (or company expense) can point at the visit it paid for.
alter table public.expenses
  add column client_visit_id uuid references public.client_visits (id) on delete set null;

-- -----------------------------------------------------------------------------
-- Indexes (every foreign key, plus the common list filters)
-- -----------------------------------------------------------------------------
create index projects_client_idx on public.projects (client_id);
create index projects_status_idx on public.projects (status, due_on);
create index projects_created_by_idx on public.projects (created_by);
create index projects_name_trgm_idx on public.projects using gin (name extensions.gin_trgm_ops);
create index clients_name_trgm_idx on public.clients using gin (name extensions.gin_trgm_ops);
create index project_members_employee_idx on public.project_members (employee_id);
create index milestones_project_idx on public.milestones (project_id, sort_order);
create index tasks_project_board_idx on public.tasks (project_id, status, position);
create index tasks_assignee_idx on public.tasks (assignee_id, status) where status <> 'done';
create index tasks_milestone_idx on public.tasks (milestone_id);
create index tasks_created_by_idx on public.tasks (created_by);
create index project_billing_project_idx on public.project_billing (project_id);
create index project_billing_milestone_idx on public.project_billing (milestone_id);
create index project_billing_received_idx on public.project_billing (received_on) where status = 'received';
create index work_logs_employee_date_idx on public.work_logs (employee_id, work_date desc);
create index work_logs_project_idx on public.work_logs (project_id);
create index work_logs_date_idx on public.work_logs (work_date desc);
create index leave_requests_employee_idx on public.leave_requests (employee_id, start_on desc);
create index leave_requests_status_idx on public.leave_requests (status, start_on);
create index leave_requests_reviewed_by_idx on public.leave_requests (reviewed_by);
create index client_visits_client_idx on public.client_visits (client_id, visited_on desc);
create index client_visits_project_idx on public.client_visits (project_id);
create index client_visits_employee_idx on public.client_visits (employee_id, visited_on desc);
create index expenses_client_visit_idx on public.expenses (client_visit_id);

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
create or replace function public.is_project_member(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.project_members m
    where m.project_id = p_project_id and m.employee_id = auth.uid()
  );
$$;

create or replace function public.shares_project_with(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.project_members mine
    join public.project_members theirs on theirs.project_id = mine.project_id
    where mine.employee_id = auth.uid() and theirs.employee_id = p_profile_id
  );
$$;

create or replace function public.can_see_client(p_client_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects p
    join public.project_members m on m.project_id = p.id
    where p.client_id = p_client_id and m.employee_id = auth.uid()
  );
$$;

revoke execute on function public.is_project_member(uuid) from public, anon;
revoke execute on function public.shares_project_with(uuid) from public, anon;
revoke execute on function public.can_see_client(uuid) from public, anon;
grant execute on function public.is_project_member(uuid) to authenticated;
grant execute on function public.shares_project_with(uuid) to authenticated;
grant execute on function public.can_see_client(uuid) to authenticated;

create or replace function public.ist_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Kolkata')::date;
$$;

-- -----------------------------------------------------------------------------
-- Business-rule triggers
-- -----------------------------------------------------------------------------
create trigger employees_set_updated_at before update on public.employees
  for each row execute function public.set_updated_at();
create trigger clients_set_updated_at before update on public.clients
  for each row execute function public.set_updated_at();
create trigger projects_set_updated_at before update on public.projects
  for each row execute function public.set_updated_at();
create trigger milestones_set_updated_at before update on public.milestones
  for each row execute function public.set_updated_at();
create trigger tasks_set_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();
create trigger project_billing_set_updated_at before update on public.project_billing
  for each row execute function public.set_updated_at();
create trigger work_logs_set_updated_at before update on public.work_logs
  for each row execute function public.set_updated_at();
create trigger leave_requests_set_updated_at before update on public.leave_requests
  for each row execute function public.set_updated_at();
create trigger client_visits_set_updated_at before update on public.client_visits
  for each row execute function public.set_updated_at();

-- Only employee profiles get an HR record or join projects.
create or replace function public.require_employee_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_profile uuid;
begin
  if tg_table_name = 'employees' then
    v_profile := new.profile_id;
  else
    v_profile := new.employee_id;
  end if;
  if not exists (select 1 from public.profiles where id = v_profile and role = 'employee') then
    raise exception 'Only team members with the employee role can be added.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger employees_require_employee before insert or update of profile_id on public.employees
  for each row execute function public.require_employee_profile();
create trigger project_members_require_employee before insert or update of employee_id on public.project_members
  for each row execute function public.require_employee_profile();

-- Projects: completion date follows the status.
create or replace function public.projects_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'completed' and new.completed_on is null then
    new.completed_on := public.ist_today();
  elsif new.status <> 'completed' then
    new.completed_on := null;
  end if;
  return new;
end;
$$;

create trigger projects_before_write before insert or update on public.projects
  for each row execute function public.projects_before_write();

create or replace function public.milestones_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.project_id <> old.project_id then
    raise exception 'A milestone cannot move to another project.' using errcode = 'P0001';
  end if;
  if new.status = 'completed' and new.completed_on is null then
    new.completed_on := public.ist_today();
  elsif new.status <> 'completed' then
    new.completed_on := null;
  end if;
  return new;
end;
$$;

create trigger milestones_before_write before insert or update on public.milestones
  for each row execute function public.milestones_before_write();

-- Tasks: members work the board; references must stay inside the project.
create or replace function public.tasks_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_admin boolean := public.is_admin();
begin
  if tg_op = 'INSERT' then
    if not v_admin then
      new.created_by := auth.uid();
    end if;
  else
    if new.project_id <> old.project_id then
      raise exception 'A task cannot move to another project.' using errcode = 'P0001';
    end if;
    if not v_admin and new.created_by is distinct from old.created_by then
      raise exception 'The task author cannot be changed.' using errcode = '42501';
    end if;
  end if;

  if new.milestone_id is not null and not exists (
    select 1 from public.milestones where id = new.milestone_id and project_id = new.project_id
  ) then
    raise exception 'That milestone belongs to another project.' using errcode = 'P0001';
  end if;
  if new.assignee_id is not null and not exists (
    select 1 from public.project_members where project_id = new.project_id and employee_id = new.assignee_id
  ) then
    raise exception 'Tasks can only be assigned to members of the project.' using errcode = 'P0001';
  end if;

  if new.status = 'done' and new.completed_at is null then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create trigger tasks_before_write before insert or update on public.tasks
  for each row execute function public.tasks_before_write();

-- Billing: a milestone must belong to the same project; received lines are locked.
create or replace function public.project_billing_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'received' then
      raise exception 'A received payment cannot be deleted. Cancel it instead.' using errcode = 'P0001';
    end if;
    return old;
  end if;
  if new.milestone_id is not null and not exists (
    select 1 from public.milestones where id = new.milestone_id and project_id = new.project_id
  ) then
    raise exception 'That milestone belongs to another project.' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' then
    if new.project_id <> old.project_id then
      raise exception 'A billing line cannot move to another project.' using errcode = 'P0001';
    end if;
    if old.status = 'received' and new.status = 'received'
       and (new.amount_paise <> old.amount_paise or new.received_on <> old.received_on) then
      raise exception 'The amount and date of a received payment are locked.' using errcode = 'P0001';
    end if;
  end if;
  if new.status = 'received' then
    if new.received_on > public.ist_today() then
      raise exception 'A payment cannot be received in the future.' using errcode = 'P0001';
    end if;
  else
    new.received_on := null;
  end if;
  return new;
end;
$$;

create trigger project_billing_before_write before insert or update or delete on public.project_billing
  for each row execute function public.project_billing_before_write();

-- Work logs: employees log their own time on their own projects, recently.
create or replace function public.work_logs_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_today date := public.ist_today();
begin
  if public.is_admin() then
    if tg_op = 'DELETE' then
      return old;
    end if;
    if new.work_date > v_today then
      raise exception 'Work cannot be logged for a future date.' using errcode = 'P0001';
    end if;
    return new;
  end if;

  if tg_op <> 'INSERT' and old.work_date < v_today - 7 then
    raise exception 'Logs older than 7 days are locked. Ask an admin to change them.' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;

  new.employee_id := auth.uid();
  if new.work_date > v_today then
    raise exception 'Work cannot be logged for a future date.' using errcode = 'P0001';
  end if;
  if new.work_date < v_today - 7 then
    raise exception 'You can log work for the last 7 days only.' using errcode = 'P0001';
  end if;
  if new.project_id is not null and not public.is_project_member(new.project_id) then
    raise exception 'You can only log time on your own projects.' using errcode = '42501';
  end if;
  if (select coalesce(sum(minutes), 0) from public.work_logs
      where employee_id = new.employee_id and work_date = new.work_date and id <> new.id) + new.minutes > 960 then
    raise exception 'That would be more than 16 hours on one day.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger work_logs_before_write before insert or update or delete on public.work_logs
  for each row execute function public.work_logs_before_write();

-- Leave: employees request and cancel; admins approve or reject.
create or replace function public.leave_requests_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_admin boolean := public.is_admin();
begin
  if tg_op = 'DELETE' then
    if not v_admin then
      raise exception 'Cancel the request instead of deleting it.' using errcode = '42501';
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    if not v_admin then
      new.employee_id := auth.uid();
      if new.start_on < public.ist_today() - 30 then
        raise exception 'Leave can be recorded at most 30 days in the past.' using errcode = 'P0001';
      end if;
    end if;
    new.status := 'pending';
    new.review_note := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
  else
    if new.employee_id <> old.employee_id then
      raise exception 'A leave request cannot change hands.' using errcode = 'P0001';
    end if;
    if not v_admin then
      -- The only thing an employee can do to their request is cancel it, or
      -- edit it while it is still pending.
      if old.status = 'pending' and new.status = 'pending' then
        new.review_note := old.review_note;
        new.reviewed_by := old.reviewed_by;
        new.reviewed_at := old.reviewed_at;
      elsif old.status in ('pending', 'approved') and new.status = 'cancelled' then
        if old.status = 'approved' and old.start_on <= public.ist_today() then
          raise exception 'Leave that has started can only be cancelled by an admin.' using errcode = 'P0001';
        end if;
        new.leave_type := old.leave_type;
        new.start_on := old.start_on;
        new.end_on := old.end_on;
        new.reason := old.reason;
        new.review_note := old.review_note;
        new.reviewed_by := old.reviewed_by;
        new.reviewed_at := old.reviewed_at;
      else
        raise exception 'Only an admin can review leave.' using errcode = '42501';
      end if;
    elsif new.status is distinct from old.status then
      if not ((old.status = 'pending' and new.status in ('approved', 'rejected', 'cancelled'))
              or (old.status = 'approved' and new.status = 'cancelled')) then
        raise exception 'Leave cannot go from % to %.', old.status, new.status using errcode = 'P0001';
      end if;
      if new.status in ('approved', 'rejected') then
        new.reviewed_by := auth.uid();
        new.reviewed_at := now();
      end if;
    elsif old.status <> 'pending' and (new.start_on <> old.start_on or new.end_on <> old.end_on) then
      raise exception 'Dates of reviewed leave are locked.' using errcode = 'P0001';
    end if;
  end if;

  if new.status in ('pending', 'approved') and exists (
    select 1 from public.leave_requests l
    where l.employee_id = new.employee_id and l.id <> new.id
      and l.status in ('pending', 'approved')
      and daterange(l.start_on, l.end_on, '[]') && daterange(new.start_on, new.end_on, '[]')
  ) then
    raise exception 'These dates overlap another leave request.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger leave_requests_before_write before insert or update or delete on public.leave_requests
  for each row execute function public.leave_requests_before_write();

-- Visits: employees record their own; project must belong to the client.
create or replace function public.client_visits_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_admin() then
    if tg_op <> 'INSERT' and old.employee_id <> auth.uid() then
      raise exception 'You can only change your own visits.' using errcode = '42501';
    end if;
    if tg_op = 'DELETE' then
      return old;
    end if;
    new.employee_id := auth.uid();
    if not public.can_see_client(new.client_id) then
      raise exception 'You can only record visits to clients of your projects.' using errcode = '42501';
    end if;
  elsif tg_op = 'DELETE' then
    return old;
  elsif not exists (select 1 from public.profiles where id = new.employee_id and role in ('admin', 'employee')) then
    raise exception 'Visits are made by admins or employees.' using errcode = 'P0001';
  end if;

  if new.visited_on > public.ist_today() then
    raise exception 'A visit cannot be recorded for a future date.' using errcode = 'P0001';
  end if;
  if new.project_id is not null and not exists (
    select 1 from public.projects where id = new.project_id and client_id = new.client_id
  ) then
    raise exception 'That project belongs to another client.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger client_visits_before_write before insert or update or delete on public.client_visits
  for each row execute function public.client_visits_before_write();

-- Expenses: a claim can only be linked to the claimant's own visit.
create or replace function public.expenses_check_visit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.client_visit_id is not null and new.claimant_id is not null and not exists (
    select 1 from public.client_visits where id = new.client_visit_id and employee_id = new.claimant_id
  ) then
    raise exception 'A claim can only be linked to your own client visit.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Runs after expenses_before_write (alphabetical order) has fixed the claimant.
create trigger expenses_zz_check_visit before insert or update of client_visit_id, claimant_id on public.expenses
  for each row execute function public.expenses_check_visit();

revoke execute on function public.require_employee_profile() from public, anon, authenticated;
revoke execute on function public.projects_before_write() from public, anon, authenticated;
revoke execute on function public.milestones_before_write() from public, anon, authenticated;
revoke execute on function public.tasks_before_write() from public, anon, authenticated;
revoke execute on function public.project_billing_before_write() from public, anon, authenticated;
revoke execute on function public.work_logs_before_write() from public, anon, authenticated;
revoke execute on function public.leave_requests_before_write() from public, anon, authenticated;
revoke execute on function public.client_visits_before_write() from public, anon, authenticated;
revoke execute on function public.expenses_check_visit() from public, anon, authenticated;

-- Audit trail
do $$
declare
  t text;
begin
  foreach t in array array[
    'employees', 'clients', 'projects', 'project_members', 'milestones', 'tasks',
    'project_billing', 'work_logs', 'leave_requests', 'client_visits'
  ] loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.write_audit_log()',
      t || '_audit', t
    );
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.employees enable row level security;
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.milestones enable row level security;
alter table public.tasks enable row level security;
alter table public.project_billing enable row level security;
alter table public.work_logs enable row level security;
alter table public.leave_requests enable row level security;
alter table public.client_visits enable row level security;

revoke all on public.employees, public.clients, public.projects, public.project_members, public.milestones,
  public.tasks, public.project_billing, public.work_logs, public.leave_requests, public.client_visits from anon;

do $$
declare
  t text;
begin
  foreach t in array array[
    'employees', 'clients', 'projects', 'project_members', 'milestones', 'tasks',
    'project_billing', 'work_logs', 'leave_requests', 'client_visits'
  ] loop
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',
      t || '_admin_all', t
    );
  end loop;
end;
$$;

-- Employees: own HR record (read only).
create policy employees_select_self on public.employees
  for select to authenticated
  using (profile_id = (select auth.uid()));

-- Projects and everything on them: members only.
create policy projects_select_member on public.projects
  for select to authenticated
  using ((select public.is_project_member(id)));
create policy project_members_select_member on public.project_members
  for select to authenticated
  using ((select public.is_project_member(project_id)));
create policy milestones_select_member on public.milestones
  for select to authenticated
  using ((select public.is_project_member(project_id)));
create policy clients_select_member on public.clients
  for select to authenticated
  using ((select public.can_see_client(id)));

create policy tasks_select_member on public.tasks
  for select to authenticated
  using ((select public.is_project_member(project_id)));
create policy tasks_insert_member on public.tasks
  for insert to authenticated
  with check ((select public.current_app_role()) = 'employee' and (select public.is_project_member(project_id)));
create policy tasks_update_member on public.tasks
  for update to authenticated
  using ((select public.current_app_role()) = 'employee' and (select public.is_project_member(project_id)))
  with check ((select public.is_project_member(project_id)));
create policy tasks_delete_author on public.tasks
  for delete to authenticated
  using (created_by = (select auth.uid()) and (select public.is_project_member(project_id)));

-- Work logs, leave and visits: one's own.
create policy work_logs_select_own on public.work_logs
  for select to authenticated using (employee_id = (select auth.uid()));
create policy work_logs_insert_own on public.work_logs
  for insert to authenticated
  with check (employee_id = (select auth.uid()) and (select public.current_app_role()) = 'employee');
create policy work_logs_update_own on public.work_logs
  for update to authenticated
  using (employee_id = (select auth.uid()) and (select public.current_app_role()) = 'employee')
  with check (employee_id = (select auth.uid()));
create policy work_logs_delete_own on public.work_logs
  for delete to authenticated
  using (employee_id = (select auth.uid()) and (select public.current_app_role()) = 'employee');

create policy leave_requests_select_own on public.leave_requests
  for select to authenticated using (employee_id = (select auth.uid()));
create policy leave_requests_insert_own on public.leave_requests
  for insert to authenticated
  with check (employee_id = (select auth.uid()) and (select public.current_app_role()) = 'employee');
create policy leave_requests_update_own on public.leave_requests
  for update to authenticated
  using (employee_id = (select auth.uid()) and (select public.current_app_role()) = 'employee')
  with check (employee_id = (select auth.uid()));

create policy client_visits_select_own on public.client_visits
  for select to authenticated using (employee_id = (select auth.uid()));
create policy client_visits_insert_own on public.client_visits
  for insert to authenticated
  with check (employee_id = (select auth.uid()) and (select public.current_app_role()) = 'employee');
create policy client_visits_update_own on public.client_visits
  for update to authenticated
  using (employee_id = (select auth.uid()) and (select public.current_app_role()) = 'employee')
  with check (employee_id = (select auth.uid()));
create policy client_visits_delete_own on public.client_visits
  for delete to authenticated
  using (employee_id = (select auth.uid()) and (select public.current_app_role()) = 'employee');

-- Teammates' names (and admins', who create tasks) are visible to employees.
create policy profiles_select_teammates on public.profiles
  for select to authenticated
  using (
    (select public.current_app_role()) = 'employee'
    and (role = 'admin' or (select public.shares_project_with(id)))
  );

-- project_billing has only the admin policy: freelancers never see money.

-- -----------------------------------------------------------------------------
-- Reporting: project payments count as income.
-- -----------------------------------------------------------------------------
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
    union all
    select 'projects', b.received_on, b.amount_paise
    from public.project_billing b
    where b.status = 'received' and b.received_on between p_from and p_to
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

-- Team pay is a company expense like any other.
insert into public.expense_categories (id, name, sort_order) values ('team_pay', 'Team pay & salaries', 5)
on conflict (id) do nothing;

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
