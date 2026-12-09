import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import { ALL_ROLES } from "@/lib/rbac";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AppRole } from "@/types/database";

export async function POST(request: Request) {
  const auth = await authorizeApiRequest({ permission: "users:manage_roles" });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    full_name?: string;
    email?: string;
    password?: string;
    role?: AppRole;
  } | null;

  const cleanName = body?.full_name?.trim() ?? "";
  const cleanEmail = body?.email?.trim().toLowerCase() ?? "";
  const password = body?.password ?? "";
  const role = body?.role;

  if (!cleanName || !cleanEmail || !password || !role) {
    return NextResponse.json(
      { error: "full_name, email, password, and role are required" },
      { status: 400 }
    );
  }

  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters long" },
      { status: 400 }
    );
  }

  if (!ALL_ROLES.includes(role)) {
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  }

  let adminClient;
  try {
    adminClient = createAdminClient();
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "SUPABASE_SERVICE_ROLE_KEY is required on the server to create users.",
      },
      { status: 503 }
    );
  }

  const { data: created, error: createError } =
    await adminClient.auth.admin.createUser({
      email: cleanEmail,
      password,
      email_confirm: true,
      user_metadata: { full_name: cleanName },
    });

  if (createError || !created.user) {
    return NextResponse.json(
      { error: createError?.message ?? "Failed to create user account" },
      { status: 400 }
    );
  }

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .upsert(
      {
        id: created.user.id,
        email: cleanEmail,
        full_name: cleanName,
        role,
        is_active: true,
      },
      { onConflict: "id" }
    )
    .select()
    .single();

  if (profileError || !profile) {
    return NextResponse.json(
      { error: profileError?.message ?? "User created, but profile update failed" },
      { status: 500 }
    );
  }

  // Keep user_roles pre-mapping synced with the newly created user
  const { data: existingMapping } = await adminClient
    .from("user_roles")
    .select("id")
    .or(`email.ilike.${cleanEmail},full_name.ilike.${cleanName}`)
    .limit(1)
    .maybeSingle();

  let mapping = null;
  if (existingMapping) {
    const { data: updatedMap } = await adminClient
      .from("user_roles")
      .update({
        email: cleanEmail,
        full_name: cleanName,
        role,
        user_id: created.user.id,
      })
      .eq("id", existingMapping.id)
      .select()
      .single();
    mapping = updatedMap;
  } else {
    const { data: insertedMap } = await adminClient
      .from("user_roles")
      .insert({
        email: cleanEmail,
        full_name: cleanName,
        role,
        user_id: created.user.id,
      })
      .select()
      .single();
    mapping = insertedMap;
  }

  await adminClient.from("audit_logs").insert({
    actor_id: auth.user.id,
    action: "user.created_by_admin",
    resource_type: "profile",
    resource_id: created.user.id,
    metadata: { email: cleanEmail, role },
  });

  return NextResponse.json(
    {
      user: profile,
      mapping,
    },
    { status: 201 }
  );
}
