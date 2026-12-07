import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import { ALL_ROLES } from "@/lib/rbac";
import type { AppRole } from "@/types/database";

export async function GET() {
  const auth = await authorizeApiRequest({ permission: "users:manage_roles" });
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ users: data });
}

export async function PATCH(request: Request) {
  const auth = await authorizeApiRequest({ permission: "users:manage_roles" });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    userId?: string;
    role?: AppRole;
    is_active?: boolean;
  } | null;

  if (!body?.userId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }

  if (body.role !== undefined && !ALL_ROLES.includes(body.role)) {
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  }

  // Prevent an admin from accidentally locking themselves out
  if (body.userId === auth.user.id && (body.is_active === false || (body.role && body.role !== "admin"))) {
    return NextResponse.json(
      { error: "Admins cannot deactivate themselves or revoke their own admin role" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("profiles")
    .update({
      ...(body.role !== undefined && { role: body.role }),
      ...(body.is_active !== undefined && { is_active: body.is_active }),
    })
    .eq("id", body.userId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await auth.supabase.from("audit_logs").insert({
    actor_id: auth.user.id,
    action: "profile.rbac_updated",
    resource_type: "profile",
    resource_id: body.userId,
    metadata: {
      role: body.role,
      is_active: body.is_active,
    },
  });

  return NextResponse.json({ user: data });
}
