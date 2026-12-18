-- When a reviewer is free to take reviews (IST). A reviewer may pick several.
create type public.reviewer_slot as enum (
  'early_morning', -- 05:00–07:00
  'daytime',       -- 09:00–17:00
  'evening',       -- 17:00–20:00
  'night'          -- 20:00–24:00
);

alter table public.reviewers
  add column available_slots public.reviewer_slot[] not null default '{}'
    check (cardinality(available_slots) <= 4 and array_position(available_slots, null) is null);

comment on column public.reviewers.available_slots is 'Time slots (IST) the reviewer can take reviews in.';
