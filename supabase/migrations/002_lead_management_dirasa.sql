-- ============================================================================
-- Read Online Islamic School: Lead Management, Scheduling, Post-Demo & dirasa Routing
-- ============================================================================

-- 1. Teachers Roster (for Assessment & Demo Session Allocation)
create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete set null,
  full_name text not null,
  email text,
  specialties text[] not null default '{}',
  timezone text not null default 'UTC',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Seed default teachers if table is empty
insert into public.teachers (full_name, email, specialties, timezone)
select * from (values
  ('Ustadh Yusuf Al-Mansoor', 'yusuf.almansoor@readschool.org', array['online_madrasa']::text[], 'America/New_York'),
  ('Ustadha Amina Siddiqui', 'amina.siddiqui@readschool.org', array['online_madrasa']::text[], 'Europe/London'),
  ('Ustadh Tariq Hassan', 'tariq.hassan@readschool.org', array['online_madrasa']::text[], 'America/Chicago'),
  ('Ustadha Fatima Zahra', 'fatima.zahra@readschool.org', array['online_madrasa']::text[], 'Asia/Dubai')
) as seed(full_name, email, specialties, timezone)
where not exists (select 1 from public.teachers);

-- 2. Leads Table
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  student_name text not null,
  student_age integer not null check (student_age >= 3 and student_age <= 99),
  guardian_name text not null,
  email text,
  phone text not null,
  timezone text not null default 'America/New_York',
  program text not null default 'online_madrasa' check (
    program in ('online_madrasa')
  ),
  batch_size text not null check (
    batch_size in ('one_on_one', 'micro_batch_1_5', 'regular_batch_10')
  ),
  source text not null default 'website' check (
    source in ('website', 'whatsapp', 'referral', 'social_media', 'walk_in', 'other')
  ),
  pipeline_stage text not null default 'new_inquiry' check (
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
  ),
  application_status text not null default 'not_applied' check (
    application_status in ('not_applied', 'applied')
  ),
  application_date timestamptz,
  constraint chk_enrolled_requires_application check (
    pipeline_stage <> 'enrolled' or application_status = 'applied'
  ),
  rejection_reason text check (
    rejection_reason in (
      'high_fees',
      'scheduling_conflicts',
      'batch_size_preferences',
      'explicit_1on1_request',
      'demo_dissatisfaction',
      'curriculum_mismatch'
    )
  ),
  rejection_notes text,
  rejected_at timestamptz,
  routed_to text not null default 'read_school' check (routed_to in ('read_school', 'dirasa')),
  routing_status text not null default 'none' check (
    routing_status in ('none', 'transferred', 'webhook_delivered', 'webhook_failed')
  ),
  routing_reason text,
  routed_at timestamptz,
  notes text,
  owner_id uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_leads_updated_at on public.leads;
create trigger trg_leads_updated_at
  before update on public.leads
  for each row execute function public.set_updated_at();

