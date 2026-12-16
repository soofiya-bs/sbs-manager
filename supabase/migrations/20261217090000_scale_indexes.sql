-- =============================================================================
-- Indexes for growth.
--
-- Postgres does not index foreign keys automatically. Joins, row-level
-- security checks and ON DELETE actions on these columns would otherwise
-- scan whole tables as data grows.
-- =============================================================================

create index if not exists orientations_student_idx on public.orientations (student_id, scheduled_at desc);
create index if not exists enrollments_track_idx on public.enrollments (track_id) where status = 'active';
create index if not exists reviews_module_idx on public.reviews (module_id) where module_id is not null;
create index if not exists reviews_status_scheduled_idx on public.reviews (status, scheduled_at desc);
create index if not exists payments_orientation_idx on public.payments (orientation_id) where orientation_id is not null;
create index if not exists payments_review_idx on public.payments (review_id) where review_id is not null;
create index if not exists reviewer_earnings_reviewer_idx on public.reviewer_earnings (reviewer_id, created_at desc);
create index if not exists reviewer_earnings_payout_idx on public.reviewer_earnings (payout_id) where payout_id is not null;
create index if not exists leads_track_idx on public.leads (interested_track) where interested_track is not null;
create index if not exists leads_created_idx on public.leads (created_at desc);
create index if not exists students_created_idx on public.students (created_at desc);
create index if not exists profiles_created_idx on public.profiles (created_at desc);
create index if not exists audit_log_actor_idx on public.audit_log (actor_id, created_at desc) where actor_id is not null;

-- -----------------------------------------------------------------------------
-- Substring search ("name contains …") on students and leads.
-- A btree cannot serve ILIKE '%term%'; trigram GIN indexes can.
-- -----------------------------------------------------------------------------
create extension if not exists pg_trgm with schema extensions;

create index if not exists students_name_trgm_idx
  on public.students using gin (full_name extensions.gin_trgm_ops);
create index if not exists leads_name_trgm_idx
  on public.leads using gin (full_name extensions.gin_trgm_ops);

-- Fresh statistics so the planner uses the new indexes straight away.
analyze public.orientations, public.enrollments, public.reviews, public.payments,
        public.reviewer_earnings, public.leads, public.students, public.profiles;
