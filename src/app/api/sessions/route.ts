import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import type { LeadPipelineStage, SessionType } from "@/types/database";

export async function GET() {
  const auth = await authorizeApiRequest({ permission: "sessions:read" });
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("lead_sessions")
    .select("*")
    .order("scheduled_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ sessions: data });
}

export async function POST(request: Request) {
  const auth = await authorizeApiRequest({ permission: "sessions:schedule" });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    lead_id?: string;
    session_type?: SessionType;
    teacher_id?: string | null;
    teacher_name?: string;
    scheduled_at?: string;
    duration_minutes?: number;
    meeting_link?: string | null;
    notes?: string | null;
  } | null;

  if (
    !body?.lead_id ||
    !body?.session_type ||
    !body?.teacher_name?.trim() ||
    !body?.scheduled_at
  ) {
    return NextResponse.json(
      {
        error:
          "lead_id, session_type, teacher_name, and scheduled_at are required",
      },
      { status: 400 }
    );
  }

  const { data: session, error } = await auth.supabase
    .from("lead_sessions")
    .insert({
      lead_id: body.lead_id,
      session_type: body.session_type,
      teacher_id: body.teacher_id || null,
      teacher_name: body.teacher_name.trim(),
      scheduled_at: body.scheduled_at,
      duration_minutes: Number(body.duration_minutes) || 30,
      meeting_link: body.meeting_link?.trim() || null,
      notes: body.notes?.trim() || null,
      status: "scheduled",
      created_by: auth.user.id,
    })
    .select()
    .single();

  if (error || !session) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to schedule session" },
      { status: 500 }
    );
  }

  const nextStage: LeadPipelineStage =
    body.session_type === "assessment"
      ? "assessment_scheduled"
      : "demo_scheduled";

  const { data: existingLead } = await auth.supabase
    .from("leads")
    .select("pipeline_stage")
    .eq("id", body.lead_id)
    .single();

  const updatedLeadStage =
    existingLead?.pipeline_stage === "enrolled" ? "enrolled" : nextStage;

  if (existingLead?.pipeline_stage !== "enrolled") {
    await auth.supabase
      .from("leads")
      .update({ pipeline_stage: nextStage })
      .eq("id", body.lead_id);
  }

  return NextResponse.json({ session, updatedLeadStage }, { status: 201 });
}
