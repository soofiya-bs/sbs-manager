-- Reviewer background: what students and admins need to judge fit for a review.
-- Nullable so reviewers created before this migration (and admins who add
-- themselves as internal reviewers) stay valid; the app requires the
-- qualification when an admin adds a new reviewer.

alter table public.reviewers
  add column qualification    text check (qualification is null or char_length(qualification) between 1 and 200),
  add column experience_years smallint check (experience_years is null or experience_years between 0 and 60),
  add column companies        text check (companies is null or char_length(companies) <= 2000),
  add column projects         text check (projects is null or char_length(projects) <= 4000);

comment on column public.reviewers.qualification is 'Highest or most relevant qualification, e.g. "M.Tech, Computer Science".';
comment on column public.reviewers.experience_years is 'Years of industry experience.';
comment on column public.reviewers.companies is 'Companies worked at, with roles; one per line.';
comment on column public.reviewers.projects is 'Notable projects; one per line.';
