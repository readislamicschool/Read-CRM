import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import { ALL_ROLES } from "@/lib/rbac";
import type { AppRole } from "@/types/database";

export async function GET() {
  const auth = await authorizeApiRequest({ permission: "users:manage_roles" });
  if (!auth.ok) return auth.response;

  const [profilesRes, userRolesRes] = await Promise.all([
    auth.supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: true }),
    auth.supabase
      .from("user_roles")
      .select("*")
      .order("created_at", { ascending: true }),
  ]);

  if (profilesRes.error) {
    return NextResponse.json({ error: profilesRes.error.message }, { status: 500 });
  }
  if (userRolesRes.error) {
    return NextResponse.json({ error: userRolesRes.error.message }, { status: 500 });
  }

  return NextResponse.json({
    users: profilesRes.data,
    userRoles: userRolesRes.data,
  });
}

export async function PATCH(request: Request) {
  const auth = await authorizeApiRequest({ permission: "users:manage_roles" });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    userId?: string;
    mappingId?: string;
    email?: string | null;
    role?: AppRole;
    is_active?: boolean;
  } | null;

  if (body?.role !== undefined && !ALL_ROLES.includes(body.role)) {
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  }

  // Update a pre-mapped user_roles record (e.g. attach email to Abdul Fathah Hudawi)
  if (body?.mappingId) {
    const cleanEmail =
      body.email !== undefined ? body.email?.trim().toLowerCase() || null : undefined;

    const { data: mapping, error: mapError } = await auth.supabase
      .from("user_roles")
      .update({
        ...(cleanEmail !== undefined && { email: cleanEmail }),
        ...(body.role !== undefined && { role: body.role }),
      })
      .eq("id", body.mappingId)
      .select()
      .single();

    if (mapError) {
      return NextResponse.json({ error: mapError.message }, { status: 500 });
    }

    // If matching profile already exists, sync its role too
    if (mapping && (mapping.user_id || mapping.email)) {
      const targetQuery = mapping.user_id
        ? auth.supabase
            .from("profiles")
            .update({ role: mapping.role })
            .eq("id", mapping.user_id)
        : auth.supabase
            .from("profiles")
            .update({ role: mapping.role })
            .ilike("email", mapping.email!);
      await targetQuery;
    }

    return NextResponse.json({ mapping });
  }

  if (!body?.userId) {
    return NextResponse.json(
      { error: "userId or mappingId is required" },
      { status: 400 }
    );
  }

  if (
    body.userId === auth.user.id &&
    (body.is_active === false || (body.role && body.role !== "admin"))
  ) {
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

export async function POST(request: Request) {
  const auth = await authorizeApiRequest({ permission: "users:manage_roles" });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    full_name?: string;
    email?: string | null;
    role?: AppRole;
  } | null;

  if (!body?.full_name?.trim() || !body?.role || !ALL_ROLES.includes(body.role)) {
    return NextResponse.json(
      { error: "full_name and valid role are required" },
      { status: 400 }
    );
  }

  const cleanEmail = body.email?.trim().toLowerCase() || null;

  const { data: mapping, error } = await auth.supabase
    .from("user_roles")
    .insert({
      full_name: body.full_name.trim(),
      email: cleanEmail,
      role: body.role,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ mapping }, { status: 201 });
}
