"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ArrowRightLeft, CheckCircle2, ClipboardCheck, Star, XCircle } from "lucide-react";
import type {
  AppRole,
  BatchSizePreference,
  Lead,
  LeadSession,
  PostDemoFeedback,
  PostDemoOutcome,
  ProgramType,
  RejectionReason,
} from "@/types/database";
import {
  APPLICATION_STATUS_META,
  BATCH_SIZE_LABELS,
  BATCH_SIZE_OPTIONS,
  ENROLLMENT_BLOCKED_MESSAGE,
  POST_DEMO_OUTCOME_OPTIONS,
  PROGRAM_LABELS,
  PROGRAM_OPTIONS,
  REJECTION_REASON_LABELS,
  REJECTION_REASONS,
  SESSION_TYPE_LABELS,
} from "@/lib/leads-constants";
import { hasPermission } from "@/lib/rbac";

interface PostDemoFeedbackManagerProps {
  initialSessions: LeadSession[];
  initialFeedback: PostDemoFeedback[];
  leads: Lead[];
  preselectedSessionId?: string;
  role: AppRole;
  currentUserId: string;
  supabaseConfigured: boolean;
}

export function PostDemoFeedbackManager({
  initialSessions,
  initialFeedback,
  leads,
  preselectedSessionId,
  role,
  currentUserId,
  supabaseConfigured,
}: PostDemoFeedbackManagerProps) {
  const [sessions, setSessions] = useState<LeadSession[]>(initialSessions);
  const [feedbackList, setFeedbackList] =
    useState<PostDemoFeedback[]>(initialFeedback);

  const pendingSessions = useMemo(
    () => sessions.filter((s) => s.status !== "completed" && s.status !== "cancelled"),
    [sessions]
  );

  const initialSelectedId =
    preselectedSessionId &&
      pendingSessions.some((s) => s.id === preselectedSessionId)
      ? preselectedSessionId
      : pendingSessions[0]?.id ?? "";

  const [selectedSessionId, setSelectedSessionId] = useState(initialSelectedId);
  const leadMap = useMemo(() => new Map(leads.map((l) => [l.id, l])), [leads]);

  const selectedSession = sessions.find((s) => s.id === selectedSessionId) ?? null;
  const selectedLead = selectedSession
    ? leadMap.get(selectedSession.lead_id) ?? null
    : null;

  const [engagement, setEngagement] = useState(4);
  const [levelAssessment, setLevelAssessment] = useState("");
  const [recommendedProgram, setRecommendedProgram] = useState<ProgramType>(
    selectedLead?.program ?? "online_madrasa"
  );
  const [recommendedBatchSize, setRecommendedBatchSize] =
    useState<BatchSizePreference>(selectedLead?.batch_size ?? "micro_batch_1_5");
  const [outcome, setOutcome] = useState<PostDemoOutcome>("ready_to_enroll");
  const [rejectionReason, setRejectionReason] =
    useState<RejectionReason>("demo_dissatisfaction");
  const [teacherNotes, setTeacherNotes] = useState("");
  const [parentFeedback, setParentFeedback] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const canSubmit = hasPermission(role, "sessions:submit_feedback");

  function handleSelectSession(sessionId: string) {
    setSelectedSessionId(sessionId);
    const sess = sessions.find((s) => s.id === sessionId);
    const ld = sess ? leadMap.get(sess.lead_id) : null;
    if (ld) {
      setRecommendedProgram(ld.program);
      setRecommendedBatchSize(ld.batch_size);
    }
  }

  const willAutoRoutedirasa =
    outcome === "transfer_dirasa" ||
    recommendedBatchSize === "one_on_one" ||
    (outcome === "rejected" && rejectionReason === "explicit_1on1_request");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSession || !selectedLead) return;

    if (
      outcome === "ready_to_enroll" &&
      selectedLead.application_status !== "applied"
    ) {
      setBanner({ type: "error", text: ENROLLMENT_BLOCKED_MESSAGE });
      return;
    }

    setBanner(null);
    setSubmitting(true);

    try {
      if (!supabaseConfigured) {
        const newFeedback: PostDemoFeedback = {
          id: `fb-preview-${Date.now()}`,
          lead_id: selectedLead.id,
          session_id: selectedSession.id,
          submitted_by: currentUserId,
          student_engagement: engagement,
          level_assessment: levelAssessment.trim(),
          recommended_program: recommendedProgram,
          recommended_batch_size: recommendedBatchSize,
          outcome,
          rejection_reason: outcome === "rejected" ? rejectionReason : null,
          teacher_notes: teacherNotes.trim() || null,
          parent_feedback: parentFeedback.trim() || null,
          created_at: new Date().toISOString(),
        };

        setFeedbackList((prev) => [newFeedback, ...prev]);
        setSessions((prev) =>
          prev.map((s) =>
            s.id === selectedSession.id ? { ...s, status: "completed" } : s
          )
        );
        setSelectedSessionId("");
        setLevelAssessment("");
        setTeacherNotes("");
        setParentFeedback("");
        setBanner({
          type: "success",
          text: willAutoRoutedirasa
            ? `Post-demo feedback saved for ${selectedLead.student_name} and auto-routed to dirasa for 1-on-1 tutoring.`
            : `Post-demo feedback saved for ${selectedLead.student_name}.`,
        });
      } else {
        const res = await fetch("/api/post-demo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lead_id: selectedLead.id,
            session_id: selectedSession.id,
            student_engagement: engagement,
            level_assessment: levelAssessment,
            recommended_program: recommendedProgram,
            recommended_batch_size: recommendedBatchSize,
            outcome,
            rejection_reason: outcome === "rejected" ? rejectionReason : null,
            teacher_notes: teacherNotes || null,
            parent_feedback: parentFeedback || null,
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          setBanner({
            type: "error",
            text: payload.error || "Failed to submit post-demo feedback",
          });
          return;
        }

        setFeedbackList((prev) => [payload.feedback, ...prev]);
        setSessions((prev) =>
          prev.map((s) =>
            s.id === selectedSession.id ? { ...s, status: "completed" } : s
          )
        );
        setSelectedSessionId("");
        setLevelAssessment("");
        setTeacherNotes("");
        setParentFeedback("");
        setBanner({
          type: "success",
          text: payload.routedTodirasa
            ? `Feedback submitted for ${selectedLead.student_name}. Lead was automatically routed to dirasa.`
            : `Feedback submitted for ${selectedLead.student_name}.`,
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-6 w-6 text-indigo-600" />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Post-Demo &amp; Assessment Feedback
          </h1>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Submit teacher evaluations, placement recommendations, structured rejection reasons, or route 1-on-1 prospects directly to dirasa.
        </p>
      </div>

      {banner && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm ${banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
        >
          {banner.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Submission Form */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-900">
            Submit Session Evaluation
          </h2>

          {!canSubmit ? (
            <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
              Your current role has read-only access and cannot submit post-demo evaluations.
            </p>
          ) : pendingSessions.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              All scheduled assessment &amp; demo sessions have been evaluated. Schedule a new session from Leads or Sessions to submit feedback.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Select Session *
                </label>
                <select
                  value={selectedSessionId}
                  onChange={(e) => handleSelectSession(e.target.value)}
                  required
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm"
                >
                  <option value="">Choose a scheduled session...</option>
                  {pendingSessions.map((s) => {
                    const lead = leadMap.get(s.lead_id);
                    return (
                      <option key={s.id} value={s.id}>
                        {lead?.student_name ?? "Student"} — {SESSION_TYPE_LABELS[s.session_type]} with {s.teacher_name} ({new Date(s.scheduled_at).toLocaleDateString()})
                      </option>
                    );
                  })}
                </select>
              </div>

              {selectedLead && selectedSession && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                  <div>
                    <span className="font-semibold text-slate-900">
                      {selectedLead.student_name}
                    </span>{" "}
                    (Age {selectedLead.student_age}) · Guardian:{" "}
                    {selectedLead.guardian_name} · Requested:{" "}
                    {PROGRAM_LABELS[selectedLead.program]} /{" "}
                    {BATCH_SIZE_LABELS[selectedLead.batch_size]}
                  </div>
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      APPLICATION_STATUS_META[selectedLead.application_status]
                        .badgeClass
                    }`}
                  >
                    {APPLICATION_STATUS_META[selectedLead.application_status].label}
                  </span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Student Engagement (1–5) *
                  </label>
                  <div className="mt-1.5 flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((score) => (
                      <button
                        key={score}
                        type="button"
                        onClick={() => setEngagement(score)}
                        className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border text-sm font-semibold transition active:scale-95 ${engagement >= score
                            ? "border-amber-400 bg-amber-50 text-amber-700"
                            : "border-slate-200 bg-white text-slate-400"
                          }`}
                      >
                        <Star className="h-4.5 w-4.5 fill-current" />
                      </button>
                    ))}
                    <span className="ml-1 text-xs font-medium text-slate-600">
                      {engagement} / 5
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Level Assessment *
                  </label>
                  <input
                    type="text"
                    required
                    value={levelAssessment}
                    onChange={(e) => setLevelAssessment(e.target.value)}
                    placeholder="e.g., Recognizes letters; ready for Madd rules"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Recommended Program *
                  </label>
                  <select
                    value={recommendedProgram}
                    onChange={(e) =>
                      setRecommendedProgram(e.target.value as ProgramType)
                    }
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm"
                  >
                    {PROGRAM_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Recommended Batch Size *
                  </label>
                  <select
                    value={recommendedBatchSize}
                    onChange={(e) =>
                      setRecommendedBatchSize(
                        e.target.value as BatchSizePreference
                      )
                    }
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm"
                  >
                    {BATCH_SIZE_OPTIONS.map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Post-Demo Outcome *
                </label>
                <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                  {POST_DEMO_OUTCOME_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setOutcome(opt.value)}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        outcome === opt.value
                          ? opt.value === "rejected"
                            ? "border-rose-500 bg-rose-50 text-rose-800"
                            : opt.value === "transfer_dirasa"
                            ? "border-teal-600 bg-teal-50 text-teal-900"
                            : "border-indigo-600 bg-indigo-50 text-indigo-900"
                          : "border-slate-300 bg-white text-slate-700"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {outcome === "rejected" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Rejection Reason *
                  </label>
                  <select
                    value={rejectionReason}
                    onChange={(e) =>
                      setRejectionReason(e.target.value as RejectionReason)
                    }
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-rose-300 bg-rose-50/40 px-3 py-2 text-base sm:text-sm"
                  >
                    {REJECTION_REASONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {willAutoRoutedirasa && (
                <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-medium text-teal-800">
                  <ArrowRightLeft className="h-4 w-4 shrink-0" />
                  1-on-1 requirement detected — submitting this evaluation will automatically transfer this student to Dirasa.
                </div>
              )}

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Teacher Notes
                  </label>
                  <textarea
                    rows={2}
                    value={teacherNotes}
                    onChange={(e) => setTeacherNotes(e.target.value)}
                    placeholder="Pronunciation strengths, attention span, curriculum notes..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Parent / Guardian Feedback
                  </label>
                  <textarea
                    rows={2}
                    value={parentFeedback}
                    onChange={(e) => setParentFeedback(e.target.value)}
                    placeholder="Parent reactions on pricing, timing, batch size, or teaching style..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedSessionId}
                className="min-h-[48px] w-full rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 sm:w-auto"
              >
                {submitting ? "Submitting..." : "Submit Post-Demo Evaluation"}
              </button>
            </form>
          )}
        </div>

        {/* Recent Feedback History */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-semibold text-slate-900">
            Submitted Evaluations ({feedbackList.length})
          </h2>
          {feedbackList.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No post-demo feedback submitted yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {feedbackList.map((fb) => {
                const lead = leadMap.get(fb.lead_id);
                return (
                  <div
                    key={fb.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {lead?.student_name ?? "Student"}
                      </span>
                      <span className="rounded bg-white px-2 py-0.5 font-medium capitalize text-slate-700 ring-1 ring-slate-200">
                        {fb.outcome.replaceAll("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600">
                      {PROGRAM_LABELS[fb.recommended_program]} ·{" "}
                      {BATCH_SIZE_LABELS[fb.recommended_batch_size]}
                    </p>
                    <p className="mt-1 text-slate-500">
                      Engagement: {fb.student_engagement}/5 · {fb.level_assessment}
                    </p>
                    {fb.rejection_reason && (
                      <p className="mt-1 font-medium text-rose-700">
                        Rejection: {REJECTION_REASON_LABELS[fb.rejection_reason]}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
