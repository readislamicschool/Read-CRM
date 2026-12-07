import type { ReactNode } from "react";
import { requireAuth } from "@/lib/auth";
import { AppShell } from "@/components/crm/AppShell";
import { SetupBanner } from "@/components/crm/SetupBanner";

export default async function CrmLayout({ children }: { children: ReactNode }) {
  const auth = await requireAuth();

  const userEmail = auth.configured
    ? auth.profile?.email ?? auth.user?.email ?? "user@company.com"
    : "preview.admin@readcrm.dev";
  const userName = auth.configured
    ? auth.profile?.full_name ?? null
    : "Preview Admin";
  const role = auth.configured ? auth.role ?? "viewer" : "admin";

  return (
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
  );
}
