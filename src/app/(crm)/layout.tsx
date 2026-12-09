import type { ReactNode } from "react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SAMPLE_QUERIES, SAMPLE_STUDENTS } from "@/lib/sample-data";
import { AppShell } from "@/components/crm/AppShell";
import { SetupBanner } from "@/components/crm/SetupBanner";
import { QueryDataProvider } from "@/components/queries/QueryDataProvider";

export default async function CrmLayout({ children }: { children: ReactNode }) {
  const auth = await requireAuth();

  const userId = auth.user?.id ?? "preview-admin-1";
  const userEmail = auth.configured
    ? auth.profile?.email ?? auth.user?.email ?? "user@company.com"
    : "preview.admin@readcrm.dev";
  const userName = auth.configured
    ? auth.profile?.full_name ?? null
    : "Preview Admin";
  const role = auth.configured ? auth.role ?? "viewer" : "admin";

  let initialQueries = SAMPLE_QUERIES;
  let initialStudents = SAMPLE_STUDENTS;

  if (auth.configured && auth.user) {
    const supabase = await createClient();
    const [qRes, sRes] = await Promise.all([
      supabase
        .from("queries")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("students")
        .select("*")
        .order("created_at", { ascending: false })
        .order("student_index", { ascending: true }),
    ]);
    initialQueries = qRes.data ?? [];
    initialStudents = sRes.data ?? [];
  }

  return (
    <QueryDataProvider
      initialQueries={initialQueries}
      initialStudents={initialStudents}
      role={role}
      userId={userId}
      userEmail={userEmail}
      userName={userName}
      supabaseConfigured={auth.configured}
    >
      <AppShell
        userEmail={userEmail}
        userName={userName}
        role={role}
        supabaseConfigured={auth.configured}
      >
        {!auth.configured && (
          <div className="mb-6">
            <SetupBanner />
          </div>
        )}
        {children}
      </AppShell>
    </QueryDataProvider>
  );
}
