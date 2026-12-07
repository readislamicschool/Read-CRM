import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";

export async function GET() {
  const auth = await authorizeApiRequest({ permission: "sessions:read" });
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("teachers")
    .select("*")
    .eq("is_active", true)
    .order("full_name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ teachers: data });
}
