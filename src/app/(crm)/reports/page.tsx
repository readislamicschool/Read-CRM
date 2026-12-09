import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SAMPLE_QUERIES, SAMPLE_STUDENTS } from "@/lib/sample-data";
import { ReportsManager } from "@/components/queries/ReportsManager";

export default async function ReportsPage() {
  const auth = await requireAuth({ permission: "reports:read" });
  const role = auth.configured ? auth.role ?? "viewer" : "admin";

  let queries = SAMPLE_QUERIES;
  let students = SAMPLE_STUDENTS;

  if (auth.configured && auth.user) {
    const supabase = await createClient();
    const [qRes, sRes] = await Promise.all([
      supabase.from("queries").select("*").order("created_at", { ascending: false }),
      supabase
        .from("students")
        .select("*")
        .order("created_at", { ascending: false })
        .order("student_index", { ascending: true }),
    ]);
    queries = qRes.data ?? [];
    students = sRes.data ?? [];
  }

  return (
    <ReportsManager
      queries={queries}
      students={students}
      role={role}
      userEmail={auth.user?.email ?? null}
    />
  );
}
