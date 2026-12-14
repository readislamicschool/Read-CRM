"use client";

import { memo, useState, type FormEvent } from "react";
import {
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  FileCheck2,
  FileText,
  MessageSquarePlus,
  Pencil,
  Phone,
  ShieldAlert,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import type {
  AppRole,
  AssessmentStatus,
  CancellationPathway,
  CancellationReason,
  CommunicationStatus,
  FinalOutcome,
  StudentRecord,
} from "@/types/database";
import { hasPermission } from "@/lib/rbac";
import {
  APPLICATION_META,
  ASSESSMENT_META,
  CANCELLATION_PATHWAY_META,
  CANCELLATION_REASONS,
  CANCELLATION_REASON_LABELS,
  COMMUNICATION_META,
  CONFIRM_META,
  DEMO_META,
  ENROLLMENT_LEVELS,
  formatEnrollmentLevelLabel,
  OUTCOME_META,
  parseEnrollmentLevelNumber,
} from "@/lib/query-constants";
import { WhatsAppButton } from "@/components/crm/WhatsAppButton";
import { CancellationPathwaySelector } from "./CancellationPathwaySelector";

type SectionTab = "comm" | "assess" | "demo" | "outcome" | null;

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

interface StudentCardProps {
  student: StudentRecord;
  totalInQuery: number;
  role: AppRole;
  defaultTab?: SectionTab;
  onUpdateStudent: (
    studentId: string,
    payload: Record<string, unknown>
  ) => Promise<boolean>;
  onEditQuery?: (queryId: string) => void;
}

function StudentCardInner({
  student,
  totalInQuery,
  role,
  defaultTab = null,
  onUpdateStudent,
  onEditQuery,
}: StudentCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<Exclude<SectionTab, null>>(
    defaultTab ?? "comm"
  );
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Communication & Remarks state
  const [noteInput, setNoteInput] = useState("");
  const [showRemarksSection, setShowRemarksSection] = useState(false);
  const [editingRemarks, setEditingRemarks] = useState(false);
  const [remarksDraft, setRemarksDraft] = useState(student.remarks ?? "");
  const [commRemarksDraft, setCommRemarksDraft] = useState(student.remarks ?? "");

  // Assessment state
  const [assessTeacher, setAssessTeacher] = useState(
    student.assessment_teacher_name ?? ""
  );
  const [assessDate, setAssessDate] = useState(
    toLocalDateTimeInput(student.assessment_scheduled_at)
  );
  const [enrolledLevel, setEnrolledLevel] = useState(
    student.assessment_enrolled_level ?? ""
  );
  const [assessFeedback, setAssessFeedback] = useState(
    student.assessment_feedback ?? ""
  );

  // Demo state
  const [demoRequestedDate, setDemoRequestedDate] = useState(
    toLocalDateTimeInput(student.demo_requested_at)
  );
  const [demoTeacher, setDemoTeacher] = useState(student.demo_teacher_name ?? "");
  const [demoScheduledDate, setDemoScheduledDate] = useState(
    toLocalDateTimeInput(student.demo_scheduled_at)
  );
  const [postDemoFeedback, setPostDemoFeedback] = useState(
    student.post_demo_feedback ?? ""
  );

  // Outcome & Cancellation state
  const [showCancelReasonSection, setShowCancelReasonSection] = useState(false);
  const [editingCancelInline, setEditingCancelInline] = useState(false);
  const [showCancelForm, setShowCancelForm] = useState(
    student.final_outcome === "cancelled"
  );
  const [cancelReason, setCancelReason] = useState<CancellationReason>(
    student.cancellation_reason ?? "high_fees"
  );
  const [cancelCustom, setCancelCustom] = useState(
    student.cancellation_custom_reason ?? ""
  );
  const [cancelPathway, setCancelPathway] = useState<CancellationPathway | null>(
    student.cancellation_pathway ?? null
  );
  const [futureCondition, setFutureCondition] = useState(
    student.future_joiner_condition ?? ""
  );

  const canEditApplication = hasPermission(role, "students:update_application");
  const canEditComm = hasPermission(role, "students:update_communication");
  const canEditAssess = hasPermission(role, "students:update_assessment");
  const canRequestDemo = hasPermission(role, "students:request_demo");
  const canManageDemo = hasPermission(role, "students:manage_demo");
  const canEditOutcome = hasPermission(role, "students:update_outcome");
  const canEditQueryDetails =
    hasPermission(role, "queries:create") && Boolean(onEditQuery);
  const isAssessCoordinator = role === "assessment_coordinator";

  async function runUpdate(payload: Record<string, unknown>) {
    setLocalError(null);
    setSaving(true);
    try {
      return await onUpdateStudent(student.id, payload);
    } finally {
      setSaving(false);
    }
  }

  function runInstantUpdate(payload: Record<string, unknown>) {
    setLocalError(null);
    void onUpdateStudent(student.id, payload);
  }

  function toggleTab(tab: Exclude<SectionTab, null>) {
    setLocalError(null);
    if (tab === "comm") {
      setCommRemarksDraft(student.remarks ?? "");
    }
    if (tab === "outcome") {
      setCancelReason(student.cancellation_reason ?? "high_fees");
      setCancelCustom(student.cancellation_custom_reason ?? "");
      setCancelPathway(student.cancellation_pathway ?? null);
      setFutureCondition(student.future_joiner_condition ?? "");
    }
    setActiveTab(tab);
  }

  function toggleRemarksSection() {
    setLocalError(null);
    setShowRemarksSection((prev) => {
      const next = !prev;
      if (next) {
        setRemarksDraft(student.remarks ?? "");
        if (!student.remarks && canEditComm) {
          setEditingRemarks(true);
        } else {
          setEditingRemarks(false);
        }
      } else {
        setEditingRemarks(false);
      }
      return next;
    });
  }

  function toggleCancelReasonSection() {
    setLocalError(null);
    setShowCancelReasonSection((prev) => {
      const next = !prev;
      if (next) {
        setCancelReason(student.cancellation_reason ?? "high_fees");
        setCancelCustom(student.cancellation_custom_reason ?? "");
        setCancelPathway(student.cancellation_pathway ?? null);
        setFutureCondition(student.future_joiner_condition ?? "");
        setEditingCancelInline(!student.cancellation_reason && canEditOutcome);
      } else {
        setEditingCancelInline(false);
      }
      return next;
    });
  }

  function openInlineRemarksEditor() {
    setLocalError(null);
    setRemarksDraft(student.remarks ?? "");
    setShowRemarksSection(true);
    setEditingRemarks(true);
  }

  async function handleSaveInlineRemarks(event: FormEvent) {
    event.preventDefault();
    const ok = await runUpdate({ remarks: remarksDraft.trim() || null });
    if (ok) {
      setCommRemarksDraft(remarksDraft.trim());
      setEditingRemarks(false);
    }
  }

  async function handleSaveCommRemarks() {
    const ok = await runUpdate({ remarks: commRemarksDraft.trim() || null });
    if (ok) {
      setRemarksDraft(commRemarksDraft.trim());
    }
  }

  function openInlineCancelReasonEditor() {
    setLocalError(null);
    setCancelReason(student.cancellation_reason ?? "high_fees");
    setCancelCustom(student.cancellation_custom_reason ?? "");
    setCancelPathway(student.cancellation_pathway ?? null);
    setFutureCondition(student.future_joiner_condition ?? "");
    setShowCancelReasonSection(true);
    setEditingCancelInline(true);
  }

  async function handleAddNote(event: FormEvent) {
    event.preventDefault();
    if (!noteInput.trim()) return;
    const ok = await runUpdate({ new_communication_note: noteInput.trim() });
    if (ok) setNoteInput("");
  }

  async function handleSaveAssessment(targetStatus: AssessmentStatus) {
    if (targetStatus === "completed" && !enrolledLevel.trim()) {
      setLocalError("Please enter 'Level to be Enrolled' for the Assessment Report.");
      return;
    }

    await runUpdate({
      assessment_status: targetStatus,
      assessment_teacher_name: assessTeacher.trim() || null,
      assessment_scheduled_at: assessDate
        ? new Date(assessDate).toISOString()
        : null,
      assessment_enrolled_level: enrolledLevel.trim() || null,
      assessment_feedback: assessFeedback.trim() || null,
    });
  }

  async function handleRequestDemo() {
    await runUpdate({
      demo_status: "requested",
      demo_requested_at: demoRequestedDate
        ? new Date(demoRequestedDate).toISOString()
        : new Date().toISOString(),
    });
  }

  async function handleScheduleDemo() {
    if (!demoTeacher.trim()) {
      setLocalError("Please enter the Demo Teacher's Name.");
      return;
    }
    if (!demoScheduledDate) {
      setLocalError("Please select the Demo Class Date & Time.");
      return;
    }
    await runUpdate({
      demo_status: "scheduled",
      demo_teacher_name: demoTeacher.trim(),
      demo_scheduled_at: new Date(demoScheduledDate).toISOString(),
    });
  }

  async function handleMarkDemoFinished() {
    await runUpdate({
      demo_status: "finished",
      demo_finished_at: new Date().toISOString(),
      post_demo_feedback: postDemoFeedback.trim() || null,
    });
  }

  async function handleSavePostDemoFeedback() {
    await runUpdate({
      post_demo_feedback: postDemoFeedback.trim() || null,
    });
  }

  function handleSetOutcome(outcome: FinalOutcome) {
    if (outcome === "cancelled") {
      if (student.is_confirmed) {
        setLocalError("Clear Confirm status before marking Cancelled.");
        return;
      }
      setCancelReason(student.cancellation_reason ?? "high_fees");
      setCancelCustom(student.cancellation_custom_reason ?? "");
      setCancelPathway(student.cancellation_pathway ?? null);
      setFutureCondition(student.future_joiner_condition ?? "");
      setShowCancelForm(true);
      return;
    }
    setShowCancelForm(false);
    runInstantUpdate({ final_outcome: outcome });
  }

  function handleToggleConfirm() {
    if (!student.is_confirmed && student.final_outcome === "cancelled") {
      setLocalError(
        "Confirm cannot be combined with Cancelled. Reset outcome first."
      );
      return;
    }
    runInstantUpdate({ is_confirmed: !student.is_confirmed });
  }

  async function handleConfirmCancel(event: FormEvent) {
    event.preventDefault();
    if (cancelReason === "other" && !cancelCustom.trim()) {
      setLocalError("Please enter the custom cancellation reason.");
      return;
    }
    if (cancelPathway === "future_joiner" && !futureCondition.trim()) {
      setLocalError(
        "Please enter the exact condition required for Future Joiner enrollment."
      );
      return;
    }
    const ok = await runUpdate({
      final_outcome: "cancelled",
      cancellation_reason: cancelReason,
      cancellation_custom_reason:
        cancelReason === "other" ? cancelCustom.trim() : null,
      cancellation_pathway: cancelPathway,
      future_joiner_condition:
        cancelPathway === "future_joiner" ? futureCondition.trim() : null,
    });
    if (ok) {
      setEditingCancelInline(false);
    }
  }

  const parsedSelectedLevel = parseEnrollmentLevelNumber(enrolledLevel);

  const appMeta = APPLICATION_META[student.application_status];
  const commMeta = COMMUNICATION_META[student.communication_status];
  const assessMeta = ASSESSMENT_META[student.assessment_status];
  const demoMeta = DEMO_META[student.demo_status];
  const outcomeMeta = OUTCOME_META[student.final_outcome];
  const isOutcomeBlockingConfirm = student.final_outcome === "cancelled";
  const isCancelEditorOpen =
    showCancelForm || student.final_outcome === "cancelled";
  const formattedCancelReason =
    student.final_outcome === "cancelled"
      ? student.cancellation_reason
        ? student.cancellation_reason === "other" &&
          student.cancellation_custom_reason?.trim()
          ? `${CANCELLATION_REASON_LABELS[student.cancellation_reason]}: ${student.cancellation_custom_reason.trim()}`
          : CANCELLATION_REASON_LABELS[student.cancellation_reason]
        : "No reason recorded yet"
      : null;

  return (
    <article className="rounded-2xl border-2 border-slate-300/85 bg-white p-4 shadow-sm ring-1 ring-slate-900/[0.03] transition hover:border-slate-400/80">
      {/* Header Row: Student Name + Phone + Applied Toggle */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-lg font-bold text-slate-900">
              {student.student_name === "NA" ? (
                <span className="text-slate-500">Student {student.student_index} (NA)</span>
              ) : (
                student.student_name
              )}
            </h3>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              Age: {student.student_age || "NA"}
            </span>
            {totalInQuery > 1 && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                #{student.student_index} of {totalInQuery}
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
            <a
              href={`tel:${student.contact_number}`}
              className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-emerald-700 hover:underline"
            >
              <Phone className="h-4 w-4 shrink-0" />
              {student.contact_number}
            </a>
            <span className="text-xs text-slate-400">
              {new Date(student.created_at).toLocaleDateString()}
            </span>
            {student.is_confirmed && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${CONFIRM_META.badgeClass}`}
              >
                <BadgeCheck className="h-3 w-3" />
                {CONFIRM_META.label}
              </span>
            )}
            {student.communication_status === "in_progress" && (
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${commMeta.badgeClass}`}
              >
                {commMeta.label}
              </span>
            )}
            {student.final_outcome !== "pending" && (
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${outcomeMeta.badgeClass}`}
              >
                {outcomeMeta.label}
              </span>
            )}
            {student.final_outcome === "cancelled" &&
              student.cancellation_pathway && (
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    CANCELLATION_PATHWAY_META[student.cancellation_pathway]
                      .badgeClass
                  }`}
                >
                  {
                    CANCELLATION_PATHWAY_META[student.cancellation_pathway]
                      .label
                  }
                </span>
              )}
          </div>
        </div>

        {/* Edit Enquiry + Applied Toggle */}
        <div className="flex shrink-0 items-center gap-1.5">
          {canEditQueryDetails && onEditQuery && (
            <button
              type="button"
              onClick={() => onEditQuery(student.query_id)}
              aria-label={`Edit primary details for ${student.student_name}`}
              title="Edit contact number, name & student count"
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 active:scale-95"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Edit</span>
            </button>
          )}

          <button
            type="button"
            disabled={!canEditApplication}
            onClick={() =>
              runInstantUpdate({
                application_status:
                  student.application_status === "applied" ? "not_applied" : "applied",
              })
            }
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              appMeta.badgeClass
            } ${
              canEditApplication
                ? "cursor-pointer active:scale-95"
                : "cursor-default opacity-90"
            }`}
          >
            <FileCheck2 className="h-4 w-4" />
            {appMeta.label}
          </button>
        </div>
      </div>

      {/* Collapsible Trigger Pills for Remarks & Cancellation Reason */}
      {(Boolean(student.remarks) || canEditComm || student.final_outcome === "cancelled") && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {(Boolean(student.remarks) || canEditComm) && (
            <button
              type="button"
              onClick={toggleRemarksSection}
              aria-expanded={showRemarksSection}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                showRemarksSection
                  ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span>
                {student.remarks ? "View / Edit Remarks" : "Add Remarks"}
              </span>
              {student.remarks && (
                <span
                  aria-label="Has remarks"
                  className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                />
              )}
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                  showRemarksSection ? "rotate-180 text-emerald-700" : "text-slate-400"
                }`}
              />
            </button>
          )}

          {student.final_outcome === "cancelled" && (
            <button
              type="button"
              onClick={toggleCancelReasonSection}
              aria-expanded={showCancelReasonSection}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                showCancelReasonSection
                  ? "border-rose-500 bg-rose-50 text-rose-800"
                  : "border-rose-200 bg-rose-50/50 text-rose-700 hover:bg-rose-50"
              }`}
            >
              <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
              <span>
                {canEditOutcome
                  ? "Edit Cancellation Details"
                  : "View Cancellation Details"}
              </span>
              <span
                aria-label={
                  student.cancellation_reason
                    ? "Has cancellation reason"
                    : "Missing cancellation reason"
                }
                className={`h-2 w-2 shrink-0 rounded-full ${
                  student.cancellation_reason ? "bg-rose-500" : "bg-amber-500"
                }`}
              />
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                  showCancelReasonSection ? "rotate-180 text-rose-700" : "text-rose-400"
                }`}
              />
            </button>
          )}
        </div>
      )}

      {/* Full-Width Expanded Remarks Box */}
      {showRemarksSection && (
        <div className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          {editingRemarks ? (
            <form onSubmit={handleSaveInlineRemarks} className="w-full space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  Edit Remarks
                </label>
              </div>
              <textarea
                rows={3}
                value={remarksDraft}
                onChange={(e) => setRemarksDraft(e.target.value)}
                placeholder="Add or edit remarks (leave blank & save to clear)..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-emerald-600 focus:outline-none sm:text-sm"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[42px] rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  Save Remarks
                </button>
                <button
                  type="button"
                  onClick={() => setEditingRemarks(false)}
                  className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="w-full">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  Remarks
                </span>
                {canEditComm && (
                  <button
                    type="button"
                    onClick={openInlineRemarksEditor}
                    className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                )}
              </div>
              <p className="mt-1.5 w-full whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-700 sm:text-sm">
                {student.remarks?.trim() || "No remarks recorded yet."}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Full-Width Expanded Cancellation Details Box */}
      {showCancelReasonSection && student.final_outcome === "cancelled" && (
        <div className="mt-2.5 w-full rounded-xl border border-rose-200 bg-rose-50/60 p-3.5">
          {editingCancelInline && canEditOutcome ? (
            <form onSubmit={handleConfirmCancel} className="w-full space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold uppercase tracking-wide text-rose-800">
                  Edit Cancellation &amp; Re-engagement Pathway
                </label>
              </div>
              <select
                value={cancelReason}
                onChange={(e) =>
                  setCancelReason(e.target.value as CancellationReason)
                }
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 sm:text-sm"
              >
                {CANCELLATION_REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>

              {cancelReason === "other" && (
                <input
                  type="text"
                  required
                  value={cancelCustom}
                  onChange={(e) => setCancelCustom(e.target.value)}
                  placeholder="Enter custom cancellation reason..."
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 sm:text-sm"
                />
              )}

              <CancellationPathwaySelector
                idPrefix={`inline-${student.id}`}
                selectedPathway={cancelPathway}
                futureJoinerCondition={futureCondition}
                onSelectPathway={(next) => {
                  setCancelPathway(next);
                  if (next !== "future_joiner") {
                    setFutureCondition("");
                  }
                }}
                onChangeCondition={setFutureCondition}
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[42px] rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                >
                  Save Cancellation Details
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCancelInline(false)}
                  className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="w-full space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-rose-800">
                  Cancellation Details
                </span>
                {canEditOutcome && (
                  <button
                    type="button"
                    onClick={openInlineCancelReasonEditor}
                    className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                )}
              </div>
              <p className="w-full whitespace-normal break-words text-xs leading-relaxed text-rose-900 sm:text-sm">
                <strong className="font-semibold">Reason:</strong>{" "}
                {formattedCancelReason}
              </p>

              <div className="w-full rounded-lg border border-rose-200/70 bg-white/80 p-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    Re-engagement Pathway:
                  </span>
                  {student.cancellation_pathway ? (
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        CANCELLATION_PATHWAY_META[student.cancellation_pathway]
                          .badgeClass
                      }`}
                    >
                      {
                        CANCELLATION_PATHWAY_META[student.cancellation_pathway]
                          .label
                      }
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">
                      None assigned yet
                    </span>
                  )}
                </div>
                {student.cancellation_pathway === "future_joiner" && (
                  <p className="mt-1.5 w-full whitespace-normal break-words text-xs leading-relaxed text-amber-900">
                    <strong className="font-semibold">
                      Condition Required:
                    </strong>{" "}
                    {student.future_joiner_condition?.trim() ||
                      "No condition logged"}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Compact Card Action Row: Update Status + Direct WhatsApp Chat */}
      <div className="mt-3 flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => {
            setLocalError(null);
            setIsExpanded((prev) => {
              const next = !prev;
              if (next) {
                setCommRemarksDraft(student.remarks ?? "");
                setCancelReason(student.cancellation_reason ?? "high_fees");
                setCancelCustom(student.cancellation_custom_reason ?? "");
                setCancelPathway(student.cancellation_pathway ?? null);
                setFutureCondition(student.future_joiner_condition ?? "");
              }
              return next;
            });
          }}
          aria-expanded={isExpanded}
          className={`flex min-h-[48px] flex-1 items-center justify-between rounded-xl border px-4 py-2.5 text-sm font-semibold transition active:scale-[0.99] ${
            isExpanded
              ? "border-emerald-600 bg-emerald-50 text-emerald-900"
              : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
          }`}
        >
          <span>{isExpanded ? "Hide Status Options" : "Update Status"}</span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 transition-transform ${
              isExpanded ? "rotate-180 text-emerald-700" : "text-slate-500"
            }`}
          />
        </button>

        <WhatsAppButton
          phoneNumber={student.contact_number}
          studentName={student.student_name}
        />
      </div>

      {localError && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {localError}
        </div>
      )}

      {/* Expanded Status Tabs & Sub-forms */}
      {isExpanded && (
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
          {/* Confirm Multi-Select Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/40 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800">Confirm Status</p>
              <p className="text-[11px] text-slate-500">
                {isOutcomeBlockingConfirm
                  ? "Disabled while Cancelled"
                  : "Combine with Applied, Not Applied, Communication in Progress, Enrolled, or Not Enrolled"}
              </p>
            </div>
            <button
              type="button"
              disabled={!canEditOutcome || isOutcomeBlockingConfirm}
              aria-pressed={student.is_confirmed}
              onClick={handleToggleConfirm}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
                student.is_confirmed
                  ? CONFIRM_META.activeButtonClass
                  : isOutcomeBlockingConfirm
                  ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-60"
                  : "border-blue-300 bg-white text-blue-700 hover:bg-blue-50"
              }`}
            >
              <BadgeCheck className="h-4 w-4" />
              {student.is_confirmed ? "Confirmed" : "Mark Confirm"}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => toggleTab("comm")}
              className={`flex min-h-[48px] items-center justify-center rounded-xl px-3 py-2 text-center text-xs font-semibold transition active:scale-[0.98] ${
                activeTab === "comm"
                  ? "ring-2 ring-sky-500 " + commMeta.badgeClass
                  : commMeta.badgeClass
              }`}
            >
              <span className="truncate">{commMeta.label}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleTab("assess")}
              className={`flex min-h-[48px] items-center justify-center rounded-xl px-3 py-2 text-center text-xs font-semibold transition active:scale-[0.98] ${
                activeTab === "assess"
                  ? "ring-2 ring-indigo-500 " + assessMeta.badgeClass
                  : assessMeta.badgeClass
              }`}
            >
              <span className="truncate">{assessMeta.label}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleTab("demo")}
              className={`flex min-h-[48px] items-center justify-center rounded-xl px-3 py-2 text-center text-xs font-semibold transition active:scale-[0.98] ${
                activeTab === "demo"
                  ? "ring-2 ring-violet-500 " + demoMeta.badgeClass
                  : demoMeta.badgeClass
              }`}
            >
              <span className="truncate">{demoMeta.label}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleTab("outcome")}
              className={`flex min-h-[48px] items-center justify-center rounded-xl px-3 py-2 text-center text-xs font-semibold transition active:scale-[0.98] ${
                activeTab === "outcome"
                  ? "ring-2 ring-emerald-500 " + outcomeMeta.badgeClass
                  : outcomeMeta.badgeClass
              }`}
            >
              <span className="truncate">{outcomeMeta.label}</span>
            </button>
          </div>

          {/* Sub-form 1: Communication In Progress + Quick Notes */}
          {activeTab === "comm" && (
            <div className="space-y-3 rounded-xl border border-sky-100 bg-sky-50/40 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Communication Status
                </span>
                {!canEditComm && (
                  <span className="text-[11px] text-slate-400">Read-only</span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(
                  [
                    { value: "pending", label: "Not Contacted" },
                    { value: "in_progress", label: "Communication In Progress" },
                    { value: "completed", label: "Completed" },
                  ] as Array<{ value: CommunicationStatus; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={!canEditComm}
                    onClick={() =>
                      runInstantUpdate({ communication_status: opt.value })
                    }
                    className={`min-h-[48px] rounded-xl border px-2 py-2 text-xs font-semibold transition active:scale-[0.98] ${
                      student.communication_status === opt.value
                        ? "border-sky-600 bg-sky-600 text-white"
                        : "border-slate-300 bg-white text-slate-700"
                    } disabled:opacity-60`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

          {canEditComm && (
            <div className="space-y-2 rounded-xl border border-sky-200/80 bg-white p-3">
              <label className="block text-xs font-bold text-slate-700">
                Remarks (Editable)
              </label>
              <textarea
                rows={2}
                value={commRemarksDraft}
                onChange={(e) => setCommRemarksDraft(e.target.value)}
                placeholder="Add or edit query remarks (leave blank & save to clear)..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-base text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none sm:text-sm"
              />
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveCommRemarks}
                className="min-h-[42px] rounded-xl border border-sky-600 bg-white px-3.5 text-xs font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-50"
              >
                Save Remarks
              </button>
            </div>
          )}

          {canEditComm && (
            <form onSubmit={handleAddNote} className="flex gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Add quick call / WhatsApp note..."
                className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-sky-500 focus:outline-none sm:text-sm"
              />
              <button
                type="submit"
                disabled={saving || !noteInput.trim()}
                className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
              >
                <MessageSquarePlus className="h-4 w-4" />
                Add
              </button>
            </form>
          )}

          {student.communication_notes.length > 0 && (
            <ul className="space-y-2">
              {student.communication_notes.map((n) => (
                <li
                  key={n.id}
                  className="rounded-xl border border-slate-200 bg-white p-2.5 text-xs"
                >
                  <p className="text-slate-800">{n.text}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {n.author_name} · {new Date(n.created_at).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Expandable Section 2: Assessment Flow */}
      {activeTab === "assess" && (
        <div className="mt-3 space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-indigo-900">
              <ClipboardCheck className="h-4 w-4 text-indigo-600" />
              Assessment Flow
            </span>
            {!canEditAssess && (
              <span className="text-[11px] text-slate-400">Read-only</span>
            )}
          </div>

          {!isAssessCoordinator && canEditAssess && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => runInstantUpdate({ assessment_status: "pending" })}
                className={`min-h-[48px] rounded-xl border px-3 py-2 text-xs font-semibold transition active:scale-[0.98] ${
                  student.assessment_status === "pending"
                    ? "border-amber-600 bg-amber-500 text-white"
                    : "border-slate-300 bg-white text-slate-700"
                }`}
              >
                Mark Assessment Pending
              </button>
              <button
                type="button"
                onClick={() => runInstantUpdate({ assessment_status: "none" })}
                className={`min-h-[48px] rounded-xl border px-3 py-2 text-xs font-semibold transition active:scale-[0.98] ${
                  student.assessment_status === "none"
                    ? "border-slate-700 bg-slate-700 text-white"
                    : "border-slate-300 bg-white text-slate-700"
                }`}
              >
                No Assessment Needed
              </button>
            </div>
          )}

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Assessment Teacher Name
              </label>
              <input
                type="text"
                disabled={!canEditAssess}
                value={assessTeacher}
                onChange={(e) => setAssessTeacher(e.target.value)}
                placeholder="e.g., Shameel Hudawi"
                className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3 text-base disabled:bg-slate-100 sm:text-sm"
              />
              {canEditAssess && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {["Shameel Hudawi", "Sharafudheen Hudawi"].map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setAssessTeacher(name)}
                      className="min-h-[32px] rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
                    >
                      + {name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Assessment Date &amp; Time
              </label>
              <input
                type="datetime-local"
                disabled={!canEditAssess}
                value={assessDate}
                onChange={(e) => setAssessDate(e.target.value)}
                className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3 text-base disabled:bg-slate-100 sm:text-sm"
              />
            </div>

            {canEditAssess && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveAssessment("scheduled")}
                className="min-h-[48px] w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Save Assessment Scheduled
              </button>
            )}
          </div>

          {/* Assessment Report */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Assessment Report
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Level to be Enrolled *
              </label>
              <input
                type="text"
                disabled={!canEditAssess}
                value={enrolledLevel}
                onChange={(e) => setEnrolledLevel(e.target.value)}
                placeholder="e.g., Level 2 — Tajweed Foundation"
                className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3 text-base disabled:bg-slate-100 sm:text-sm"
              />
              {canEditAssess && (
                <div className="mt-2">
                  <p className="mb-1 text-[11px] font-medium text-slate-500">
                    Quick select Level 1–14:
                  </p>
                  <div className="grid grid-cols-7 gap-1.5">
                    {ENROLLMENT_LEVELS.map((lvl) => {
                      const active = parsedSelectedLevel === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() =>
                            setEnrolledLevel(formatEnrollmentLevelLabel(lvl))
                          }
                          className={`min-h-[34px] rounded-lg border text-xs font-semibold transition active:scale-95 ${
                            active
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700"
                          }`}
                        >
                          L{lvl}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Additional Assessment Feedback
              </label>
              <textarea
                rows={2}
                disabled={!canEditAssess}
                value={assessFeedback}
                onChange={(e) => setAssessFeedback(e.target.value)}
                placeholder="Pronunciation, fluency, recitation observations..."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-base disabled:bg-slate-100 sm:text-sm"
              />
            </div>

            {canEditAssess && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveAssessment("completed")}
                className="min-h-[48px] w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                Submit Assessment Report
              </button>
            )}
          </div>
        </div>
      )}

      {/* Expandable Section 3: Demo Flow */}
      {activeTab === "demo" && (
        <div className="mt-3 space-y-3 rounded-xl border border-violet-100 bg-violet-50/40 p-3.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-violet-900">
              <CalendarClock className="h-4 w-4 text-violet-600" />
              Demo Flow
            </span>
          </div>

          {/* Step 1: Requested Demo (Enquiry Officer / Admin) */}
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-700">
                1. Requested Demo (Enquiry Team)
              </p>
              {!canRequestDemo && (
                <span className="text-[11px] text-slate-400">Enquiry Officer only</span>
              )}
            </div>
            <input
              type="datetime-local"
              disabled={!canRequestDemo}
              value={demoRequestedDate}
              onChange={(e) => setDemoRequestedDate(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-slate-300 px-3 text-base disabled:bg-slate-100 sm:text-sm"
            />
            {canRequestDemo && (
              <button
                type="button"
                disabled={saving}
                onClick={handleRequestDemo}
                className="min-h-[48px] w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
              >
                Mark Requested Demo
              </button>
            )}
          </div>

          {/* Step 2: Demo Scheduled (Demo Coordinators / Admin) */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-700">
                2. Schedule Demo (Demo Coordinators)
              </p>
              {!canManageDemo && (
                <span className="text-[11px] text-slate-400">Read-only</span>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Demo Teacher&apos;s Name
              </label>
              <input
                type="text"
                disabled={!canManageDemo}
                value={demoTeacher}
                onChange={(e) => setDemoTeacher(e.target.value)}
                placeholder="e.g., Abdul Fathah Hudawi"
                className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3 text-base disabled:bg-slate-100 sm:text-sm"
              />
              {canManageDemo && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {["Abdul Fathah Hudawi", "Ali Akbar Hudawi"].map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setDemoTeacher(name)}
                      className="min-h-[32px] rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-medium text-violet-700 hover:bg-violet-100"
                    >
                      + {name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Demo Class Date &amp; Time
              </label>
              <input
                type="datetime-local"
                disabled={!canManageDemo}
                value={demoScheduledDate}
                onChange={(e) => setDemoScheduledDate(e.target.value)}
                className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3 text-base disabled:bg-slate-100 sm:text-sm"
              />
            </div>

            {canManageDemo && (
              <button
                type="button"
                disabled={saving}
                onClick={handleScheduleDemo}
                className="min-h-[48px] w-full rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
              >
                Save Demo Scheduled
              </button>
            )}
          </div>

          {/* Step 3: Demo Finished + Post-Demo Feedback */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-xs font-bold text-slate-700">
              3. Demo Completion &amp; Post-Demo Feedback
            </p>
            <textarea
              rows={3}
              disabled={!canManageDemo}
              value={postDemoFeedback}
              onChange={(e) => setPostDemoFeedback(e.target.value)}
              placeholder="Parent response, student engagement, recommended batch..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base disabled:bg-slate-100 sm:text-sm"
            />
            {canManageDemo && (
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleMarkDemoFinished}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Mark Demo Finished
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSavePostDemoFeedback}
                  className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Save Feedback Only
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Expandable Section 4: Final Outcome & Cancellation */}
      {activeTab === "outcome" && (
        <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
              <UserCheck className="h-4 w-4 text-emerald-600" />
              Final Outcome
            </span>
            {!canEditOutcome && (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <ShieldAlert className="h-3.5 w-3.5" />
                Enquiry Officer / Admin only
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              type="button"
              disabled={!canEditOutcome || isOutcomeBlockingConfirm}
              aria-pressed={student.is_confirmed}
              onClick={handleToggleConfirm}
              className={`inline-flex min-h-[48px] items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                student.is_confirmed
                  ? CONFIRM_META.activeButtonClass
                  : isOutcomeBlockingConfirm
                  ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-55"
                  : "border-slate-300 bg-white text-slate-700 hover:border-blue-400"
              }`}
            >
              <BadgeCheck className="h-3.5 w-3.5" />
              Confirm
            </button>

            <button
              type="button"
              disabled={!canEditOutcome}
              onClick={() => handleSetOutcome("enrolled")}
              className={`inline-flex min-h-[48px] items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition active:scale-[0.98] ${
                student.final_outcome === "enrolled"
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-slate-300 bg-white text-slate-700"
              } disabled:opacity-60`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Enrolled
            </button>

            <button
              type="button"
              disabled={!canEditOutcome}
              onClick={() => handleSetOutcome("not_enrolled")}
              className={`min-h-[48px] rounded-xl border px-2 py-2 text-xs font-semibold transition active:scale-[0.98] ${
                student.final_outcome === "not_enrolled"
                  ? "border-orange-600 bg-orange-500 text-white"
                  : "border-slate-300 bg-white text-slate-700"
              } disabled:opacity-60`}
            >
              Not Enrolled
            </button>

            <button
              type="button"
              disabled={!canEditOutcome || student.is_confirmed}
              onClick={() => handleSetOutcome("cancelled")}
              className={`inline-flex min-h-[48px] items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                student.final_outcome === "cancelled" || showCancelForm
                  ? "border-rose-600 bg-rose-600 text-white"
                  : student.is_confirmed
                  ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-55"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              <XCircle className="h-3.5 w-3.5" />
              Cancelled
            </button>
          </div>

          {(student.is_confirmed || student.final_outcome !== "pending") &&
            canEditOutcome && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>
                  {student.is_confirmed
                    ? "Cancelled is disabled while Confirm is active."
                    : isOutcomeBlockingConfirm
                    ? "Confirm is disabled while Cancelled is active."
                    : "Outcome recorded."}
                </span>
                {student.final_outcome !== "pending" && (
                  <button
                    type="button"
                    onClick={() => handleSetOutcome("pending")}
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    Reset Outcome to In Pipeline
                  </button>
                )}
              </div>
            )}

          {isCancelEditorOpen && (
            <form
              onSubmit={handleConfirmCancel}
              className="space-y-3 rounded-xl border border-rose-200 bg-white p-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {student.final_outcome === "cancelled"
                    ? "Edit Reason of Cancellation *"
                    : "Reason of Cancellation *"}
                </label>
                <select
                  disabled={!canEditOutcome}
                  value={cancelReason}
                  onChange={(e) =>
                    setCancelReason(e.target.value as CancellationReason)
                  }
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base disabled:bg-slate-100 sm:text-sm"
                >
                  {CANCELLATION_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              {cancelReason === "other" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Custom Cancellation Reason *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!canEditOutcome}
                    value={cancelCustom}
                    onChange={(e) => setCancelCustom(e.target.value)}
                    placeholder="Enter specific reason..."
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3 text-base disabled:bg-slate-100 sm:text-sm"
                  />
                </div>
              )}

              <CancellationPathwaySelector
                idPrefix={`outcome-${student.id}`}
                selectedPathway={cancelPathway}
                futureJoinerCondition={futureCondition}
                disabled={!canEditOutcome}
                onSelectPathway={(next) => {
                  setCancelPathway(next);
                  if (next !== "future_joiner") {
                    setFutureCondition("");
                  }
                }}
                onChangeCondition={setFutureCondition}
              />

              {canEditOutcome && (
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[48px] w-full rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                >
                  {student.final_outcome === "cancelled"
                    ? "Update Cancellation Details"
                    : "Save Cancellation"}
                </button>
              )}
            </form>
          )}
        </div>
      )}
        </div>
      )}
    </article>
  );
}

export const StudentCard = memo(StudentCardInner);
