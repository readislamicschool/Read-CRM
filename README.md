# Read CRM

Full-stack CRM scaffold built with **Next.js App Router**, **Tailwind CSS**, **Supabase**, and **Role-Based Access Control (RBAC)**.

## Features

- **Next.js App Router + TypeScript + Tailwind CSS v4**
- **Supabase Integration**:
  - Browser (`src/lib/supabase/client.ts`), Server (`src/lib/supabase/server.ts`), Proxy/Session (`src/proxy.ts` + `src/lib/supabase/middleware.ts`), and privileged server-only Admin client (`src/lib/supabase/admin.ts`)
  - Auth pages (`/login`, `/signup`, `/auth/callback`, `/unauthorized`)
  - PostgreSQL schema & Row-Level Security (RLS) migration (`supabase/migrations/001_initial_crm_rbac.sql`)
- **Role-Based Access Control (RBAC)**:
  - Roles: `admin`, `manager`, `sales_rep`, `viewer`
  - Permission matrix & ownership checks in `src/lib/rbac.ts`
  - Server/API guards (`requireAuth`, `authorizeApiRequest`) in `src/lib/auth.ts`
  - Client UI permission gate (`<RoleGate />`) in `src/components/crm/RoleGate.tsx`
  - PostgreSQL `app_role` enum, `current_user_role()`, `has_any_role()`, and role-escalation trigger guard
- **CRM Modules**:
  - **Lead Management (Read Online Islamic School)**:
    - Student Inquiry Capture & Pipeline (`/leads` + `/api/leads`, `/api/leads/[id]`) with age, program, batch size, and structured rejection tracking
    - Automated 1-on-1 routing to **dirasa** (`src/lib/dirasa-router.ts` + `dirasa_transfers`)
    - Assessment & Demo Session Scheduling with teacher allocation (`/sessions` + `/api/sessions`, `/api/teachers`)
    - Dedicated Post-Demo Feedback & Outcome submission (`/post-demo` + `/api/post-demo`)
  - Dashboard (`/dashboard`)
  - Contacts (`/contacts` + `/api/contacts`)
  - Deals Pipeline (`/deals` + `/api/deals`)
  - Accounts (`/accounts` + `/api/accounts`)
  - Admin Role Management & Audit Logs (`/admin` + `/api/admin/users`)

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and set your Supabase credentials:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

3. **Apply Supabase SQL migration**:
   Run `supabase/migrations/001_initial_crm_rbac.sql` in the Supabase SQL Editor (or via Supabase CLI).

4. **Run the development server**:
   ```bash
   npm run dev
   ```

5. **Promote your first admin user**:
   Sign up at `/signup`, then update your profile row in Supabase:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@company.com';
   ```

> **Preview Mode**: If `.env.local` is not configured yet, the CRM renders in preview mode with sample data so you can explore the UI and RBAC structure immediately.
