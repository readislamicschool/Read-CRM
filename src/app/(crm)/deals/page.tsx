import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SAMPLE_ACCOUNTS, SAMPLE_DEALS } from "@/lib/sample-data";
import { DealsPipeline } from "@/components/crm/DealsPipeline";

export default async function DealsPage() {
  const auth = await requireAuth({ permission: "deals:read" });
  const role = auth.configured ? auth.role ?? "viewer" : "admin";
  const currentUserId = auth.user?.id ?? "preview-admin-1";

  let deals = SAMPLE_DEALS;
  let accounts = SAMPLE_ACCOUNTS;

  if (auth.configured && auth.user) {
    const supabase = await createClient();
    const [dealsRes, accountsRes] = await Promise.all([
      supabase.from("deals").select("*").order("created_at", { ascending: false }),
      supabase.from("accounts").select("*").order("name", { ascending: true }),
    ]);
    deals = dealsRes.data ?? [];
    accounts = accountsRes.data ?? [];
  }

  return (
    <DealsPipeline
      initialDeals={deals}
      accounts={accounts}
      role={role}
      currentUserId={currentUserId}
      supabaseConfigured={auth.configured}
    />
  );
}
