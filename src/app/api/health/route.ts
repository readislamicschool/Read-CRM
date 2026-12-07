import { NextResponse } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

export async function GET() {
  const { isConfigured } = getSupabaseEnv();

  return NextResponse.json({
    status: "ok",
    supabaseConfigured: isConfigured,
    timestamp: new Date().toISOString(),
  });
}
