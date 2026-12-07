import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  SAMPLE_LEAD_SESSIONS,
  SAMPLE_LEADS,
  SAMPLE_POST_DEMO_FEEDBACK,
} from "@/lib/sample-data";
import { PostDemoFeedbackManager } from "@/components/crm/PostDemoFeedbackManager";

export default async function PostDemoPage({
  searchParams,
}: {
  searchParams: Promise<{ sessionId?: string }>;
}) {
  const auth = await requireAuth({ permission: "sessions:read" });
  const role = auth.configured ? auth.role ?? "viewer" : "admin";
  const currentUserId = auth.user?.id ?? "preview-admin-1";
  const { sessionId } = await searchParams;

  let sessions = SAMPLE_LEAD_SESSIONS;
  let feedback = SAMPLE_POST_DEMO_FEEDBACK;
  let leads = SAMPLE_LEADS;

  if (auth.configured && auth.user) {
    const supabase = await createClient();
    const [sessionsRes, feedbackRes, leadsRes] = await Promise.all([
      supabase
        .from("lead_sessions")
        .select("*")
        .order("scheduled_at", { ascending: true }),
      supabase
        .from("post_demo_feedback")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("leads").select("*"),
    ]);

    sessions = sessionsRes.data ?? [];
    feedback = feedbackRes.data ?? [];
    leads = leadsRes.data ?? [];
  }

  return (
    <PostDemoFeedbackManager
      initialSessions={sessions}
      initialFeedback={feedback}
      leads={leads}
      preselectedSessionId={sessionId}
      role={role}
      currentUserId={currentUserId}
      supabaseConfigured={auth.configured}
    />
  );
}
