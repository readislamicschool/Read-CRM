import { AlertTriangle, Database, KeyRound, ShieldCheck } from "lucide-react";

export function SetupBanner() {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-5 text-amber-950 shadow-xs">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div className="space-y-3 text-sm">
          <div>
            <h2 className="font-semibold text-amber-900">
              Supabase environment variables are not configured yet
            </h2>
            <p className="mt-1 text-amber-800">
              You are viewing the scaffold preview with sample data. Connect your
              Supabase project to enable authentication, live PostgreSQL queries,
              and Row-Level Security enforcement.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-amber-200/80 bg-white/80 p-3">
              <div className="flex items-center gap-1.5 font-medium text-slate-900">
                <KeyRound className="h-4 w-4 text-amber-600" />
                1. Configure .env.local
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Copy <code className="rounded bg-slate-100 px-1 py-0.5">.env.example</code> to{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5">.env.local</code> and add your
                Supabase URL and anon key.
              </p>
            </div>
            <div className="rounded-lg border border-amber-200/80 bg-white/80 p-3">
              <div className="flex items-center gap-1.5 font-medium text-slate-900">
                <Database className="h-4 w-4 text-amber-600" />
                2. Run SQL Migration
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Execute{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5">
                  001_initial_crm_rbac.sql
                </code>{" "}
                and{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5">
                  005_query_management_system.sql
                </code>{" "}
                in the Supabase SQL Editor.
              </p>
            </div>
            <div className="rounded-lg border border-amber-200/80 bg-white/80 p-3">
              <div className="flex items-center gap-1.5 font-medium text-slate-900">
                <ShieldCheck className="h-4 w-4 text-amber-600" />
                3. Promote First Admin
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Sign up via <code className="rounded bg-slate-100 px-1 py-0.5">/signup</code>, then
                set your user&apos;s <code className="rounded bg-slate-100 px-1 py-0.5">role</code>{" "}
                to <code className="rounded bg-slate-100 px-1 py-0.5">admin</code> in{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5">profiles</code>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
