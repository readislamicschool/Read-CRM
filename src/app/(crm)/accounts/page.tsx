import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SAMPLE_ACCOUNTS } from "@/lib/sample-data";
import { AccountsManager } from "@/components/crm/AccountsManager";

export default async function AccountsPage() {
  const auth = await requireAuth({ permission: "accounts:read" });
  const role = auth.configured ? auth.role ?? "viewer" : "admin";
  const currentUserId = auth.user?.id ?? "preview-admin-1";

  let accounts = SAMPLE_ACCOUNTS;

  if (auth.configured && auth.user) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("accounts")
      .select("*")
      .order("created_at", { ascending: false });
    accounts = data ?? [];
  }

  return (
    <AccountsManager
      initialAccounts={accounts}
      role={role}
      currentUserId={currentUserId}
      supabaseConfigured={auth.configured}
    />
  );
}
