import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  SAMPLE_AUDIT_LOGS,
  SAMPLE_PROFILES,
  SAMPLE_USER_ROLES,
} from "@/lib/sample-data";
import { AdminRoleManager } from "@/components/crm/AdminRoleManager";

export default async function AdminPage() {
  const auth = await requireAuth({ roles: ["admin"] });
  const currentUserId = auth.user?.id ?? "preview-admin-1";

  let users = SAMPLE_PROFILES;
  let mappings = SAMPLE_USER_ROLES;
  let auditLogs = SAMPLE_AUDIT_LOGS;

  if (auth.configured && auth.user) {
    const supabase = await createClient();
    const [usersRes, mappingsRes, logsRes] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: true }),
      supabase.from("user_roles").select("*").order("created_at", { ascending: true }),
      supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    users = usersRes.data ?? [];
    mappings = mappingsRes.data ?? [];
    auditLogs = logsRes.data ?? [];
  }

  return (
    <AdminRoleManager
      initialUsers={users}
      initialMappings={mappings}
      initialAuditLogs={auditLogs}
      currentUserId={currentUserId}
      supabaseConfigured={auth.configured}
    />
  );
}
