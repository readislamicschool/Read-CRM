import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SAMPLE_QUERIES, SAMPLE_STUDENTS } from "@/lib/sample-data";
import { QueriesWorkspace } from "@/components/queries/QueriesWorkspace";

export default async function AssessmentsPage() {
  const auth = await requireAuth({ permission: "queries:read" });
  const role = auth.configured ? auth.role ?? "viewer" : "admin";
  const userId = auth.user?.id ?? "preview-admin-1";

  let queries = SAMPLE_QUERIES;
  let students = SAMPLE_STUDENTS;

  if (auth.configured && auth.user) {
    const supabase = await createClient();
    const [qRes, sRes] = await Promise.all([
      supabase.from("queries").select("*").order("created_at", { ascending: false }),
      supabase
        .from("students")
        .select("*")
        .in("assessment_status", ["pending", "scheduled", "completed"])
        .order("created_at", { ascending: false }),
    ]);
    queries = qRes.data ?? [];
    students = sRes.data ?? [];
  }

  return (
    <QueriesWorkspace
      initialQueries={queries}
      initialStudents={students}
      role={role}
      userId={userId}
      supabaseConfigured={auth.configured}
      mode="assessments"
    />
  );
}
