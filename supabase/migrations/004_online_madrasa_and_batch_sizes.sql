-- ============================================================================
-- Migration 004: Restrict Program to 'Online Madrasa' & Update Batch Size Options
-- ============================================================================

-- 1. Drop old program and batch_size constraints on public.leads and public.post_demo_feedback
alter table public.leads
  drop constraint if exists leads_program_check,
  drop constraint if exists leads_batch_size_check;

alter table public.post_demo_feedback
  drop constraint if exists post_demo_feedback_recommended_program_check,
  drop constraint if exists post_demo_feedback_recommended_batch_size_check;

-- 2. Migrate any existing rows to the new canonical values
update public.leads
set program = 'online_madrasa'
where program is distinct from 'online_madrasa';

update public.leads
set batch_size = case
  when batch_size = 'one_on_one' then 'one_on_one'
  when batch_size in ('small_group_2_4', 'micro_batch_1_5') then 'micro_batch_1_5'
  else 'regular_batch_10'
end
where batch_size not in ('one_on_one', 'micro_batch_1_5', 'regular_batch_10');

update public.post_demo_feedback
set recommended_program = 'online_madrasa'
where recommended_program is distinct from 'online_madrasa';

update public.post_demo_feedback
set recommended_batch_size = case
  when recommended_batch_size = 'one_on_one' then 'one_on_one'
  when recommended_batch_size in ('small_group_2_4', 'micro_batch_1_5') then 'micro_batch_1_5'
  else 'regular_batch_10'
end
where recommended_batch_size not in ('one_on_one', 'micro_batch_1_5', 'regular_batch_10');

-- 3. Update teacher specialties to reflect Online Madrasa
update public.teachers
set specialties = array['online_madrasa']::text[]
where specialties is not null;

-- 4. Apply strict new CHECK constraints
alter table public.leads
  add constraint leads_program_check
  check (program in ('online_madrasa'));

alter table public.leads
  add constraint leads_batch_size_check
  check (batch_size in ('one_on_one', 'micro_batch_1_5', 'regular_batch_10'));

alter table public.post_demo_feedback
  add constraint post_demo_feedback_recommended_program_check
  check (recommended_program in ('online_madrasa'));

alter table public.post_demo_feedback
  add constraint post_demo_feedback_recommended_batch_size_check
  check (recommended_batch_size in ('one_on_one', 'micro_batch_1_5', 'regular_batch_10'));
