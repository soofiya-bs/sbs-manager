-- =============================================================================
-- Consultations: scheduled meetings with a client or a prospect (online, by
-- phone or in person). Together with client visits they form "Appointments".
--
-- A consultation names either an existing client or a contact (a prospect
-- who is not a client yet). Employees see and manage only the consultations
-- they host, and only for clients of their projects; admins see everything.
-- Every rule is enforced here, not in the UI.
-- =============================================================================

create type public.consultation_mode as enum ('online', 'phone', 'in_person');
create type public.consultation_status as enum ('scheduled', 'completed', 'cancelled', 'no_show');

create table public.consultations (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid references public.clients (id) on delete restrict,
  project_id        uuid references public.projects (id) on delete set null,
  contact_name      text check (contact_name is null or char_length(contact_name) between 1 and 120),
  contact_phone     text check (contact_phone is null or contact_phone ~ '^\+?[0-9 ()-]{7,20}$'),
  contact_email     text check (contact_email is null or (char_length(contact_email) <= 254 and contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  host_id           uuid not null references public.profiles (id) on delete restrict default auth.uid(),
  scheduled_at      timestamptz not null,
  duration_minutes  smallint not null default 60 check (duration_minutes between 15 and 480),
  mode              public.consultation_mode not null default 'online',
  meeting_link      text check (meeting_link is null or (char_length(meeting_link) <= 500 and meeting_link ~ '^https://')),
  location          text check (location is null or char_length(location) <= 200),
  topic             text not null check (char_length(topic) between 1 and 300),
  status            public.consultation_status not null default 'scheduled',
  notes             text check (notes is null or char_length(notes) <= 4000),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint consultations_with_someone check (client_id is not null or contact_name is not null),
  constraint consultations_project_needs_client check (project_id is null or client_id is not null)
);

comment on table public.consultations is
  'Scheduled meetings with a client or prospect. Employees manage only the ones they host.';

create index consultations_schedule_idx on public.consultations (scheduled_at desc);
create index consultations_host_idx on public.consultations (host_id, scheduled_at desc);
create index consultations_client_idx on public.consultations (client_id, scheduled_at desc) where client_id is not null;
create index consultations_project_idx on public.consultations (project_id) where project_id is not null;
create index consultations_upcoming_idx on public.consultations (scheduled_at) where status = 'scheduled';

create trigger consultations_set_updated_at before update on public.consultations
  for each row execute function public.set_updated_at();

create trigger consultations_audit after insert or update or delete on public.consultations
  for each row execute function public.write_audit_log();

-- Employees host their own; the project must belong to the client.
create or replace function public.consultations_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_admin() then
    if tg_op <> 'INSERT' and old.host_id <> auth.uid() then
      raise exception 'You can only change consultations you host.' using errcode = '42501';
    end if;
    if tg_op = 'DELETE' then
      return old;
    end if;
    new.host_id := auth.uid();
    if new.client_id is not null and not public.can_see_client(new.client_id) then
      raise exception 'You can only book consultations with clients of your projects.' using errcode = '42501';
    end if;
  elsif tg_op = 'DELETE' then
    return old;
  elsif not exists (select 1 from public.profiles where id = new.host_id and role in ('admin', 'employee')) then
    raise exception 'Consultations are hosted by admins or employees.' using errcode = 'P0001';
  end if;

  if new.project_id is not null and not exists (
    select 1 from public.projects where id = new.project_id and client_id = new.client_id
  ) then
    raise exception 'That project belongs to another client.' using errcode = 'P0001';
  end if;
  if new.mode <> 'online' then
    new.meeting_link := null;
  end if;
  if new.mode <> 'in_person' then
    new.location := null;
  end if;
  return new;
end;
$$;

create trigger consultations_before_write before insert or update or delete on public.consultations
  for each row execute function public.consultations_before_write();

revoke execute on function public.consultations_before_write() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.consultations enable row level security;
revoke all on public.consultations from anon;

create policy consultations_admin_all on public.consultations
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy consultations_select_own on public.consultations
  for select to authenticated using (host_id = (select auth.uid()));
create policy consultations_insert_own on public.consultations
  for insert to authenticated
  with check (host_id = (select auth.uid()) and (select public.current_app_role()) = 'employee');
create policy consultations_update_own on public.consultations
  for update to authenticated
  using (host_id = (select auth.uid()) and (select public.current_app_role()) = 'employee')
  with check (host_id = (select auth.uid()));
create policy consultations_delete_own on public.consultations
  for delete to authenticated
  using (host_id = (select auth.uid()) and (select public.current_app_role()) = 'employee');
