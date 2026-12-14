import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import {
  CANCELLATION_PATHWAYS,
  INITIAL_STATUS_OPTIONS,
  resolveInitialStatusFields,
  validateInitialStatuses,
  type InitialQueryStatus,
} from "@/lib/query-constants";
import type { CancellationPathway, CancellationReason } from "@/types/database";

const VALID_INITIAL_STATUSES = new Set<InitialQueryStatus>(
  INITIAL_STATUS_OPTIONS.map((opt) => opt.value)
);

const VALID_CANCELLATION_PATHWAYS = new Set<CancellationPathway>(
  CANCELLATION_PATHWAYS.map((p) => p.value)
);

export async function GET() {
  const auth = await authorizeApiRequest({ permission: "queries:read" });
  if (!auth.ok) return auth.response;

  const [queriesRes, studentsRes] = await Promise.all([
    auth.supabase
      .from("queries")
      .select("*")
      .order("created_at", { ascending: false }),
    auth.supabase
      .from("students")
      .select("*")
      .order("created_at", { ascending: false })
      .order("student_index", { ascending: true }),
  ]);

  if (queriesRes.error) {
    return NextResponse.json(
      { error: queriesRes.error.message },
      { status: 500 }
    );
  }

  if (studentsRes.error) {
    return NextResponse.json(
      { error: studentsRes.error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    queries: queriesRes.data,
    students: studentsRes.data,
  });
}

export async function POST(request: Request) {
  const auth = await authorizeApiRequest({ permission: "queries:create" });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    contact_number?: string;
    student_count?: number;
    student_names?: string[];
    student_ages?: string[];
    remarks?: string | null;
    initial_statuses?: InitialQueryStatus[];
    initial_status?: InitialQueryStatus;
    cancellation_reason?: CancellationReason | null;
    cancellation_custom_reason?: string | null;
    cancellation_pathway?: CancellationPathway | null;
    future_joiner_condition?: string | null;
  } | null;

  const contactNumber = body?.contact_number?.trim() ?? "";
  if (!contactNumber) {
    return NextResponse.json(
      { error: "Contact Number is required" },
      { status: 400 }
    );
  }

  const count = Number(body?.student_count ?? 1);
  if (!Number.isInteger(count) || count < 1 || count > 10) {
    return NextResponse.json(
      { error: "Number of Students must be between 1 and 10" },
      { status: 400 }
    );
  }

  const rawStatuses: InitialQueryStatus[] = Array.isArray(body?.initial_statuses)
    ? body.initial_statuses
    : body?.initial_status
    ? [body.initial_status]
    : ["not_applied"];

  for (const s of rawStatuses) {
    if (!VALID_INITIAL_STATUSES.has(s)) {
      return NextResponse.json(
        { error: `Invalid initial status value: ${s}` },
        { status: 400 }
      );
    }
  }

  const conflictError = validateInitialStatuses(rawStatuses);
  if (conflictError) {
    return NextResponse.json({ error: conflictError }, { status: 400 });
  }

  const rawPathway = body?.cancellation_pathway ?? null;
  if (rawPathway !== null) {
    if (!VALID_CANCELLATION_PATHWAYS.has(rawPathway)) {
      return NextResponse.json(
        { error: `Invalid cancellation pathway: ${rawPathway}` },
        { status: 400 }
      );
    }
    if (!rawStatuses.includes("cancelled")) {
      return NextResponse.json(
        { error: "Re-engagement pathway requires 'Cancelled' status." },
        { status: 400 }
      );
    }
    if (
      rawPathway === "future_joiner" &&
      !body?.future_joiner_condition?.trim()
    ) {
      return NextResponse.json(
        { error: "Please log the required condition for Future Joiner." },
        { status: 400 }
      );
    }
  }

  const remarks = body?.remarks?.trim() || null;

  const statusFields = resolveInitialStatusFields({
    initialStatuses: rawStatuses,
    cancellationReason: body?.cancellation_reason ?? null,
    cancellationCustomReason: body?.cancellation_custom_reason ?? null,
    cancellationPathway: rawPathway,
    futureJoinerCondition: body?.future_joiner_condition ?? null,
  });

  const { data: queryRow, error: queryError } = await auth.supabase
    .from("queries")
    .insert({
      contact_number: contactNumber,
      student_count: count,
      remarks,
      created_by: auth.user.id,
    })
    .select()
    .single();

  if (queryError || !queryRow) {
    return NextResponse.json(
      { error: queryError?.message ?? "Failed to create query" },
      { status: 500 }
    );
  }

  const rawNames = Array.isArray(body?.student_names) ? body.student_names : [];
  const rawAges = Array.isArray(body?.student_ages) ? body.student_ages : [];
  const studentRowsToInsert = Array.from({ length: count }, (_, idx) => {
    const rawName = rawNames[idx]?.trim();
    const rawAge = rawAges[idx]?.trim();
    return {
      query_id: queryRow.id,
      contact_number: contactNumber,
      student_index: idx + 1,
      student_name: rawName && rawName.length > 0 ? rawName : "NA",
      student_age: rawAge && rawAge.length > 0 ? rawAge : "NA",
      remarks,
      ...statusFields,
    };
  });

  const { data: insertedStudents, error: studentError } = await auth.supabase
    .from("students")
    .insert(studentRowsToInsert)
    .select();

  if (studentError || !insertedStudents) {
    // Rollback parent query if child insert fails
    await auth.supabase.from("queries").delete().eq("id", queryRow.id);
    return NextResponse.json(
      { error: studentError?.message ?? "Failed to create student records" },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      query: queryRow,
      students: insertedStudents,
    },
    { status: 201 }
  );
}
