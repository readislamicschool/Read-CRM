import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  SAMPLE_dirasa_TRANSFERS,
  SAMPLE_LEAD_SESSIONS,
  SAMPLE_LEADS,
  SAMPLE_TEACHERS,
} from "@/lib/sample-data";
import { LeadsManager } from "@/components/crm/LeadsManager";

export default async function LeadsPage() {
  const auth = await requireAuth({ permission: "leads:read" });
  const role = auth.configured ? auth.role ?? "viewer" : "admin";
  const currentUserId = auth.user?.id ?? "preview-admin-1";

  let leads = SAMPLE_LEADS;
  let sessions = SAMPLE_LEAD_SESSIONS;
  let transfers = SAMPLE_dirasa_TRANSFERS;
  let teachers = SAMPLE_TEACHERS;

  if (auth.configured && auth.user) {
    const supabase = await createClient();
    const [leadsRes, sessionsRes, transfersRes, teachersRes] = await Promise.all([
      supabase.from("leads").select("*").order("created_at", { ascending: false }),
      supabase
        .from("lead_sessions")
        .select("*")
        .order("scheduled_at", { ascending: true }),
      supabase
        .from("dirasa_transfers")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("teachers")
        .select("*")
        .eq("is_active", true)
        .order("full_name", { ascending: true }),
    ]);

    leads = leadsRes.data ?? [];
    sessions = sessionsRes.data ?? [];
    transfers = transfersRes.data ?? [];
    teachers = teachersRes.data ?? [];
  }

  return (
    <LeadsManager
      initialLeads={leads}
      initialSessions={sessions}
      initialTransfers={transfers}
      teachers={teachers}
      role={role}
      currentUserId={currentUserId}
      supabaseConfigured={auth.configured}
    />
  );
}
