import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import { dispatchdirasaTransfer, evaluatedirasaRouting } from "@/lib/dirasa-router";
import { ENROLLMENT_BLOCKED_MESSAGE } from "@/lib/leads-constants";
import type {
  BatchSizePreference,
  LeadPipelineStage,
  PostDemoOutcome,
  ProgramType,
  RejectionReason,
} from "@/types/database";

export async function GET() {
  const auth = await authorizeApiRequest({ permission: "sessions:read" });
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("post_demo_feedback")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ feedback: data });
}

export async function POST(request: Request) {
  const auth = await authorizeApiRequest({
    permission: "sessions:submit_feedback",
  });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    lead_id?: string;
    session_id?: string;
    student_engagement?: number;
    level_assessment?: string;
    recommended_program?: ProgramType;
    recommended_batch_size?: BatchSizePreference;
    outcome?: PostDemoOutcome;
    rejection_reason?: RejectionReason | null;
    teacher_notes?: string | null;
    parent_feedback?: string | null;
  } | null;

  if (
    !body?.lead_id ||
    !body?.session_id ||
    !body?.level_assessment?.trim() ||
    !body?.recommended_program ||
    !body?.recommended_batch_size ||
    !body?.outcome
  ) {
    return NextResponse.json(
      {
        error:
          "lead_id, session_id, level_assessment, recommended_program, recommended_batch_size, and outcome are required",
      },
      { status: 400 }
    );
  }

  if (body.recommended_program !== "online_madrasa") {
    return NextResponse.json(
      { error: "Invalid recommended_program. Only 'online_madrasa' is supported." },
      { status: 400 }
    );
  }

  const allowedBatchSizes: BatchSizePreference[] = [
    "one_on_one",
    "micro_batch_1_5",
    "regular_batch_10",
  ];
  if (!allowedBatchSizes.includes(body.recommended_batch_size)) {
    return NextResponse.json(
      { error: "Invalid recommended_batch_size." },
      { status: 400 }
    );
  }

  const engagement = Number(body.student_engagement);
  if (Number.isNaN(engagement) || engagement < 1 || engagement > 5) {
    return NextResponse.json(
      { error: "student_engagement must be between 1 and 5" },
      { status: 400 }
    );
  }

  if (body.outcome === "rejected" && !body.rejection_reason) {
    return NextResponse.json(
      { error: "rejection_reason is required when outcome is rejected" },
      { status: 400 }
    );
  }

  if (body.outcome === "ready_to_enroll") {
    const { data: targetLead } = await auth.supabase
      .from("leads")
      .select("application_status")
      .eq("id", body.lead_id)
      .single();

    if (targetLead?.application_status !== "applied") {
      return NextResponse.json(
        { error: ENROLLMENT_BLOCKED_MESSAGE },
        { status: 400 }
      );
    }
  }

  const { data: feedback, error } = await auth.supabase
    .from("post_demo_feedback")
    .insert({
      lead_id: body.lead_id,
      session_id: body.session_id,
      submitted_by: auth.user.id,
      student_engagement: engagement,
      level_assessment: body.level_assessment.trim(),
      recommended_program: body.recommended_program,
      recommended_batch_size: body.recommended_batch_size,
      outcome: body.outcome,
      rejection_reason: body.rejection_reason ?? null,
      teacher_notes: body.teacher_notes?.trim() || null,
      parent_feedback: body.parent_feedback?.trim() || null,
    })
    .select()
    .single();

  if (error || !feedback) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to submit post-demo feedback" },
      { status: 500 }
    );
  }

  // Mark session as completed
  await auth.supabase
    .from("lead_sessions")
    .update({ status: "completed" })
    .eq("id", body.session_id);

  // Determine next lead state & check dirasa routing
  const stageByOutcome: Record<PostDemoOutcome, LeadPipelineStage> = {
    ready_to_enroll: "enrolled",
    needs_follow_up: "follow_up",
    transfer_dirasa: "transferred_dirasa",
    rejected: "rejected",
  };

  const { data: updatedLead } = await auth.supabase
    .from("leads")
    .update({
      pipeline_stage: stageByOutcome[body.outcome],
      program: body.recommended_program,
      batch_size: body.recommended_batch_size,
      ...(body.outcome === "rejected" && {
        rejection_reason: body.rejection_reason ?? null,
        rejection_notes: body.parent_feedback?.trim() || body.teacher_notes?.trim() || null,
        rejected_at: new Date().toISOString(),
      }),
    })
    .eq("id", body.lead_id)
    .select()
    .single();

  const routing = evaluatedirasaRouting({
    postDemoOutcome: body.outcome,
    recommendedBatchSize: body.recommended_batch_size,
    rejectionReason: body.rejection_reason ?? null,
  });

  if (routing.shouldRoute && updatedLead && routing.triggerReason && routing.routingReason) {
    const transferResult = await dispatchdirasaTransfer({
      supabase: auth.supabase,
      lead: updatedLead,
      triggerReason: routing.triggerReason,
      routingReason: routing.routingReason,
      actorId: auth.user.id,
    });

    return NextResponse.json(
      {
        feedback,
        lead: transferResult.lead,
        routedTodirasa: true,
        transfer: transferResult.transfer,
      },
      { status: 201 }
    );
  }

  return NextResponse.json(
    {
      feedback,
      lead: updatedLead,
      routedTodirasa: false,
      transfer: null,
    },
    { status: 201 }
  );
}
