import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BatchSizePreference,
  Database,
  dirasaTransfer,
  dirasaTriggerReason,
  Lead,
  PostDemoOutcome,
  RejectionReason,
  RoutingStatus,
} from "@/types/database";

export function evaluatedirasaRouting(params: {
  batchSize?: BatchSizePreference | null;
  rejectionReason?: RejectionReason | null;
  postDemoOutcome?: PostDemoOutcome | null;
  recommendedBatchSize?: BatchSizePreference | null;
}): {
  shouldRoute: boolean;
  triggerReason?: dirasaTriggerReason;
  routingReason?: string;
} {
  if (params.batchSize === "one_on_one") {
    return {
      shouldRoute: true,
      triggerReason: "inquiry_1on1_batch",
      routingReason: "Student inquiry selected 1-on-1 private tutoring batch size.",
    };
  }

  if (params.rejectionReason === "explicit_1on1_request") {
    return {
      shouldRoute: true,
      triggerReason: "explicit_1on1_rejection",
      routingReason: "Lead rejected group classes with explicit 1-on-1 request.",
    };
  }

  if (
    params.postDemoOutcome === "transfer_dirasa" ||
    params.recommendedBatchSize === "one_on_one"
  ) {
    return {
      shouldRoute: true,
      triggerReason: "post_demo_1on1_recommendation",
      routingReason: "Post-demo evaluation recommended 1-on-1 tutoring via Dirasa.",
    };
  }

  return { shouldRoute: false };
}

export async function dispatchdirasaTransfer(params: {
  supabase: SupabaseClient<Database>;
  lead: Lead;
  triggerReason: dirasaTriggerReason;
  routingReason: string;
  actorId: string;
}): Promise<{
  lead: Lead;
  transfer: dirasaTransfer | null;
}> {
  const { supabase, lead, triggerReason, routingReason, actorId } = params;
  const now = new Date().toISOString();

  const payload = {
    source_system: "read_online_islamic_school_crm",
    target_system: "dirasa",
    trigger_reason: triggerReason,
    routing_reason: routingReason,
    transferred_at: now,
    student: {
      name: lead.student_name,
      age: lead.student_age,
      program: lead.program,
      requested_batch_size: lead.batch_size,
    },
    guardian: {
      name: lead.guardian_name,
      email: lead.email,
      phone: lead.phone,
      timezone: lead.timezone,
    },
    lead_id: lead.id,
  };

  let deliveryStatus: Exclude<RoutingStatus, "none"> = "transferred";
  let externalReference: string | null = `DER-${lead.id.slice(0, 8).toUpperCase()}`;

  const webhookUrl = process.env.dirasa_WEBHOOK_URL?.trim();
  if (webhookUrl) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (process.env.dirasa_WEBHOOK_SECRET) {
        headers["x-dirasa-signature"] = process.env.dirasa_WEBHOOK_SECRET;
      }

      const response = await fetch(webhookUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });

      if (response.ok) {
        deliveryStatus = "webhook_delivered";
        const body = (await response.json().catch(() => null)) as {
          referenceId?: string;
        } | null;
        if (body?.referenceId) {
          externalReference = body.referenceId;
        }
      } else {
        deliveryStatus = "webhook_failed";
      }
    } catch {
      deliveryStatus = "webhook_failed";
    }
  }

  const { data: updatedLead } = await supabase
    .from("leads")
    .update({
      routed_to: "dirasa",
      routing_status: deliveryStatus,
      routing_reason: routingReason,
      routed_at: now,
      pipeline_stage: "transferred_dirasa",
    })
    .eq("id", lead.id)
    .select()
    .single();

  const { data: transfer } = await supabase
    .from("dirasa_transfers")
    .insert({
      lead_id: lead.id,
      trigger_reason: triggerReason,
      payload,
      delivery_status: deliveryStatus,
      external_reference: externalReference,
    })
    .select()
    .single();

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "lead.routed_to_dirasa",
    resource_type: "lead",
    resource_id: lead.id,
    metadata: {
      trigger_reason: triggerReason,
      delivery_status: deliveryStatus,
      external_reference: externalReference,
    },
  });

  return {
    lead: updatedLead ?? {
      ...lead,
      routed_to: "dirasa",
      routing_status: deliveryStatus,
      routing_reason: routingReason,
      routed_at: now,
      pipeline_stage: "transferred_dirasa",
    },
    transfer: transfer ?? null,
  };
}
