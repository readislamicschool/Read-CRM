-- ============================================================================
-- Migration 005: Mobile-First Query Management System, Students & Coordinator RBAC
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Convert profiles.role cleanly to constrained text so all roles work in one transaction
drop trigger if exists trg_guard_profile_role_change on public.profiles;
drop function if exists public.guard_profile_role_change() cascade;
drop function if exists public.has_any_role(public.app_role[]) cascade;
drop function if exists public.current_user_role() cascade;

drop policy if exists "Active users can view profiles" on public.profiles;
drop policy if exists "Users can update own profile or admins can update any" on public.profiles;
drop policy if exists "Admins and managers can view audit logs" on public.audit_logs;
drop policy if exists "Authenticated active users can write own audit log" on public.audit_logs;

alter table public.profiles alter column role drop default;
alter table public.profiles alter column role type text using role::text;

update public.profiles
set role = 'enquiry_officer'
where role in ('manager', 'sales_rep');

alter table public.profiles alter column role set default 'viewer';

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('admin', 'enquiry_officer', 'demo_coordinator', 'assessment_coordinator', 'viewer'));

-- 2. RBAC Helper Functions (text-based roles)
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = auth.uid() and is_active = true
  limit 1;
$$;

create or replace function public.has_any_role(required_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = any(required_roles), false);
$$;

create or replace function public.guard_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active) then
    if public.current_user_role() is distinct from 'admin' then
      raise exception 'Only administrators can change user roles or active status';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_guard_profile_role_change
  before update on public.profiles
  for each row execute function public.guard_profile_role_change();

-- Recreate profiles & audit_logs RLS policies
create policy "Active users can view profiles"
  on public.profiles for select
  to authenticated
  using (public.current_user_role() is not null);

create policy "Users can update own profile or admins can update any"
  on public.profiles for update
  to authenticated
  using (
    id = auth.uid()
    or public.has_any_role(array['admin'])
  )
  with check (
    id = auth.uid()
    or public.has_any_role(array['admin'])
  );

create policy "Admins can view audit logs"
  on public.audit_logs for select
  to authenticated
  using (public.has_any_role(array['admin']));

create policy "Authenticated active users can write own audit log"
  on public.audit_logs for insert
  to authenticated
  with check (
    public.current_user_role() is not null
    and actor_id = auth.uid()
  );

-- 3. Pre-mapped user_roles table
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  email text,
  full_name text not null,
  role text not null check (
    role in ('admin', 'enquiry_officer', 'demo_coordinator', 'assessment_coordinator', 'viewer')
  ),
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_user_roles_email_unique
  on public.user_roles (lower(email))
  where email is not null;

create unique index if not exists idx_user_roles_fullname_unique
  on public.user_roles (lower(full_name));

drop trigger if exists trg_user_roles_updated_at on public.user_roles;
create trigger trg_user_roles_updated_at
  before update on public.user_roles
  for each row execute function public.set_updated_at();

-- Seed pre-mapped Admin, Enquiry Officer, Demo Coordinators, and Assessment Coordinators
insert into public.user_roles (email, full_name, role)
values
  ('info@readislamicschool.com', 'READ Admin', 'admin'),
  ('thasleenawafiyya@gmail.com', 'Thasleena', 'enquiry_officer'),
  (null, 'Abdul Fathah Hudawi', 'demo_coordinator'),
  (null, 'Ali Akbar Hudawi', 'demo_coordinator'),
  (null, 'Shameel Hudawi', 'assessment_coordinator'),
  (null, 'Sharafudheen Hudawi', 'assessment_coordinator')
on conflict (lower(full_name)) do update
  set role = excluded.role,
      email = coalesce(public.user_roles.email, excluded.email);

-- Sync existing profiles if any of these users already signed up
update public.profiles p
set role = ur.role
from public.user_roles ur
where (
  (ur.email is not null and lower(p.email) = lower(ur.email))
  or lower(coalesce(p.full_name, '')) = lower(ur.full_name)
);

update public.user_roles ur
set user_id = p.id,
    email = coalesce(ur.email, p.email)
from public.profiles p
where ur.user_id is null
  and (
    (ur.email is not null and lower(p.email) = lower(ur.email))
    or lower(coalesce(p.full_name, '')) = lower(ur.full_name)
  );

