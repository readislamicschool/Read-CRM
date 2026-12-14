import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import { CANCELLATION_PATHWAYS } from "@/lib/query-constants";
import type {
  ApplicationStatus,
  AssessmentStatus,
  CancellationPathway,
  CancellationReason,
  CommunicationNote,
  CommunicationStatus,
  DemoStatus,
  FinalOutcome,
  StudentRecord,
} from "@/types/database";

const VALID_CANCELLATION_PATHWAYS = new Set<CancellationPathway>(
  CANCELLATION_PATHWAYS.map((p) => p.value)
);

const DEMO_COORD_ALLOWED_KEYS = new Set([
  "demo_status",
  "demo_teacher_name",
  "demo_scheduled_at",
  "demo_finished_at",
  "post_demo_feedback",
]);

const ASSESSMENT_COORD_ALLOWED_KEYS = new Set([
  "assessment_status",
  "assessment_teacher_name",
  "assessment_scheduled_at",
  "assessment_enrolled_level",
  "assessment_feedback",
  "assessment_submitted_at",
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApiRequest({ permission: "queries:read" });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const keys = Object.keys(body);
  if (keys.length === 0) {
    return NextResponse.json({ error: "No fields provided" }, { status: 400 });
  }

  if (auth.role === "viewer") {
    return NextResponse.json(
      { error: "Viewers have read-only access" },
      { status: 403 }
    );
  }

  if (auth.role === "demo_coordinator") {
    const unauthorizedKey = keys.find((k) => !DEMO_COORD_ALLOWED_KEYS.has(k));
    if (unauthorizedKey) {
      return NextResponse.json(
        {
          error: `Demo Coordinators are not authorized to modify '${unauthorizedKey}'`,
        },
        { status: 403 }
      );
    }
    if (body.demo_status === "requested" || body.demo_status === "none") {
      return NextResponse.json(
        {
          error:
            "Demo Coordinators can only mark demos as scheduled or finished",
        },
        { status: 403 }
      );
    }
  }

  if (auth.role === "assessment_coordinator") {
    const unauthorizedKey = keys.find(
      (k) => !ASSESSMENT_COORD_ALLOWED_KEYS.has(k)
    );
    if (unauthorizedKey) {
      return NextResponse.json(
        {
          error: `Assessment Coordinators are not authorized to modify '${unauthorizedKey}'`,
        },
        { status: 403 }
      );
    }
    if (
      body.assessment_status === "none" ||
      body.assessment_status === "pending"
    ) {
      return NextResponse.json(
        {
          error:
            "Assessment Coordinators can only update status from Assessment Scheduled onward",
        },
        { status: 403 }
      );
    }
  }

  const { data: existing, error: fetchError } = await auth.supabase
    .from("students")
    .select("*")
    .eq("id", id)
    .single();

  if (fetchError || !existing) {
    return NextResponse.json({ error: "Student record not found" }, { status: 404 });
  }

  // Validate Assessment Report completion rule
  const nextAssessmentStatus = (body.assessment_status ??
    existing.assessment_status) as AssessmentStatus;
  const nextEnrolledLevel =
    body.assessment_enrolled_level !== undefined
      ? (body.assessment_enrolled_level as string | null)
      : existing.assessment_enrolled_level;

  if (
    nextAssessmentStatus === "completed" &&
    (!nextEnrolledLevel || !nextEnrolledLevel.trim())
  ) {
    return NextResponse.json(
      { error: "Assessment Report requires 'Level to be Enrolled'" },
      { status: 400 }
    );
  }

  // Validate mutual exclusion between Confirm and Cancelled only
  const explicitConfirm =
    typeof body.is_confirmed === "boolean" ? body.is_confirmed : undefined;
  const nextOutcome = (body.final_outcome ??
    existing.final_outcome) as FinalOutcome;

  if (explicitConfirm === true && body.final_outcome === "cancelled") {
    return NextResponse.json(
      { error: "Confirm cannot be combined with Cancelled" },
      { status: 400 }
    );
  }

  // Validate Cancellation Reason rule
  const effectiveOutcome =
    explicitConfirm === true &&
    body.final_outcome === undefined &&
    existing.final_outcome === "cancelled"
      ? ("pending" as FinalOutcome)
      : nextOutcome;

  const nextCancelReason =
    body.cancellation_reason !== undefined
      ? (body.cancellation_reason as CancellationReason | null)
      : existing.cancellation_reason;
  const nextCustomReason =
    body.cancellation_custom_reason !== undefined
      ? (body.cancellation_custom_reason as string | null)
      : existing.cancellation_custom_reason;

  if (effectiveOutcome === "cancelled") {
    if (!nextCancelReason) {
      return NextResponse.json(
        { error: "Reason of Cancellation is required" },
        { status: 400 }
      );
    }
    if (
      nextCancelReason === "other" &&
      (!nextCustomReason || !nextCustomReason.trim())
    ) {
      return NextResponse.json(
        { error: "Please enter a custom cancellation reason for 'Other'" },
        { status: 400 }
      );
    }
  }

  // Validate Re-engagement Pathway & Future Joiner condition
  const rawPathway = body.cancellation_pathway;
  if (rawPathway !== undefined && rawPathway !== null) {
    if (
      typeof rawPathway !== "string" ||
      !VALID_CANCELLATION_PATHWAYS.has(rawPathway as CancellationPathway)
    ) {
      return NextResponse.json(
        { error: "Invalid cancellation re-engagement pathway" },
        { status: 400 }
      );
    }
    if (effectiveOutcome !== "cancelled") {
      return NextResponse.json(
        {
          error:
            "Re-engagement pathway can only be assigned when student outcome is Cancelled",
        },
        { status: 400 }
      );
    }
  }

  const nextPathway =
    effectiveOutcome === "cancelled"
      ? body.cancellation_pathway !== undefined
        ? ((body.cancellation_pathway as CancellationPathway | null) || null)
        : existing.cancellation_pathway
      : null;

  const nextFutureCondition =
    nextPathway === "future_joiner"
      ? body.future_joiner_condition !== undefined
        ? String(body.future_joiner_condition || "").trim() || null
        : existing.future_joiner_condition
      : null;

  if (
    effectiveOutcome === "cancelled" &&
    nextPathway === "future_joiner" &&
    (!nextFutureCondition || !nextFutureCondition.trim())
  ) {
    return NextResponse.json(
      {
        error:
          "Please enter the exact condition required for Future Joiner enrollment.",
      },
      { status: 400 }
    );
  }

  // Build sanitized update payload
  const updateData: Partial<StudentRecord> = {};

  if (body.student_name !== undefined) {
    const trimmed = String(body.student_name).trim();
    updateData.student_name = trimmed.length > 0 ? trimmed : "NA";
  }
  if (body.student_age !== undefined) {
    const trimmedAge = String(body.student_age ?? "").trim();
    updateData.student_age = trimmedAge.length > 0 ? trimmedAge : "NA";
  }
  if (body.remarks !== undefined) {
    updateData.remarks = String(body.remarks || "").trim() || null;
  }
  if (body.application_status !== undefined) {
    updateData.application_status = body.application_status as ApplicationStatus;
  }
  if (body.communication_status !== undefined) {
    updateData.communication_status =
      body.communication_status as CommunicationStatus;
  }
  if (body.new_communication_note !== undefined) {
    const noteText = String(body.new_communication_note).trim();
    if (noteText.length > 0) {
      const existingNotes = Array.isArray(existing.communication_notes)
        ? existing.communication_notes
        : [];
      const newNote: CommunicationNote = {
        id: `note-${Date.now()}`,
        text: noteText,
        author_name: auth.profile.full_name || auth.profile.email,
        created_at: new Date().toISOString(),
      };
      updateData.communication_notes = [newNote, ...existingNotes];
      if (existing.communication_status === "pending" && !body.communication_status) {
        updateData.communication_status = "in_progress";
      }
    }
  }
  if (body.communication_notes !== undefined) {
    updateData.communication_notes = body.communication_notes as CommunicationNote[];
  }

  // Assessment fields
  if (body.assessment_status !== undefined) {
    updateData.assessment_status = body.assessment_status as AssessmentStatus;
    if (body.assessment_status === "completed") {
      updateData.assessment_submitted_at = new Date().toISOString();
    }
  }
  if (body.assessment_teacher_name !== undefined) {
    updateData.assessment_teacher_name =
      String(body.assessment_teacher_name || "").trim() || null;
  }
  if (body.assessment_scheduled_at !== undefined) {
    updateData.assessment_scheduled_at =
      (body.assessment_scheduled_at as string | null) || null;
  }
  if (body.assessment_enrolled_level !== undefined) {
    updateData.assessment_enrolled_level =
      String(body.assessment_enrolled_level || "").trim() || null;
  }
  if (body.assessment_feedback !== undefined) {
    updateData.assessment_feedback =
      String(body.assessment_feedback || "").trim() || null;
  }

  // Demo fields
  if (body.demo_status !== undefined) {
    updateData.demo_status = body.demo_status as DemoStatus;
    if (body.demo_status === "finished" && !body.demo_finished_at) {
      updateData.demo_finished_at = new Date().toISOString();
    }
  }
  if (body.demo_requested_at !== undefined) {
    updateData.demo_requested_at =
      (body.demo_requested_at as string | null) || null;
  }
  if (body.demo_teacher_name !== undefined) {
    updateData.demo_teacher_name =
      String(body.demo_teacher_name || "").trim() || null;
  }
  if (body.demo_scheduled_at !== undefined) {
    updateData.demo_scheduled_at =
      (body.demo_scheduled_at as string | null) || null;
  }
  if (body.demo_finished_at !== undefined) {
    updateData.demo_finished_at =
      (body.demo_finished_at as string | null) || null;
  }
  if (body.post_demo_feedback !== undefined) {
    updateData.post_demo_feedback =
      String(body.post_demo_feedback || "").trim() || null;
  }

  // Confirm & Outcome & Cancellation fields
  if (typeof body.is_confirmed === "boolean") {
    updateData.is_confirmed = body.is_confirmed;
    if (
      body.is_confirmed &&
      body.final_outcome === undefined &&
      existing.final_outcome === "cancelled"
    ) {
      updateData.final_outcome = "pending";
      updateData.cancellation_reason = null;
      updateData.cancellation_custom_reason = null;
      updateData.cancellation_pathway = null;
      updateData.future_joiner_condition = null;
      updateData.cancelled_at = null;
    }
  }
  if (body.final_outcome !== undefined) {
    updateData.final_outcome = body.final_outcome as FinalOutcome;
    if (body.final_outcome === "cancelled") {
      updateData.is_confirmed = false;
      updateData.cancelled_at = existing.cancelled_at ?? new Date().toISOString();
    } else {
      updateData.cancellation_reason = null;
      updateData.cancellation_custom_reason = null;
      updateData.cancellation_pathway = null;
      updateData.future_joiner_condition = null;
      updateData.cancelled_at = null;
    }
  }
  if (body.cancellation_reason !== undefined) {
    updateData.cancellation_reason =
      (body.cancellation_reason as CancellationReason | null) || null;
    if (
      body.cancellation_reason !== "other" &&
      body.cancellation_custom_reason === undefined
    ) {
      updateData.cancellation_custom_reason = null;
    }
  }
  if (body.cancellation_custom_reason !== undefined) {
    updateData.cancellation_custom_reason =
      String(body.cancellation_custom_reason || "").trim() || null;
  }
  if (body.cancellation_pathway !== undefined) {
    updateData.cancellation_pathway =
      effectiveOutcome === "cancelled" ? nextPathway : null;
    if (updateData.cancellation_pathway !== "future_joiner") {
      updateData.future_joiner_condition = null;
    }
  }
  if (body.future_joiner_condition !== undefined) {
    updateData.future_joiner_condition =
      effectiveOutcome === "cancelled" && nextPathway === "future_joiner"
        ? nextFutureCondition
        : null;
  }

  const { data: updatedStudent, error: updateError } = await auth.supabase
    .from("students")
    .update(updateData)
    .eq("id", id)
    .select()
    .single();

  if (updateError || !updatedStudent) {
    return NextResponse.json(
      { error: updateError?.message ?? "Failed to update student" },
      { status: 500 }
    );
  }

  return NextResponse.json({ student: updatedStudent });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApiRequest({ permission: "queries:delete" });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const { error } = await auth.supabase.from("students").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
