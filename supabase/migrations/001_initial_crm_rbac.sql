-- ============================================================================
-- Read CRM: Initial Database Schema, RBAC & Row-Level Security (RLS)
-- ============================================================================

-- Extensions
create extension if not exists "pgcrypto";

-- 1. Role Enum
do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('admin', 'manager', 'sales_rep', 'viewer');
  end if;
end
$$;

-- 2. Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 3. Profiles table (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  avatar_url text,
  role public.app_role not null default 'sales_rep',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Automatically provision profile on signup (always defaults to 'sales_rep' to prevent client role escalation)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url',
    'sales_rep'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. RBAC Helper Functions (used in RLS policies)
create or replace function public.current_user_role()
returns public.app_role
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

create or replace function public.has_any_role(required_roles public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = any(required_roles), false);
$$;

-- Prevent non-admins from escalating their own role or active status on profile update
create or replace function public.guard_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active) then
    if public.current_user_role() is distinct from 'admin'::public.app_role then
      raise exception 'Only administrators can change user roles or active status';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role_change on public.profiles;
create trigger trg_guard_profile_role_change
  before update on public.profiles
  for each row execute function public.guard_profile_role_change();

-- 5. CRM Core Tables
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  industry text,
  website text,
  phone text,
  annual_revenue numeric(14, 2),
  owner_id uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_accounts_updated_at on public.accounts;
create trigger trg_accounts_updated_at
  before update on public.accounts
  for each row execute function public.set_updated_at();

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references public.accounts(id) on delete set null,
  first_name text not null,
  last_name text not null,
  email text,
  phone text,
  job_title text,
  status text not null default 'lead' check (status in ('lead', 'active', 'inactive')),
  owner_id uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_contacts_updated_at on public.contacts;
create trigger trg_contacts_updated_at
  before update on public.contacts
  for each row execute function public.set_updated_at();

create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  account_id uuid references public.accounts(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  value numeric(14, 2) not null default 0,
  currency text not null default 'USD',
  stage text not null default 'qualified' check (
    stage in ('lead', 'qualified', 'proposal', 'negotiation', 'closed_won', 'closed_lost')
  ),
  expected_close_date date,
  owner_id uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_deals_updated_at on public.deals;
create trigger trg_deals_updated_at
  before update on public.deals
  for each row execute function public.set_updated_at();

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('note', 'call', 'email', 'meeting')),
  subject text not null,
  description text,
  contact_id uuid references public.contacts(id) on delete cascade,
  deal_id uuid references public.deals(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null default auth.uid(),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null default auth.uid(),
  action text not null,
  resource_type text not null,
  resource_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_accounts_owner_id on public.accounts(owner_id);
create index if not exists idx_contacts_owner_id on public.contacts(owner_id);
create index if not exists idx_contacts_account_id on public.contacts(account_id);
create index if not exists idx_deals_owner_id on public.deals(owner_id);
create index if not exists idx_deals_stage on public.deals(stage);
create index if not exists idx_activities_contact_id on public.activities(contact_id);
create index if not exists idx_activities_deal_id on public.activities(deal_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);

-- ============================================================================
-- 6. Row-Level Security (RLS) Policies
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.contacts enable row level security;
alter table public.deals enable row level security;
alter table public.activities enable row level security;
alter table public.audit_logs enable row level security;

-- PROFILES
create policy "Active users can view profiles"
  on public.profiles for select
  to authenticated
  using (public.current_user_role() is not null);

create policy "Users can update own profile or admins can update any"
  on public.profiles for update
  to authenticated
  using (
    id = auth.uid()
    or public.has_any_role(array['admin']::public.app_role[])
  )
  with check (
    id = auth.uid()
    or public.has_any_role(array['admin']::public.app_role[])
  );

-- ACCOUNTS
create policy "All active roles can view accounts"
  on public.accounts for select
  to authenticated
  using (public.current_user_role() is not null);

create policy "Non-viewers can create accounts"
  on public.accounts for insert
  to authenticated
  with check (
    public.has_any_role(array['admin', 'manager', 'sales_rep']::public.app_role[])
    and (
      public.has_any_role(array['admin', 'manager']::public.app_role[])
      or owner_id = auth.uid()
    )
  );

create policy "Managers/Admins update any account; reps update own"
  on public.accounts for update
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

create policy "Admins and managers can delete accounts"
  on public.accounts for delete
  to authenticated
  using (public.has_any_role(array['admin', 'manager']::public.app_role[]));

-- CONTACTS
create policy "All active roles can view contacts"
  on public.contacts for select
  to authenticated
  using (public.current_user_role() is not null);

create policy "Non-viewers can create contacts"
  on public.contacts for insert
  to authenticated
  with check (
    public.has_any_role(array['admin', 'manager', 'sales_rep']::public.app_role[])
    and (
      public.has_any_role(array['admin', 'manager']::public.app_role[])
      or owner_id = auth.uid()
    )
  );

create policy "Managers/Admins update any contact; reps update own"
  on public.contacts for update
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

create policy "Admins/Managers delete any contact; reps delete own"
  on public.contacts for delete
  to authenticated
  using (
    public.has_any_role(array['admin', 'manager']::public.app_role[])
    or (
      public.has_any_role(array['sales_rep']::public.app_role[])
      and owner_id = auth.uid()
    )
  );

-- DEALS
create policy "All active roles can view deals"
  on public.deals for select
  to authenticated
  using (public.current_user_role() is not null);

create policy "Non-viewers can create deals"
  on public.deals for insert
  to authenticated
  with check (
    public.has_any_role(array['admin', 'manager', 'sales_rep']::public.app_role[])
    and (
      public.has_any_role(array['admin', 'manager']::public.app_role[])
      or owner_id = auth.uid()
    )
  );

create policy "Managers/Admins update any deal; reps update own"
  on public.deals for update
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

create policy "Admins/Managers delete any deal; reps delete own"
  on public.deals for delete
  to authenticated
  using (
    public.has_any_role(array['admin', 'manager']::public.app_role[])
    or (
      public.has_any_role(array['sales_rep']::public.app_role[])
      and owner_id = auth.uid()
    )
  );

-- ACTIVITIES
create policy "All active roles can view activities"
  on public.activities for select
  to authenticated
  using (public.current_user_role() is not null);

create policy "Non-viewers can create activities"
  on public.activities for insert
  to authenticated
  with check (
    public.has_any_role(array['admin', 'manager', 'sales_rep']::public.app_role[])
    and owner_id = auth.uid()
  );

create policy "Admins/Managers or owners can delete activities"
  on public.activities for delete
  to authenticated
  using (
    public.has_any_role(array['admin', 'manager']::public.app_role[])
    or owner_id = auth.uid()
  );

-- AUDIT LOGS
create policy "Admins and managers can view audit logs"
  on public.audit_logs for select
  to authenticated
  using (public.has_any_role(array['admin', 'manager']::public.app_role[]));

create policy "Authenticated active users can write own audit log"
  on public.audit_logs for insert
  to authenticated
  with check (
    public.current_user_role() is not null
    and actor_id = auth.uid()
  );
