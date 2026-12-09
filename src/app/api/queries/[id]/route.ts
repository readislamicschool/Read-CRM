import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import type { StudentRecord } from "@/types/database";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApiRequest({ permission: "queries:create" });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const body = (await request.json().catch(() => null)) as {
    contact_number?: string;
    student_count?: number;
    student_names?: string[];
    student_ages?: string[];
    remarks?: string | null;
  } | null;

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const contactNumber = body.contact_number?.trim() ?? "";
  if (!contactNumber) {
    return NextResponse.json(
      { error: "Contact Number is required" },
      { status: 400 }
    );
  }

  const nextCount = Number(body.student_count ?? 1);
  if (!Number.isInteger(nextCount) || nextCount < 1 || nextCount > 10) {
    return NextResponse.json(
      { error: "Number of Students must be between 1 and 10" },
      { status: 400 }
    );
  }

  const remarks = body.remarks?.trim() || null;
  const rawNames = Array.isArray(body.student_names) ? body.student_names : [];
  const rawAges = Array.isArray(body.student_ages) ? body.student_ages : [];

  const { data: existingQuery, error: queryFetchError } = await auth.supabase
    .from("queries")
    .select("*")
    .eq("id", id)
    .single();

  if (queryFetchError || !existingQuery) {
    return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
  }

  const { data: existingStudents, error: studentsFetchError } = await auth.supabase
    .from("students")
    .select("*")
    .eq("query_id", id)
    .order("student_index", { ascending: true });

  if (studentsFetchError) {
    return NextResponse.json(
      { error: studentsFetchError.message },
      { status: 500 }
    );
  }

  const { data: updatedQuery, error: queryUpdateError } = await auth.supabase
    .from("queries")
    .update({
      contact_number: contactNumber,
      student_count: nextCount,
      remarks,
    })
    .eq("id", id)
    .select()
    .single();

  if (queryUpdateError || !updatedQuery) {
    return NextResponse.json(
      { error: queryUpdateError?.message ?? "Failed to update enquiry" },
      { status: 500 }
    );
  }

  const currentStudents = (existingStudents ?? []) as StudentRecord[];
  const byIndex = new Map<number, StudentRecord>();
  for (const stu of currentStudents) {
    byIndex.set(stu.student_index, stu);
  }

  const updatedOrCreated: StudentRecord[] = [];
  const toInsert: Array<{
    query_id: string;
    contact_number: string;
    student_index: number;
    student_name: string;
    student_age: string;
    remarks: string | null;
  }> = [];

  for (let idx = 1; idx <= nextCount; idx++) {
    const rawName = rawNames[idx - 1]?.trim();
    const cleanedName = rawName && rawName.length > 0 ? rawName : "NA";
    const rawAge = rawAges[idx - 1]?.trim();
    const cleanedAge = rawAge && rawAge.length > 0 ? rawAge : "NA";
    const existing = byIndex.get(idx);

    if (existing) {
      const { data: updatedStu, error: stuErr } = await auth.supabase
        .from("students")
        .update({
          contact_number: contactNumber,
          student_name: cleanedName,
          student_age: cleanedAge,
          remarks,
        })
        .eq("id", existing.id)
        .select()
        .single();

      if (stuErr || !updatedStu) {
        return NextResponse.json(
          { error: stuErr?.message ?? "Failed to update student record" },
          { status: 500 }
        );
      }
      updatedOrCreated.push(updatedStu as StudentRecord);
    } else {
      toInsert.push({
        query_id: id,
        contact_number: contactNumber,
        student_index: idx,
        student_name: cleanedName,
        student_age: cleanedAge,
        remarks,
      });
    }
  }

  if (toInsert.length > 0) {
    const { data: insertedRows, error: insertErr } = await auth.supabase
      .from("students")
      .insert(toInsert)
      .select();

    if (insertErr || !insertedRows) {
      return NextResponse.json(
        { error: insertErr?.message ?? "Failed to add additional students" },
        { status: 500 }
      );
    }
    updatedOrCreated.push(...(insertedRows as StudentRecord[]));
  }

  const removedStudents = currentStudents.filter(
    (stu) => stu.student_index > nextCount
  );
  const removedStudentIds = removedStudents.map((stu) => stu.id);

  if (removedStudentIds.length > 0) {
    const { error: deleteErr } = await auth.supabase
      .from("students")
      .delete()
      .in("id", removedStudentIds);

    if (deleteErr) {
      return NextResponse.json(
        { error: deleteErr.message },
        { status: 500 }
      );
    }
  }

  updatedOrCreated.sort((a, b) => a.student_index - b.student_index);

  return NextResponse.json({
    query: updatedQuery,
    students: updatedOrCreated,
    removedStudentIds,
  });
}