-- 3. Lead Sessions (Assessment & Demo Scheduling with Teacher Allocation)
create table if not exists public.lead_sessions (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  session_type text not null check (session_type in ('assessment', 'demo')),
  teacher_id uuid references public.teachers(id) on delete set null,
  teacher_name text not null,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 30 check (duration_minutes > 0 and duration_minutes <= 180),
  meeting_link text,
  status text not null default 'scheduled' check (
    status in ('scheduled', 'completed', 'no_show', 'cancelled', 'rescheduled')
  ),
  notes text,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_lead_sessions_updated_at on public.lead_sessions;
create trigger trg_lead_sessions_updated_at
  before update on public.lead_sessions
  for each row execute function public.set_updated_at();

-- 4. Post-Demo Feedback & Outcome Table
create table if not exists public.post_demo_feedback (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  session_id uuid not null unique references public.lead_sessions(id) on delete cascade,
  submitted_by uuid references public.profiles(id) on delete set null default auth.uid(),
  student_engagement integer not null check (student_engagement between 1 and 5),
  level_assessment text not null,
  recommended_program text not null default 'online_madrasa' check (
    recommended_program in ('online_madrasa')
  ),
  recommended_batch_size text not null check (
    recommended_batch_size in ('one_on_one', 'micro_batch_1_5', 'regular_batch_10')
  ),
  outcome text not null check (
    outcome in ('ready_to_enroll', 'needs_follow_up', 'transfer_dirasa', 'rejected')
  ),
  rejection_reason text check (
    rejection_reason in (
      'high_fees',
      'scheduling_conflicts',
      'batch_size_preferences',
      'explicit_1on1_request',
      'demo_dissatisfaction',
      'curriculum_mismatch'
    )
  ),
  teacher_notes text,
  parent_feedback text,
  created_at timestamptz not null default now()
);

-- 5. dirasa Automated Routing Log
create table if not exists public.dirasa_transfers (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  trigger_reason text not null check (
    trigger_reason in (
      'inquiry_1on1_batch',
      'explicit_1on1_rejection',
      'post_demo_1on1_recommendation',
      'manual_transfer'
    )
  ),
  payload jsonb not null default '{}'::jsonb,
  delivery_status text not null default 'transferred' check (
    delivery_status in ('transferred', 'webhook_delivered', 'webhook_failed')
  ),
  external_reference text,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_leads_pipeline_stage on public.leads(pipeline_stage);
create index if not exists idx_leads_routed_to on public.leads(routed_to);
create index if not exists idx_leads_owner_id on public.leads(owner_id);
create index if not exists idx_lead_sessions_lead_id on public.lead_sessions(lead_id);
create index if not exists idx_lead_sessions_scheduled_at on public.lead_sessions(scheduled_at);
create index if not exists idx_post_demo_feedback_lead_id on public.post_demo_feedback(lead_id);
create index if not exists idx_dirasa_transfers_lead_id on public.dirasa_transfers(lead_id);

-- ============================================================================
-- 6. Row-Level Security (RLS) Policies
-- ============================================================================

alter table public.teachers enable row level security;
alter table public.leads enable row level security;
alter table public.lead_sessions enable row level security;
alter table public.post_demo_feedback enable row level security;
alter table public.dirasa_transfers enable row level security;

-- TEACHERS
create policy "Active users can view teachers"
  on public.teachers for select
  to authenticated
  using (public.current_user_role() is not null);

create policy "Admins and managers can manage teachers"
  on public.teachers for all
  to authenticated
  using (public.has_any_role(array['admin', 'manager']::public.app_role[]))
  with check (public.has_any_role(array['admin', 'manager']::public.app_role[]));

-- LEADS
create policy "All active roles can view leads"
  on public.leads for select
  to authenticated
  using (public.current_user_role() is not null);

create policy "Non-viewers can create leads"
  on public.leads for insert
  to authenticated
  with check (
    public.has_any_role(array['admin', 'manager', 'sales_rep']::public.app_role[])
    and (
      public.has_any_role(array['admin', 'manager']::public.app_role[])
      or owner_id = auth.uid()
    )
  );

create policy "Managers/Admins update any lead; reps update own"
  on public.leads for update
  to authenticated
  using (
    public.has_any_role(array['admin', 'manager']::public.app_role[])
    or (
      public.has_any_role(array['sales_rep']::public.app_role[])
      and owner_id = auth.uid()
    )
  )
  with check (
    public.has_any_role(array['admin', 'manager']::public.app_role[])
    or (
      public.has_any_role(array['sales_rep']::public.app_role[])
      and owner_id = auth.uid()
    )
  );

create policy "Managers/Admins delete any lead; reps delete own"
  on public.leads for delete
  to authenticated
  using (
    public.has_any_role(array['admin', 'manager']::public.app_role[])
    or (
      public.has_any_role(array['sales_rep']::public.app_role[])
      and owner_id = auth.uid()
    )
  );

-- LEAD SESSIONS
create policy "All active roles can view lead sessions"
  on public.lead_sessions for select
  to authenticated
  using (public.current_user_role() is not null);

create policy "Non-viewers can schedule and update sessions"
  on public.lead_sessions for insert
  to authenticated
  with check (public.has_any_role(array['admin', 'manager', 'sales_rep']::public.app_role[]));

create policy "Non-viewers can update lead sessions"
  on public.lead_sessions for update
  to authenticated
  using (public.has_any_role(array['admin', 'manager', 'sales_rep']::public.app_role[]))
  with check (public.has_any_role(array['admin', 'manager', 'sales_rep']::public.app_role[]));

-- POST-DEMO FEEDBACK
create policy "All active roles can view post-demo feedback"
  on public.post_demo_feedback for select
  to authenticated
  using (public.current_user_role() is not null);

create policy "Non-viewers can submit post-demo feedback"
  on public.post_demo_feedback for insert
  to authenticated
  with check (
    public.has_any_role(array['admin', 'manager', 'sales_rep']::public.app_role[])
    and submitted_by = auth.uid()
  );

-- dirasa TRANSFERS
create policy "All active roles can view dirasa transfers"
  on public.dirasa_transfers for select
  to authenticated
  using (public.current_user_role() is not null);

create policy "Non-viewers can create dirasa transfer logs"
  on public.dirasa_transfers for insert
  to authenticated
  with check (public.has_any_role(array['admin', 'manager', 'sales_rep']::public.app_role[]));
