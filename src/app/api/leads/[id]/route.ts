import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import { canModifyRecord } from "@/lib/rbac";
import { dispatchdirasaTransfer, evaluatedirasaRouting } from "@/lib/dirasa-router";
import { ENROLLMENT_BLOCKED_MESSAGE } from "@/lib/leads-constants";
import type {
  ApplicationStatus,
  BatchSizePreference,
  LeadPipelineStage,
  ProgramType,
  RejectionReason,
} from "@/types/database";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApiRequest({ permission: "leads:read" });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const { data: existing, error: fetchError } = await auth.supabase
    .from("leads")
    .select("*")
    .eq("id", id)
    .single();

  if (fetchError || !existing) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  if (
    !canModifyRecord({
      role: auth.role,
      userId: auth.user.id,
      ownerId: existing.owner_id,
      resource: "leads",
      action: "update",
    })
  ) {
    return NextResponse.json(
      { error: "You do not have permission to update this lead" },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    pipeline_stage?: LeadPipelineStage;
    program?: ProgramType;
    batch_size?: BatchSizePreference;
    student_age?: number;
    application_status?: ApplicationStatus;
    rejection_reason?: RejectionReason | null;
    rejection_notes?: string | null;
    notes?: string | null;
    manual_dirasa_transfer?: boolean;
    direct_enroll?: boolean;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (body.program !== undefined && body.program !== "online_madrasa") {
    return NextResponse.json(
      { error: "Invalid program. Only 'online_madrasa' is supported." },
      { status: 400 }
    );
  }

  const allowedBatchSizes: BatchSizePreference[] = [
    "one_on_one",
    "micro_batch_1_5",
    "regular_batch_10",
  ];
  if (body.batch_size !== undefined && !allowedBatchSizes.includes(body.batch_size)) {
    return NextResponse.json(
      { error: "Invalid batch_size preference." },
      { status: 400 }
    );
  }

  const effectiveApplicationStatus: ApplicationStatus =
    body.application_status ?? existing.application_status;

  const targetStage: LeadPipelineStage | undefined = body.direct_enroll
    ? "enrolled"
    : body.pipeline_stage;

  // Enforce Application Status rule before allowing transition to Enrolled
  if (targetStage === "enrolled" && effectiveApplicationStatus !== "applied") {
    return NextResponse.json(
      { error: ENROLLMENT_BLOCKED_MESSAGE },
      { status: 400 }
    );
  }

  const nextBatchSize = body.batch_size ?? existing.batch_size;
  const nextRejectionReason =
    body.rejection_reason !== undefined
      ? body.rejection_reason
      : existing.rejection_reason;

  const isRejecting =
    targetStage === "rejected" || Boolean(body.rejection_reason);

  const applicationDateUpdate =
    body.application_status === "applied"
      ? { application_date: existing.application_date ?? new Date().toISOString() }
      : body.application_status === "not_applied"
      ? { application_date: null }
      : {};

  const { data: updatedLead, error } = await auth.supabase
    .from("leads")
    .update({
      ...(body.program !== undefined && { program: body.program }),
      ...(body.batch_size !== undefined && { batch_size: body.batch_size }),
      ...(body.student_age !== undefined && { student_age: Number(body.student_age) }),
      ...(body.notes !== undefined && { notes: body.notes?.trim() || null }),
      ...(body.application_status !== undefined && {
        application_status: body.application_status,
      }),
      ...applicationDateUpdate,
      ...(targetStage !== undefined && { pipeline_stage: targetStage }),
      ...(body.rejection_reason !== undefined && {
        rejection_reason: body.rejection_reason,
      }),
      ...(body.rejection_notes !== undefined && {
        rejection_notes: body.rejection_notes?.trim() || null,
      }),
      ...(isRejecting && {
        pipeline_stage: "rejected" as LeadPipelineStage,
        rejected_at: new Date().toISOString(),
      }),
    })
    .eq("id", id)
    .select()
    .single();

  if (error || !updatedLead) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to update lead" },
      { status: 500 }
    );
  }

  const routing = evaluatedirasaRouting({
    batchSize: nextBatchSize,
    rejectionReason: nextRejectionReason,
  });

  if (
    (routing.shouldRoute || body.manual_dirasa_transfer) &&
    updatedLead.routed_to !== "dirasa"
  ) {
    const result = await dispatchdirasaTransfer({
      supabase: auth.supabase,
      lead: updatedLead,
      triggerReason: routing.triggerReason ?? "manual_transfer",
      routingReason:
        routing.routingReason ?? "Manually transferred to Dirasa for 1-on-1 placement.",
      actorId: auth.user.id,
    });

    return NextResponse.json({
      lead: result.lead,
      routedTodirasa: true,
      transfer: result.transfer,
    });
  }

  return NextResponse.json({
    lead: updatedLead,
    routedTodirasa: updatedLead.routed_to === "dirasa",
    transfer: null,
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApiRequest({ permission: "leads:read" });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const { data: existing, error: fetchError } = await auth.supabase
    .from("leads")
    .select("id, owner_id")
    .eq("id", id)
    .single();

  if (fetchError || !existing) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  if (
    !canModifyRecord({
      role: auth.role,
      userId: auth.user.id,
      ownerId: existing.owner_id,
      resource: "leads",
      action: "delete",
    })
  ) {
    return NextResponse.json(
      { error: "You do not have permission to delete this lead" },
      { status: 403 }
    );
  }

  const { error } = await auth.supabase.from("leads").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
