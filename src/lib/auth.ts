import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import type { AppRole, Profile } from "@/types/database";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { hasPermission, hasRole, type Permission } from "@/lib/rbac";

export interface AuthContext {
  configured: boolean;
  user: User | null;
  profile: Profile | null;
  role: AppRole | null;
}

export async function getAuthContext(): Promise<AuthContext> {
  if (!getSupabaseEnv().isConfigured) {
    return {
      configured: false,
      user: null,
      profile: null,
      role: null,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      configured: true,
      user: null,
      profile: null,
      role: null,
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const activeRole = profile?.is_active ? profile.role : null;

  return {
    configured: true,
    user,
    profile: profile ?? null,
    role: activeRole,
  };
}

export async function requireAuth(options?: {
  permission?: Permission;
  roles?: AppRole[];
}) {
  const ctx = await getAuthContext();

  if (!ctx.configured) {
    return ctx;
  }

  if (!ctx.user) {
    redirect("/login");
  }

  if (!ctx.profile || !ctx.profile.is_active || !ctx.role) {
    redirect("/unauthorized");
  }

  if (options?.permission && !hasPermission(ctx.role, options.permission)) {
    redirect("/unauthorized");
  }

  if (options?.roles && !hasRole(ctx.role, options.roles)) {
    redirect("/unauthorized");
  }

  return ctx;
}

export async function authorizeApiRequest(options?: {
  permission?: Permission;
  roles?: AppRole[];
}) {
  if (!getSupabaseEnv().isConfigured) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Supabase is not configured" },
        { status: 503 }
      ),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Account is inactive or profile missing" },
        { status: 403 }
      ),
    };
  }

  if (options?.permission && !hasPermission(profile.role, options.permission)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: `Missing required permission: ${options.permission}` },
        { status: 403 }
      ),
    };
  }

  if (options?.roles && !hasRole(profile.role, options.roles)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Insufficient role privileges" },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true as const,
    supabase,
    user,
    profile,
    role: profile.role,
  };
}
