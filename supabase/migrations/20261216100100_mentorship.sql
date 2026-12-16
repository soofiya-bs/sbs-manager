-- =============================================================================
-- Mentorship domain: tracks, reviewers, leads, students, enrollments,
-- orientations, roadmap modules, reviews and scorecards.
-- =============================================================================

create type public.lead_status as enum ('new', 'contacted', 'orientation_booked', 'converted', 'lost');
create type public.student_status as enum ('orientation_pending', 'active', 'paused', 'completed', 'dropped');
create type public.enrollment_status as enum ('active', 'switched', 'completed', 'dropped');
create type public.session_status as enum ('scheduled', 'completed', 'cancelled', 'no_show');
create type public.module_status as enum ('not_started', 'in_progress', 'completed', 'repeat');
create type public.review_outcome as enum ('pass', 'repeat');

-- -----------------------------------------------------------------------------
-- Tracks (catalogue). allows_freshers=false blocks fresher enrollment.
-- -----------------------------------------------------------------------------
create table public.tracks (
  id              text primary key check (id ~ '^[a-z][a-z0-9_]{1,40}$'),
  name            text not null unique check (char_length(name) between 2 and 80),
  description     text check (description is null or char_length(description) <= 2000),
  allows_freshers boolean not null default true,
  is_active       boolean not null default true,
  sort_order      smallint not null default 0,
  created_at      timestamptz not null default now()
);

insert into public.tracks (id, name, description, allows_freshers, sort_order) values
  ('agentic_ai', 'Agentic AI', 'Designing and building autonomous, tool-using AI agents.', true, 1),
  ('applied_ai', 'Applied AI', 'Applying machine learning and AI to real-world problems.', true, 2),
  ('gen_ai',     'Gen AI',     'Generative AI systems. Not offered to freshers.',          false, 3);

