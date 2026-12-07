import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SAMPLE_ACCOUNTS, SAMPLE_CONTACTS } from "@/lib/sample-data";
import { ContactsManager } from "@/components/crm/ContactsManager";

export default async function ContactsPage() {
  const auth = await requireAuth({ permission: "contacts:read" });
  const role = auth.configured ? auth.role ?? "viewer" : "admin";
  const currentUserId = auth.user?.id ?? "preview-admin-1";

  let contacts = SAMPLE_CONTACTS;
  let accounts = SAMPLE_ACCOUNTS;

  if (auth.configured && auth.user) {
    const supabase = await createClient();
    const [contactsRes, accountsRes] = await Promise.all([
      supabase.from("contacts").select("*").order("created_at", { ascending: false }),
      supabase.from("accounts").select("*").order("name", { ascending: true }),
    ]);
    contacts = contactsRes.data ?? [];
    accounts = accountsRes.data ?? [];
  }

  return (
    <ContactsManager
      initialContacts={contacts}
      accounts={accounts}
      role={role}
      currentUserId={currentUserId}
      supabaseConfigured={auth.configured}
    />
  );
}
