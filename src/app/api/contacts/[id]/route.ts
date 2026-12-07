import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import { canModifyRecord } from "@/lib/rbac";
import type { ContactStatus } from "@/types/database";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApiRequest({ permission: "contacts:read" });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const { data: existing, error: fetchError } = await auth.supabase
    .from("contacts")
    .select("id, owner_id")
    .eq("id", id)
    .single();

  if (fetchError || !existing) {
    return NextResponse.json({ error: "Contact not found" }, { status: 404 });
  }

  if (
    !canModifyRecord({
      role: auth.role,
      userId: auth.user.id,
      ownerId: existing.owner_id,
      resource: "contacts",
      action: "update",
    })
  ) {
    return NextResponse.json(
      { error: "You do not have permission to update this contact" },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    first_name?: string;
    last_name?: string;
    email?: string | null;
    phone?: string | null;
    job_title?: string | null;
    account_id?: string | null;
    status?: ContactStatus;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("contacts")
    .update({
      ...(body.first_name !== undefined && { first_name: body.first_name.trim() }),
      ...(body.last_name !== undefined && { last_name: body.last_name.trim() }),
      ...(body.email !== undefined && { email: body.email?.trim() || null }),
      ...(body.phone !== undefined && { phone: body.phone?.trim() || null }),
      ...(body.job_title !== undefined && { job_title: body.job_title?.trim() || null }),
      ...(body.account_id !== undefined && { account_id: body.account_id || null }),
      ...(body.status !== undefined && { status: body.status }),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ contact: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApiRequest({ permission: "contacts:read" });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const { data: existing, error: fetchError } = await auth.supabase
    .from("contacts")
    .select("id, owner_id")
    .eq("id", id)
    .single();

  if (fetchError || !existing) {
    return NextResponse.json({ error: "Contact not found" }, { status: 404 });
  }

  if (
    !canModifyRecord({
      role: auth.role,
      userId: auth.user.id,
      ownerId: existing.owner_id,
      resource: "contacts",
      action: "delete",
    })
  ) {
    return NextResponse.json(
      { error: "You do not have permission to delete this contact" },
      { status: 403 }
    );
  }

  const { error } = await auth.supabase.from("contacts").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
