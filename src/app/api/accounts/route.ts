import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";

export async function GET() {
  const auth = await authorizeApiRequest({ permission: "accounts:read" });
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("accounts")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ accounts: data });
}

export async function POST(request: Request) {
  const auth = await authorizeApiRequest({ permission: "accounts:create" });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    name?: string;
    industry?: string | null;
    website?: string | null;
    phone?: string | null;
    annual_revenue?: number | null;
  } | null;

  if (!body?.name?.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("accounts")
    .insert({
      name: body.name.trim(),
      industry: body.industry?.trim() || null,
      website: body.website?.trim() || null,
      phone: body.phone?.trim() || null,
      annual_revenue:
        body.annual_revenue !== undefined && body.annual_revenue !== null
          ? Number(body.annual_revenue)
          : null,
      owner_id: auth.user.id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ account: data }, { status: 201 });
}
