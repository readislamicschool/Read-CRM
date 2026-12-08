import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/lib/auth";
import { dispatchdirasaTransfer, evaluatedirasaRouting } from "@/lib/dirasa-router";
import type {
  ApplicationStatus,
  BatchSizePreference,
  LeadSource,
  ProgramType,
} from "@/types/database";

export async function GET() {
  const auth = await authorizeApiRequest({ permission: "leads:read" });
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("leads")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ leads: data });
}

export async function POST(request: Request) {
  const auth = await authorizeApiRequest({ permission: "leads:create" });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    student_name?: string;
    student_age?: number;
    guardian_name?: string;
    email?: string | null;
    phone?: string;
    timezone?: string;
    program?: ProgramType;
    batch_size?: BatchSizePreference;
    source?: LeadSource;
    application_status?: ApplicationStatus;
    notes?: string | null;
  } | null;

  if (
    !body?.student_name?.trim() ||
    !body?.guardian_name?.trim() ||
    !body?.phone?.trim() ||
    !body?.timezone?.trim() ||
    !body?.program ||
    !body?.batch_size
  ) {
    return NextResponse.json(
      {
        error:
          "student_name, guardian_name, phone, timezone, program, and batch_size are required",
      },
      { status: 400 }
    );
  }

  if (body.program !== "online_madrasa") {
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
  if (!allowedBatchSizes.includes(body.batch_size)) {
    return NextResponse.json(
      { error: "Invalid batch_size preference." },
      { status: 400 }
    );
  }

  const age = Number(body.student_age);
  if (Number.isNaN(age) || age < 3 || age > 99) {
    return NextResponse.json(
      { error: "student_age must be between 3 and 99" },
      { status: 400 }
    );
  }

  const appStatus: ApplicationStatus =
    body.application_status === "applied" ? "applied" : "not_applied";

  const { data: createdLead, error } = await auth.supabase
    .from("leads")
    .insert({
      student_name: body.student_name.trim(),
      student_age: age,
      guardian_name: body.guardian_name.trim(),
      email: body.email?.trim() || null,
      phone: body.phone.trim(),
      timezone: body.timezone.trim(),
      program: body.program,
      batch_size: body.batch_size,
      source: body.source ?? "website",
      application_status: appStatus,
      application_date: appStatus === "applied" ? new Date().toISOString() : null,
      notes: body.notes?.trim() || null,
      owner_id: auth.user.id,
    })
    .select()
    .single();

  if (error || !createdLead) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to create lead" },
      { status: 500 }
    );
  }

  const routing = evaluatedirasaRouting({ batchSize: createdLead.batch_size });

  if (routing.shouldRoute && routing.triggerReason && routing.routingReason) {
    const result = await dispatchdirasaTransfer({
      supabase: auth.supabase,
      lead: createdLead,
      triggerReason: routing.triggerReason,
      routingReason: routing.routingReason,
      actorId: auth.user.id,
    });

    return NextResponse.json(
      {
        lead: result.lead,
        routedTodirasa: true,
        transfer: result.transfer,
      },
      { status: 201 }
    );
  }

  return NextResponse.json(
    {
      lead: createdLead,
      routedTodirasa: false,
      transfer: null,
    },
    { status: 201 }
  );
}
