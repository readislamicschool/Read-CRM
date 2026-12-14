-- ============================================================================
-- Migration 010: Cancelled Re-engagement Pathways (Mutually Exclusive)
-- ============================================================================
-- Adds three mutually exclusive sub-statuses for students with final_outcome = 'cancelled':
--   - 'future_joiner' (with dedicated future_joiner_condition field)
--   - 'dirasa_stream' (1-on-1 stream)
--   - 'bridge_program' (parallel bridge course)

alter table public.students
  add column if not exists cancellation_pathway text,
  add column if not exists future_joiner_condition text;

alter table public.students
  drop constraint if exists chk_cancellation_pathway_values;

alter table public.students
  add constraint chk_cancellation_pathway_values
  check (
    cancellation_pathway is null
    or cancellation_pathway in ('future_joiner', 'dirasa_stream', 'bridge_program')
  );

-- Clean up any inconsistent rows before applying relational invariants
update public.students
set
  cancellation_pathway = null,
  future_joiner_condition = null
where final_outcome is distinct from 'cancelled'
  and (cancellation_pathway is not null or future_joiner_condition is not null);

update public.students
set future_joiner_condition = null
where cancellation_pathway is distinct from 'future_joiner'
  and future_joiner_condition is not null;

alter table public.students
  drop constraint if exists chk_cancellation_pathway_requires_cancelled;

alter table public.students
  add constraint chk_cancellation_pathway_requires_cancelled
  check (
    cancellation_pathway is null
    or final_outcome = 'cancelled'
  );

alter table public.students
  drop constraint if exists chk_future_joiner_condition_pathway;

alter table public.students
  add constraint chk_future_joiner_condition_pathway
  check (
    future_joiner_condition is null
    or (final_outcome = 'cancelled' and cancellation_pathway = 'future_joiner')
  );

create index if not exists idx_students_cancellation_pathway
  on public.students (cancellation_pathway)
  where cancellation_pathway is not null;

-- Update RBAC guard trigger so Demo & Assessment coordinators cannot alter cancellation pathways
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
      or new.cancellation_pathway is distinct from old.cancellation_pathway
      or new.future_joiner_condition is distinct from old.future_joiner_condition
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
      or new.cancellation_pathway is distinct from old.cancellation_pathway
      or new.future_joiner_condition is distinct from old.future_joiner_condition
    ) then
      raise exception 'Assessment Coordinators can only manage assessment scheduling, teacher assignment, and assessment reports';
    end if;
    return new;
  end if;

  raise exception 'Insufficient role permissions to update student records';
end;
$$;
