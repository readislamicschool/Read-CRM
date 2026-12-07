-- ============================================================================
-- Migration 003: Application Status Tracking, Enrollment Validation & Dirasa Stage
-- ============================================================================

-- 1. Add application_status and application_date columns to public.leads
alter table public.leads
  add column if not exists application_status text not null default 'not_applied',
  add column if not exists application_date timestamptz;

update public.leads
set application_status = 'not_applied'
where application_status is null;

-- Ensure application_status constraint
alter table public.leads
  drop constraint if exists leads_application_status_check;

alter table public.leads
  add constraint leads_application_status_check
  check (application_status in ('not_applied', 'applied'));

-- 2. Drop old pipeline_stage constraint first, normalize any legacy rows, then recreate constraint
alter table public.leads
  drop constraint if exists leads_pipeline_stage_check;

update public.leads
set pipeline_stage = 'transferred_dirasa'
where pipeline_stage = 'transferred_derasa';

alter table public.leads
  add constraint leads_pipeline_stage_check
  check (
    pipeline_stage in (
      'new_inquiry',
      'assessment_scheduled',
      'demo_scheduled',
      'post_demo_review',
      'follow_up',
      'enrolled',
      'rejected',
      'transferred_dirasa'
    )
  );

-- 3. Backfill existing enrolled leads so they satisfy the enrollment check constraint
update public.leads
set
  application_status = 'applied',
  application_date = coalesce(application_date, updated_at, created_at, now())
where pipeline_stage = 'enrolled'
  and application_status <> 'applied';

-- 4. Enforce enrollment rule at database level:
--    A lead cannot be in 'enrolled' stage unless application_status = 'applied'
alter table public.leads
  drop constraint if exists chk_enrolled_requires_application;

alter table public.leads
  add constraint chk_enrolled_requires_application
  check (pipeline_stage <> 'enrolled' or application_status = 'applied');

-- 5. Index for filtering by application_status
create index if not exists idx_leads_application_status on public.leads(application_status);
