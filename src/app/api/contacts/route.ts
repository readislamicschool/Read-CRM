import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import type { ContactStatus } from "@/types/database";

export async function GET() {
  const auth = await authorizeApiRequest({ permission: "contacts:read" });
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("contacts")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ contacts: data });
}

export async function POST(request: Request) {
  const auth = await authorizeApiRequest({ permission: "contacts:create" });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    first_name?: string;
    last_name?: string;
    email?: string | null;
    phone?: string | null;
    job_title?: string | null;
    account_id?: string | null;
    status?: ContactStatus;
  } | null;

  if (!body?.first_name?.trim() || !body?.last_name?.trim()) {
    return NextResponse.json(
      { error: "first_name and last_name are required" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("contacts")
    .insert({
      first_name: body.first_name.trim(),
      last_name: body.last_name.trim(),
      email: body.email?.trim() || null,
      phone: body.phone?.trim() || null,
      job_title: body.job_title?.trim() || null,
      account_id: body.account_id || null,
      status: body.status ?? "lead",
      owner_id: auth.user.id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ contact: data }, { status: 201 });
}
