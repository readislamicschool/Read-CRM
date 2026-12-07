import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getSupabaseEnv } from "./env";

/**
 * Privileged server-only Supabase client using the Service Role key.
 * Bypasses Row-Level Security (RLS) — ONLY use after explicit server-side RBAC verification.
 */
export function createAdminClient() {
  const { url, isConfigured } = getSupabaseEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!isConfigured || !serviceRoleKey || serviceRoleKey.includes("your-supabase-service-role-key")) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is not configured. Admin operations require the service role key on the server."
    );
  }

  return createClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
