-- ============================================================================
-- Migration 009: Add Student Age ('NA' default) & Confirm vs Cancelled only rule
-- ============================================================================

-- 1. Add student_age column (optional; defaults to 'NA') and remove any legacy DOB column
alter table public.students
  add column if not exists student_age text not null default 'NA';

alter table public.students
  drop column if exists date_of_birth;

-- 2. Update Confirm mutual exclusion constraint:
-- Confirm only conflicts with 'cancelled' (allowed with 'enrolled' and 'not_enrolled')
alter table public.students
  drop constraint if exists chk_confirmed_not_cancelled_or_not_enrolled;

alter table public.students
  drop constraint if exists chk_confirmed_not_cancelled;

update public.students
set is_confirmed = false
where final_outcome = 'cancelled'
  and is_confirmed = true;

alter table public.students
  add constraint chk_confirmed_not_cancelled
  check (
    not (
      is_confirmed = true
      and final_outcome = 'cancelled'
    )
  );

-- 3. Update RBAC trigger guard so Demo & Assessment coordinators cannot modify student_age
create or replace function public.guard_student_role_permissions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  v_role := public.current_user_role();

  if v_role in ('admin', 'enquiry_officer') then
    return new;
  end if;

  if v_role = 'demo_coordinator' then
    if (
      new.student_name is distinct from old.student_name
      or new.student_age is distinct from old.student_age
      or new.remarks is distinct from old.remarks
      or new.application_status is distinct from old.application_status
      or new.communication_status is distinct from old.communication_status
      or new.communication_notes is distinct from old.communication_notes
      or new.assessment_status is distinct from old.assessment_status
      or new.assessment_teacher_name is distinct from old.assessment_teacher_name
      or new.assessment_scheduled_at is distinct from old.assessment_scheduled_at
      or new.assessment_enrolled_level is distinct from old.assessment_enrolled_level
      or new.assessment_feedback is distinct from old.assessment_feedback
      or new.demo_requested_at is distinct from old.demo_requested_at
      or new.is_confirmed is distinct from old.is_confirmed
      or new.final_outcome is distinct from old.final_outcome
      or new.cancellation_reason is distinct from old.cancellation_reason
      or new.cancellation_custom_reason is distinct from old.cancellation_custom_reason
    ) then
      raise exception 'Demo Coordinators can only schedule demos, mark demos finished, and submit post-demo feedback';
    end if;
    return new;
  end if;

  if v_role = 'assessment_coordinator' then
    if (
      new.student_name is distinct from old.student_name
      or new.student_age is distinct from old.student_age
      or new.remarks is distinct from old.remarks
      or new.application_status is distinct from old.application_status
      or new.communication_status is distinct from old.communication_status
      or new.communication_notes is distinct from old.communication_notes
      or new.demo_status is distinct from old.demo_status
      or new.demo_requested_at is distinct from old.demo_requested_at
      or new.demo_teacher_name is distinct from old.demo_teacher_name
      or new.demo_scheduled_at is distinct from old.demo_scheduled_at
      or new.demo_finished_at is distinct from old.demo_finished_at
      or new.post_demo_feedback is distinct from old.post_demo_feedback
      or new.is_confirmed is distinct from old.is_confirmed
      or new.final_outcome is distinct from old.final_outcome
      or new.cancellation_reason is distinct from old.cancellation_reason
      or new.cancellation_custom_reason is distinct from old.cancellation_custom_reason
    ) then
      raise exception 'Assessment Coordinators can only manage assessment scheduling, teacher assignment, and assessment reports';
    end if;
    return new;
  end if;

  raise exception 'Insufficient role permissions to update student records';
end;
$$;
