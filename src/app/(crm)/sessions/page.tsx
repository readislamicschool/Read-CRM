import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  SAMPLE_LEAD_SESSIONS,
  SAMPLE_LEADS,
  SAMPLE_TEACHERS,
} from "@/lib/sample-data";
import { SessionsScheduler } from "@/components/crm/SessionsScheduler";

export default async function SessionsPage() {
  const auth = await requireAuth({ permission: "sessions:read" });
  const role = auth.configured ? auth.role ?? "viewer" : "admin";
  const currentUserId = auth.user?.id ?? "preview-admin-1";

  let sessions = SAMPLE_LEAD_SESSIONS;
  let leads = SAMPLE_LEADS;
  let teachers = SAMPLE_TEACHERS;

  if (auth.configured && auth.user) {
    const supabase = await createClient();
    const [sessionsRes, leadsRes, teachersRes] = await Promise.all([
      supabase
        .from("lead_sessions")
        .select("*")
        .order("scheduled_at", { ascending: true }),
      supabase.from("leads").select("*").order("created_at", { ascending: false }),
      supabase
        .from("teachers")
        .select("*")
        .eq("is_active", true)
        .order("full_name", { ascending: true }),
    ]);
    sessions = sessionsRes.data ?? [];
    leads = leadsRes.data ?? [];
    teachers = teachersRes.data ?? [];
  }

  return (
    <SessionsScheduler
      initialSessions={sessions}
      leads={leads}
      teachers={teachers}
      role={role}
      currentUserId={currentUserId}
      supabaseConfigured={auth.configured}
    />
  );
}
