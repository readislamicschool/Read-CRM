import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import { canModifyRecord } from "@/lib/rbac";
import type { DealStage } from "@/types/database";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApiRequest({ permission: "deals:read" });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const { data: existing, error: fetchError } = await auth.supabase
    .from("deals")
    .select("id, owner_id")
    .eq("id", id)
    .single();

  if (fetchError || !existing) {
    return NextResponse.json({ error: "Deal not found" }, { status: 404 });
  }

  if (
    !canModifyRecord({
      role: auth.role,
      userId: auth.user.id,
      ownerId: existing.owner_id,
      resource: "deals",
      action: "update",
    })
  ) {
    return NextResponse.json(
      { error: "You do not have permission to update this deal" },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    title?: string;
    value?: number;
    stage?: DealStage;
    expected_close_date?: string | null;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("deals")
    .update({
      ...(body.title !== undefined && { title: body.title.trim() }),
      ...(body.value !== undefined && { value: Number(body.value) }),
      ...(body.stage !== undefined && { stage: body.stage }),
      ...(body.expected_close_date !== undefined && {
        expected_close_date: body.expected_close_date || null,
      }),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deal: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApiRequest({ permission: "deals:read" });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const { data: existing, error: fetchError } = await auth.supabase
    .from("deals")
    .select("id, owner_id")
    .eq("id", id)
    .single();

  if (fetchError || !existing) {
    return NextResponse.json({ error: "Deal not found" }, { status: 404 });
  }

  if (
    !canModifyRecord({
      role: auth.role,
      userId: auth.user.id,
      ownerId: existing.owner_id,
      resource: "deals",
      action: "delete",
    })
  ) {
    return NextResponse.json(
      { error: "You do not have permission to delete this deal" },
      { status: 403 }
    );
  }

  const { error } = await auth.supabase.from("deals").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