-- Update handle_new_user() trigger to assign pre-mapped roles automatically on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full_name text;
  v_mapped_role text;
begin
  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, ''), '@', 1)
  );

  select ur.role
  into v_mapped_role
  from public.user_roles ur
  where (ur.email is not null and lower(ur.email) = lower(coalesce(new.email, '')))
     or lower(ur.full_name) = lower(v_full_name)
  order by case when ur.email is not null and lower(ur.email) = lower(coalesce(new.email, '')) then 0 else 1 end
  limit 1;

  insert into public.profiles (id, email, full_name, avatar_url, role)
  values (
    new.id,
    coalesce(new.email, ''),
    v_full_name,
    new.raw_user_meta_data ->> 'avatar_url',
    coalesce(v_mapped_role, 'viewer')
  )
  on conflict (id) do update
    set role = coalesce(v_mapped_role, public.profiles.role),
        full_name = coalesce(nullif(public.profiles.full_name, ''), excluded.full_name);

  update public.user_roles
  set user_id = new.id,
      email = coalesce(email, new.email)
  where (email is not null and lower(email) = lower(coalesce(new.email, '')))
     or lower(full_name) = lower(v_full_name);

  return new;
end;
$$;

alter table public.user_roles enable row level security;

create policy "Active users can view user_roles"
  on public.user_roles for select
  to authenticated
  using (public.current_user_role() is not null);

create policy "Admins can manage user_roles"
  on public.user_roles for all
  to authenticated
  using (public.has_any_role(array['admin']))
  with check (public.has_any_role(array['admin']));

