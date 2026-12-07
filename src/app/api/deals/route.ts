import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import type { DealStage } from "@/types/database";

export async function GET() {
  const auth = await authorizeApiRequest({ permission: "deals:read" });
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("deals")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deals: data });
}

export async function POST(request: Request) {
  const auth = await authorizeApiRequest({ permission: "deals:create" });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    title?: string;
    value?: number;
    currency?: string;
    stage?: DealStage;
    account_id?: string | null;
    contact_id?: string | null;
    expected_close_date?: string | null;
  } | null;

  if (!body?.title?.trim()) {
    return NextResponse.json({ error: "title is required" }, { status: 400 });
  }

  const numericValue = Number(body.value ?? 0);
  if (Number.isNaN(numericValue) || numericValue < 0) {
    return NextResponse.json({ error: "value must be a non-negative number" }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("deals")
    .insert({
      title: body.title.trim(),
      value: numericValue,
      currency: body.currency?.trim() || "USD",
      stage: body.stage ?? "qualified",
      account_id: body.account_id || null,
      contact_id: body.contact_id || null,
      expected_close_date: body.expected_close_date || null,
      owner_id: auth.user.id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deal: data }, { status: 201 });
}