-- -----------------------------------------------------------------------------
-- Reviewers: internal (e.g. the founder) or external, with an hourly rate.
-- -----------------------------------------------------------------------------
create table public.reviewers (
  profile_id        uuid primary key references public.profiles (id) on delete restrict,
  is_external       boolean not null default true,
  hourly_rate_paise integer not null check (hourly_rate_paise >= 0),
  expertise         text[] not null default '{}',
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create trigger reviewers_set_updated_at
  before update on public.reviewers
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Leads (pre-sales pipeline)
-- -----------------------------------------------------------------------------
create table public.leads (
  id                uuid primary key default gen_random_uuid(),
  full_name         text not null check (char_length(full_name) between 1 and 120),
  email             extensions.citext check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone             text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  source            text check (source is null or char_length(source) <= 80),
  interested_track  text references public.tracks (id) on update cascade,
  status            public.lead_status not null default 'new',
  next_follow_up_on date,
  notes             text check (notes is null or char_length(notes) <= 5000),
  created_by        uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint leads_contact_required check (email is not null or phone is not null)
);

create index leads_status_idx on public.leads (status, next_follow_up_on);
create index leads_email_idx on public.leads (email);

create trigger leads_set_updated_at
  before update on public.leads
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Students: the profile reviewers read to understand the candidate's level.
-- -----------------------------------------------------------------------------
create table public.students (
  id               uuid primary key default gen_random_uuid(),
  profile_id       uuid unique references public.profiles (id) on delete set null,
  lead_id          uuid unique references public.leads (id) on delete set null,
  full_name        text not null check (char_length(full_name) between 1 and 120),
  email            extensions.citext not null unique check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone            text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  city             text check (city is null or char_length(city) <= 80),
  is_fresher       boolean not null,
  education        text check (education is null or char_length(education) <= 2000),
  past_experience  text check (past_experience is null or char_length(past_experience) <= 5000),
  current_activity text check (current_activity is null or char_length(current_activity) <= 2000),
  goal             text not null check (char_length(goal) between 1 and 2000),
  skills           text[] not null default '{}' check (cardinality(skills) <= 50),
  github_url       text check (github_url is null or github_url ~ '^https://'),
  linkedin_url     text check (linkedin_url is null or linkedin_url ~ '^https://'),
  portfolio_url    text check (portfolio_url is null or portfolio_url ~ '^https://'),
  assessed_level   public.skill_level,
  assessment_notes text check (assessment_notes is null or char_length(assessment_notes) <= 5000),
  status           public.student_status not null default 'orientation_pending',
  created_by       uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index students_status_idx on public.students (status);
create index students_name_idx on public.students (lower(full_name) text_pattern_ops);

create trigger students_set_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Enrollments: a student on a track. At most one active enrollment each.
-- -----------------------------------------------------------------------------
create table public.enrollments (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references public.students (id) on delete cascade,
  track_id         text not null references public.tracks (id) on update cascade,
  status           public.enrollment_status not null default 'active',
  current_week     integer not null default 1 check (current_week between 1 and 104),
  started_on       date not null default current_date,
  ended_on         date,
  fresher_override boolean not null default false,
  override_reason  text check (override_reason is null or char_length(override_reason) <= 1000),
  created_by       uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint enrollments_override_reason check (not fresher_override or override_reason is not null),
  constraint enrollments_dates check (ended_on is null or ended_on >= started_on)
);

create unique index enrollments_one_active_per_student
  on public.enrollments (student_id) where status = 'active';
create index enrollments_student_idx on public.enrollments (student_id);

create trigger enrollments_set_updated_at
  before update on public.enrollments
  for each row execute function public.set_updated_at();

-- Business rule: freshers cannot join tracks that disallow them (Gen AI)
-- unless an admin records an explicit override with a reason.
create or replace function public.enforce_track_eligibility()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_allows boolean;
  v_track_name text;
  v_is_fresher boolean;
begin
  select t.allows_freshers, t.name into v_allows, v_track_name
  from public.tracks t where t.id = new.track_id;

  select s.is_fresher into v_is_fresher
  from public.students s where s.id = new.student_id;

  if not v_allows and v_is_fresher and not new.fresher_override then
    raise exception 'Freshers cannot enroll in %. Record an admin override with a reason to proceed.', v_track_name
      using errcode = 'P0001', hint = 'fresher_not_allowed';
  end if;
  return new;
end;
$$;

create trigger enrollments_enforce_eligibility
  before insert or update of track_id, fresher_override, student_id on public.enrollments
  for each row execute function public.enforce_track_eligibility();

-- -----------------------------------------------------------------------------
-- Orientations (paid first session that establishes the candidate's level)
-- -----------------------------------------------------------------------------
create table public.orientations (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.students (id) on delete cascade,
  scheduled_at  timestamptz not null,
  conducted_by  uuid references public.profiles (id) on delete set null,
  status        public.session_status not null default 'scheduled',
  fee_paise     integer not null check (fee_paise >= 0),
  meeting_url   text check (meeting_url is null or meeting_url ~ '^https://'),
  notes         text check (notes is null or char_length(notes) <= 5000),
  completed_at  timestamptz,
  created_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint orientations_completed_at check ((status = 'completed') = (completed_at is not null))
);

create unique index orientations_one_open_per_student
  on public.orientations (student_id) where status in ('scheduled', 'completed');
create index orientations_scheduled_idx on public.orientations (scheduled_at) where status = 'scheduled';

create trigger orientations_set_updated_at
  before update on public.orientations
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Roadmap modules: custom weekly plan per enrollment (self-learning).
-- -----------------------------------------------------------------------------
create table public.roadmap_modules (
  id            uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  week_number   integer not null check (week_number between 1 and 104),
  title         text not null check (char_length(title) between 1 and 200),
  objectives    text check (objectives is null or char_length(objectives) <= 5000),
  resources     jsonb not null default '[]'::jsonb check (jsonb_typeof(resources) = 'array'),
  deliverables  text check (deliverables is null or char_length(deliverables) <= 5000),
  status        public.module_status not null default 'not_started',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (enrollment_id, week_number)
);

create trigger roadmap_modules_set_updated_at
  before update on public.roadmap_modules
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Reviews: weekly paid review with an assigned reviewer.
-- A failed review means the week is repeated with a new (paid) attempt.
-- -----------------------------------------------------------------------------
create table public.reviews (
  id               uuid primary key default gen_random_uuid(),
  enrollment_id    uuid not null references public.enrollments (id) on delete cascade,
  module_id        uuid references public.roadmap_modules (id) on delete set null,
  week_number      integer not null check (week_number between 1 and 104),
  attempt          integer not null default 1 check (attempt between 1 and 20),
  reviewer_id      uuid not null references public.reviewers (profile_id) on delete restrict,
  scheduled_at     timestamptz not null,
  duration_minutes integer not null default 60 check (duration_minutes between 15 and 240),
  price_paise      integer not null check (price_paise >= 0),
  status           public.session_status not null default 'scheduled',
  outcome          public.review_outcome,
  meeting_url      text check (meeting_url is null or meeting_url ~ '^https://'),
  completed_at     timestamptz,
  created_by       uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint reviews_outcome_iff_completed check ((status = 'completed') = (outcome is not null)),
  constraint reviews_completed_at check ((status = 'completed') = (completed_at is not null))
);

create unique index reviews_attempt_unique
  on public.reviews (enrollment_id, week_number, attempt) where status <> 'cancelled';
create index reviews_reviewer_idx on public.reviews (reviewer_id, scheduled_at);
create index reviews_enrollment_idx on public.reviews (enrollment_id, week_number);
create index reviews_scheduled_idx on public.reviews (scheduled_at) where status = 'scheduled';

create trigger reviews_set_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

-- Derive attempt number and guard against scheduling an already-passed week.
create or replace function public.prepare_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.reviews r
    where r.enrollment_id = new.enrollment_id
      and r.week_number = new.week_number
      and r.outcome = 'pass'
  ) then
    raise exception 'Week % has already been passed for this enrollment.', new.week_number
      using errcode = 'P0001', hint = 'week_already_passed';
  end if;

  if exists (
    select 1 from public.reviews r
    where r.enrollment_id = new.enrollment_id
      and r.week_number = new.week_number
      and r.status = 'scheduled'
  ) then
    raise exception 'A review for week % is already scheduled.', new.week_number
      using errcode = 'P0001', hint = 'review_already_scheduled';
  end if;

  select coalesce(max(r.attempt), 0) + 1 into new.attempt
  from public.reviews r
  where r.enrollment_id = new.enrollment_id
    and r.week_number = new.week_number
    and r.status in ('completed', 'no_show');

  if new.module_id is null then
    select m.id into new.module_id
    from public.roadmap_modules m
    where m.enrollment_id = new.enrollment_id and m.week_number = new.week_number;
  end if;

  return new;
end;
$$;

create trigger reviews_prepare
  before insert on public.reviews
  for each row execute function public.prepare_review();

-- -----------------------------------------------------------------------------
-- Review scorecards (one per completed review)
-- -----------------------------------------------------------------------------
create table public.review_scorecards (
  review_id           uuid primary key references public.reviews (id) on delete cascade,
  concept_clarity     smallint not null check (concept_clarity between 1 and 5),
  implementation      smallint not null check (implementation between 1 and 5),
  problem_solving     smallint not null check (problem_solving between 1 and 5),
  communication       smallint not null check (communication between 1 and 5),
  strengths           text check (strengths is null or char_length(strengths) <= 5000),
  improvements        text check (improvements is null or char_length(improvements) <= 5000),
  summary             text not null check (char_length(summary) between 1 and 5000),
  visible_to_student  boolean not null default true,
  submitted_by        uuid references public.profiles (id) on delete set null,
  submitted_at        timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Audit triggers
-- -----------------------------------------------------------------------------
create trigger tracks_audit after insert or update or delete on public.tracks
  for each row execute function public.write_audit_log();
create trigger reviewers_audit after insert or update or delete on public.reviewers
  for each row execute function public.write_audit_log();
create trigger leads_audit after insert or update or delete on public.leads
  for each row execute function public.write_audit_log();
create trigger students_audit after insert or update or delete on public.students
  for each row execute function public.write_audit_log();
create trigger enrollments_audit after insert or update or delete on public.enrollments
  for each row execute function public.write_audit_log();
create trigger orientations_audit after insert or update or delete on public.orientations
  for each row execute function public.write_audit_log();
create trigger reviews_audit after insert or update or delete on public.reviews
  for each row execute function public.write_audit_log();
create trigger review_scorecards_audit after insert or update or delete on public.review_scorecards
  for each row execute function public.write_audit_log();
