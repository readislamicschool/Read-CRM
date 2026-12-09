import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";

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

  const { data: queryRow, error: queryError } = await auth.supabase
    .from("queries")
    .insert({
      contact_number: contactNumber,
      student_count: count,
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
  const studentRowsToInsert = Array.from({ length: count }, (_, idx) => {
    const raw = rawNames[idx]?.trim();
    return {
      query_id: queryRow.id,
      contact_number: contactNumber,
      student_index: idx + 1,
      student_name: raw && raw.length > 0 ? raw : "NA",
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