-- 4. Queries Table (Parent Contact + Student Count)
create table if not exists public.queries (
  id uuid primary key default gen_random_uuid(),
  contact_number text not null,
  student_count integer not null default 1 check (student_count >= 1 and student_count <= 10),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_queries_updated_at on public.queries;
create trigger trg_queries_updated_at
  before update on public.queries
  for each row execute function public.set_updated_at();

-- 5. Students Table (Independent tracking per student linked to query_id and contact_number)
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  query_id uuid not null references public.queries(id) on delete cascade,
  contact_number text not null,
  student_index integer not null default 1 check (student_index >= 1 and student_index <= 10),
  student_name text not null default 'NA',

  -- Applied / Not Applied
  application_status text not null default 'not_applied' check (
    application_status in ('not_applied', 'applied')
  ),

  -- Communication in Progress + Quick Notes Log
  communication_status text not null default 'pending' check (
    communication_status in ('pending', 'in_progress', 'completed')
  ),
  communication_notes jsonb not null default '[]'::jsonb,

  -- Assessment Flow
  assessment_status text not null default 'none' check (
    assessment_status in ('none', 'pending', 'scheduled', 'completed')
  ),
  assessment_teacher_name text,
  assessment_scheduled_at timestamptz,
  assessment_enrolled_level text,
  assessment_feedback text,
  assessment_submitted_at timestamptz,

  -- Demo Flow
  demo_status text not null default 'none' check (
    demo_status in ('none', 'requested', 'scheduled', 'finished')
  ),
  demo_requested_at timestamptz,
  demo_teacher_name text,
  demo_scheduled_at timestamptz,
  demo_finished_at timestamptz,
  post_demo_feedback text,

  -- Final Outcome & Cancellation Tracking
  final_outcome text not null default 'pending' check (
    final_outcome in ('pending', 'enrolled', 'not_enrolled', 'cancelled')
  ),
  cancellation_reason text check (
    cancellation_reason is null or cancellation_reason in (
      'high_fees',
      'scheduling_conflict',
      'prefers_1on1',
      'not_interested',
      'curriculum_mismatch',
      'demo_dissatisfaction',
      'other'
    )
  ),
  cancellation_custom_reason text,
  cancelled_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_students_updated_at on public.students;
create trigger trg_students_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

-- Indexes
create index if not exists idx_queries_contact_number on public.queries(contact_number);
create index if not exists idx_queries_created_at on public.queries(created_at desc);
create index if not exists idx_students_query_id on public.students(query_id);
create index if not exists idx_students_contact_number on public.students(contact_number);
create index if not exists idx_students_assessment_status on public.students(assessment_status);
create index if not exists idx_students_demo_status on public.students(demo_status);
create index if not exists idx_students_final_outcome on public.students(final_outcome);

-- 6. Field-level RBAC Trigger Guard on public.students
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
      or new.application_status is distinct from old.application_status
      or new.communication_status is distinct from old.communication_status
      or new.communication_notes is distinct from old.communication_notes
      or new.assessment_status is distinct from old.assessment_status
      or new.assessment_teacher_name is distinct from old.assessment_teacher_name
      or new.assessment_scheduled_at is distinct from old.assessment_scheduled_at
      or new.assessment_enrolled_level is distinct from old.assessment_enrolled_level
      or new.assessment_feedback is distinct from old.assessment_feedback
      or new.demo_requested_at is distinct from old.demo_requested_at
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
      or new.application_status is distinct from old.application_status
      or new.communication_status is distinct from old.communication_status
      or new.communication_notes is distinct from old.communication_notes
      or new.demo_status is distinct from old.demo_status
      or new.demo_requested_at is distinct from old.demo_requested_at
      or new.demo_teacher_name is distinct from old.demo_teacher_name
      or new.demo_scheduled_at is distinct from old.demo_scheduled_at
      or new.demo_finished_at is distinct from old.demo_finished_at
      or new.post_demo_feedback is distinct from old.post_demo_feedback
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

drop trigger if exists trg_guard_student_role_permissions on public.students;
create trigger trg_guard_student_role_permissions
  before update on public.students
  for each row execute function public.guard_student_role_permissions();

-- 7. Row-Level Security Policies for queries and students
alter table public.queries enable row level security;
alter table public.students enable row level security;

-- QUERIES
create policy "Active users can view queries"
  on public.queries for select
  to authenticated
  using (public.current_user_role() is not null);

create policy "Admin and Enquiry Officer can create queries"
  on public.queries for insert
  to authenticated
  with check (public.has_any_role(array['admin', 'enquiry_officer']));

create policy "Admin and Enquiry Officer can update queries"
  on public.queries for update
  to authenticated
  using (public.has_any_role(array['admin', 'enquiry_officer']))
  with check (public.has_any_role(array['admin', 'enquiry_officer']));

create policy "Admin and Enquiry Officer can delete queries"
  on public.queries for delete
  to authenticated
  using (public.has_any_role(array['admin', 'enquiry_officer']));

-- STUDENTS
create policy "Role-scoped view of students"
  on public.students for select
  to authenticated
  using (
    public.has_any_role(array['admin', 'enquiry_officer', 'viewer'])
    or (
      public.current_user_role() = 'demo_coordinator'
      and demo_status in ('requested', 'scheduled', 'finished')
    )
    or (
      public.current_user_role() = 'assessment_coordinator'
      and assessment_status in ('pending', 'scheduled', 'completed')
    )
  );

create policy "Admin and Enquiry Officer can insert students"
  on public.students for insert
  to authenticated
  with check (public.has_any_role(array['admin', 'enquiry_officer']));

create policy "Authorized roles can update students"
  on public.students for update
  to authenticated
  using (
    public.has_any_role(array['admin', 'enquiry_officer'])
    or (
      public.current_user_role() = 'demo_coordinator'
      and demo_status in ('requested', 'scheduled', 'finished')
    )
    or (
      public.current_user_role() = 'assessment_coordinator'
      and assessment_status in ('pending', 'scheduled', 'completed')
    )
  )
  with check (
    public.has_any_role(array['admin', 'enquiry_officer'])
    or (
      public.current_user_role() = 'demo_coordinator'
      and demo_status in ('requested', 'scheduled', 'finished')
    )
    or (
      public.current_user_role() = 'assessment_coordinator'
      and assessment_status in ('pending', 'scheduled', 'completed')
    )
  );

create policy "Admin and Enquiry Officer can delete students"
  on public.students for delete
  to authenticated
  using (public.has_any_role(array['admin', 'enquiry_officer']));

-- 8. Enable Supabase Realtime on queries and students
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.queries;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.students;
    exception when duplicate_object then null;
    end;
  end if;
end
$$;
