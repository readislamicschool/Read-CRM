"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRightLeft,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Filter,
  LayoutGrid,
  List,
  Phone,
  Plus,
  Search,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import type {
  AppRole,
  ApplicationStatus,
  BatchSizePreference,
  dirasaTransfer,
  Lead,
  LeadPipelineStage,
  LeadSession,
  LeadSource,
  ProgramType,
  RejectionReason,
  SessionType,
  Teacher,
} from "@/types/database";
import { canModifyRecord, hasPermission } from "@/lib/rbac";
import {
  APPLICATION_STATUS_META,
  BATCH_SIZE_LABELS,
  BATCH_SIZE_OPTIONS,
  ENROLLMENT_BLOCKED_MESSAGE,
  LEAD_SOURCE_OPTIONS,
  PIPELINE_STAGE_MAP,
  PIPELINE_STAGES,
  PROGRAM_LABELS,
  PROGRAM_OPTIONS,
  REJECTION_REASON_LABELS,
  REJECTION_REASONS,
  SESSION_TYPE_LABELS,
} from "@/lib/leads-constants";
import { RoleGate } from "./RoleGate";

interface LeadsManagerProps {
  initialLeads: Lead[];
  initialSessions: LeadSession[];
  initialTransfers: dirasaTransfer[];
  teachers: Teacher[];
  role: AppRole;
  currentUserId: string;
  supabaseConfigured: boolean;
}

export function LeadsManager({
  initialLeads,
  initialSessions,
  initialTransfers,
  teachers,
  role,
  currentUserId,
  supabaseConfigured,
}: LeadsManagerProps) {
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [sessions, setSessions] = useState<LeadSession[]>(initialSessions);
  const [transfers, setTransfers] = useState<dirasaTransfer[]>(initialTransfers);

  const [viewMode, setViewMode] = useState<"board" | "table" | "dirasa">("board");
  const [mobileBoardStage, setMobileBoardStage] = useState<LeadPipelineStage>("new_inquiry");
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [programFilter, setProgramFilter] = useState<string>("all");
  const [applicationFilter, setApplicationFilter] = useState<string>("all");
  const [showInquiryForm, setShowInquiryForm] = useState(false);

  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  // Lead Detail Drawer state
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const detailLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );

  // Inquiry form state
  const [studentName, setStudentName] = useState("");
  const [studentAge, setStudentAge] = useState("8");
  const [guardianName, setGuardianName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [timezone, setTimezone] = useState("America/New_York");
  const [program, setProgram] = useState<ProgramType>("online_madrasa");
  const [batchSize, setBatchSize] = useState<BatchSizePreference>("micro_batch_1_5");
  const [source, setSource] = useState<LeadSource>("website");
  const [applicationStatus, setApplicationStatus] =
    useState<ApplicationStatus>("not_applied");
  const [notes, setNotes] = useState("");

  // Rejection modal state
  const [rejectingLead, setRejectingLead] = useState<Lead | null>(null);
  const [rejectionReason, setRejectionReason] = useState<RejectionReason>("high_fees");
  const [rejectionNotes, setRejectionNotes] = useState("");

  // Session booking modal state
  const [schedulingLead, setSchedulingLead] = useState<Lead | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [sessionType, setSessionType] = useState<SessionType>("assessment");
  const [teacherId, setTeacherId] = useState<string>(teachers[0]?.id ?? "");
  const [scheduledAt, setScheduledAt] = useState(() => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setMinutes(0, 0, 0);
    return tomorrow.toISOString().slice(0, 16);
  });
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [meetingLink, setMeetingLink] = useState("https://meet.readschool.org/trial-room");
  const [sessionNotes, setSessionNotes] = useState("");

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (stageFilter !== "all" && lead.pipeline_stage !== stageFilter) return false;
      if (programFilter !== "all" && lead.program !== programFilter) return false;
      if (
        applicationFilter !== "all" &&
        lead.application_status !== applicationFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        lead.student_name.toLowerCase().includes(q) ||
        lead.guardian_name.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        (lead.email ?? "").toLowerCase().includes(q)
      );
    });
  }, [leads, search, stageFilter, programFilter, applicationFilter]);

  const metrics = useMemo(() => {
    const dirasaCount = leads.filter((l) => l.routed_to === "dirasa").length;
    const rejectedLeads = leads.filter((l) => l.pipeline_stage === "rejected");
    const scheduledCount = leads.filter(
      (l) =>
        l.pipeline_stage === "assessment_scheduled" ||
        l.pipeline_stage === "demo_scheduled"
    ).length;
    const enrolledCount = leads.filter((l) => l.pipeline_stage === "enrolled").length;
    const appliedCount = leads.filter((l) => l.application_status === "applied").length;

    return {
      total: leads.length,
      scheduled: scheduledCount,
      dirasa: dirasaCount,
      enrolled: enrolledCount,
      rejected: rejectedLeads.length,
      applied: appliedCount,
    };
  }, [leads]);

  async function handleCreateInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBanner(null);
    setSubmitting(true);

    try {
      if (!supabaseConfigured) {
        const now = new Date().toISOString();
        const isOneOnOne = batchSize === "one_on_one";
        const newLead: Lead = {
          id: `lead-preview-${Date.now()}`,
          student_name: studentName.trim(),
          student_age: Number(studentAge),
          guardian_name: guardianName.trim(),
          email: email.trim() || null,
          phone: phone.trim(),
          timezone,
          program,
          batch_size: batchSize,
          source,
          pipeline_stage: isOneOnOne ? "transferred_dirasa" : "new_inquiry",
          application_status: applicationStatus,
          application_date: applicationStatus === "applied" ? now : null,
          rejection_reason: null,
          rejection_notes: null,
          rejected_at: null,
          routed_to: isOneOnOne ? "dirasa" : "read_school",
          routing_status: isOneOnOne ? "transferred" : "none",
          routing_reason: isOneOnOne
            ? "Student inquiry selected 1-on-1 private tutoring batch size."
            : null,
          routed_at: isOneOnOne ? now : null,
          notes: notes.trim() || null,
          owner_id: currentUserId,
          created_at: now,
          updated_at: now,
        };
        setLeads((prev) => [newLead, ...prev]);

        if (isOneOnOne) {
          setTransfers((prev) => [
            {
              id: `dt-preview-${Date.now()}`,
              lead_id: newLead.id,
              trigger_reason: "inquiry_1on1_batch",
              payload: {
                student_name: newLead.student_name,
                student_age: newLead.student_age,
                program: newLead.program,
              },
              delivery_status: "transferred",
              external_reference: `DER-${Date.now().toString().slice(-6)}`,
              created_at: now,
            },
            ...prev,
          ]);
        }

        setBanner({
          type: "success",
          text: isOneOnOne
            ? `${newLead.student_name}'s 1-on-1 inquiry was automatically routed to Dirasa.`
            : `Inquiry for ${newLead.student_name} added to New Inquiry.`,
        });
      } else {
        const res = await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            student_name: studentName,
            student_age: Number(studentAge),
            guardian_name: guardianName,
            phone,
            email: email || null,
            timezone,
            program,
            batch_size: batchSize,
            source,
            application_status: applicationStatus,
            notes: notes || null,
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          setBanner({ type: "error", text: payload.error || "Failed to capture inquiry" });
          return;
        }
        setLeads((prev) => [payload.lead, ...prev]);
        if (payload.transfer) {
          setTransfers((prev) => [payload.transfer, ...prev]);
        }
        setBanner({
          type: "success",
          text: payload.routedTodirasa
            ? `${payload.lead.student_name} requested 1-on-1 and was automatically routed to Dirasa.`
            : `Inquiry for ${payload.lead.student_name} captured successfully.`,
        });
      }

      setStudentName("");
      setStudentAge("8");
      setGuardianName("");
      setPhone("");
      setEmail("");
      setNotes("");
      setProgram("online_madrasa");
      setBatchSize("micro_batch_1_5");
      setApplicationStatus("not_applied");
      setShowInquiryForm(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleApplicationStatus(lead: Lead) {
    const nextStatus: ApplicationStatus =
      lead.application_status === "applied" ? "not_applied" : "applied";

    if (nextStatus === "not_applied" && lead.pipeline_stage === "enrolled") {
      setBanner({
        type: "error",
        text: "Cannot revert to Not Applied while the student is Enrolled. Change their stage first.",
      });
      return;
    }

    setBanner(null);
    if (!supabaseConfigured) {
      const now = new Date().toISOString();
      setLeads((prev) =>
        prev.map((l) =>
          l.id === lead.id
            ? {
                ...l,
                application_status: nextStatus,
                application_date: nextStatus === "applied" ? now : null,
              }
            : l
        )
      );
      setBanner({
        type: "success",
        text: `${lead.student_name} marked as ${
          nextStatus === "applied" ? "Applied" : "Not Applied"
        }.`,
      });
      return;
    }

    const res = await fetch(`/api/leads/${lead.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ application_status: nextStatus }),
    });
    const payload = await res.json();
    if (!res.ok) {
      setBanner({
        type: "error",
        text: payload.error || "Failed to update application status",
      });
      return;
    }
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? payload.lead : l)));
    setBanner({
      type: "success",
      text: `${lead.student_name} marked as ${
        nextStatus === "applied" ? "Applied" : "Not Applied"
      }.`,
    });
  }

  async function handleStageChange(lead: Lead, nextStage: LeadPipelineStage) {
    if (nextStage === "rejected") {
      setRejectingLead(lead);
      return;
    }

    if (nextStage === "enrolled" && lead.application_status !== "applied") {
      setBanner({ type: "error", text: ENROLLMENT_BLOCKED_MESSAGE });
      return;
    }

    setBanner(null);
    if (!supabaseConfigured) {
      const now = new Date().toISOString();
      const isDirasa = nextStage === "transferred_dirasa";
      setLeads((prev) =>
        prev.map((l) =>
          l.id === lead.id
            ? {
                ...l,
                pipeline_stage: nextStage,
                ...(isDirasa && {
                  routed_to: "dirasa",
                  routing_status: "transferred",
                  routed_at: l.routed_at ?? now,
                }),
              }
            : l
        )
      );
      setBanner({
        type: "success",
        text: `${lead.student_name} moved to ${PIPELINE_STAGE_MAP[nextStage].label}.`,
      });
      return;
    }

    const res = await fetch(`/api/leads/${lead.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pipeline_stage: nextStage,
        ...(nextStage === "transferred_dirasa" && { manual_dirasa_transfer: true }),
      }),
    });
    const payload = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: payload.error || "Failed to update stage" });
      return;
    }
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? payload.lead : l)));
    if (payload.transfer) {
      setTransfers((prev) => [payload.transfer, ...prev]);
    }
    setBanner({
      type: "success",
      text: `${lead.student_name} moved to ${PIPELINE_STAGE_MAP[nextStage].label}.`,
    });
  }

  async function handleDirectEnrollment(lead: Lead, fromModal = false) {
    if (lead.application_status !== "applied") {
      if (fromModal) {
        setModalError(ENROLLMENT_BLOCKED_MESSAGE);
      }
      setBanner({ type: "error", text: ENROLLMENT_BLOCKED_MESSAGE });
      return;
    }

    setBanner(null);
    setModalError(null);
    setSubmitting(true);

    try {
      if (!supabaseConfigured) {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === lead.id ? { ...l, pipeline_stage: "enrolled" } : l
          )
        );
        setBanner({
          type: "success",
          text: `${lead.student_name} directly enrolled (skipped assessment & demo).`,
        });
        if (fromModal) setSchedulingLead(null);
        return;
      }

      const res = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direct_enroll: true }),
      });
      const payload = await res.json();
      if (!res.ok) {
        const msg = payload.error || "Failed to enroll student";
        if (fromModal) setModalError(msg);
        setBanner({ type: "error", text: msg });
        return;
      }
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? payload.lead : l)));
      setBanner({
        type: "success",
        text: `${lead.student_name} directly enrolled (skipped assessment & demo).`,
      });
      if (fromModal) setSchedulingLead(null);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitRejection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rejectingLead) return;
    setBanner(null);
    setSubmitting(true);

    try {
      const triggersdirasa = rejectionReason === "explicit_1on1_request";
      if (!supabaseConfigured) {
        const now = new Date().toISOString();
        setLeads((prev) =>
          prev.map((l) =>
            l.id === rejectingLead.id
              ? {
                  ...l,
                  rejection_reason: rejectionReason,
                  rejection_notes: rejectionNotes.trim() || null,
                  rejected_at: now,
                  pipeline_stage: triggersdirasa ? "transferred_dirasa" : "rejected",
                  routed_to: triggersdirasa ? "dirasa" : l.routed_to,
                  routing_status: triggersdirasa ? "transferred" : l.routing_status,
                  routing_reason: triggersdirasa
                    ? "Lead rejected group classes with explicit 1-on-1 request."
                    : l.routing_reason,
                  routed_at: triggersdirasa ? now : l.routed_at,
                }
              : l
          )
        );
        if (triggersdirasa) {
          setTransfers((prev) => [
            {
              id: `dt-rej-${Date.now()}`,
              lead_id: rejectingLead.id,
              trigger_reason: "explicit_1on1_rejection",
              payload: {
                student_name: rejectingLead.student_name,
                rejection_reason: rejectionReason,
              },
              delivery_status: "transferred",
              external_reference: `DER-${Date.now().toString().slice(-6)}`,
              created_at: now,
            },
            ...prev,
          ]);
        }
        setBanner({
          type: "success",
          text: triggersdirasa
            ? `${rejectingLead.student_name} had an explicit 1-on-1 request and was automatically transferred to Dirasa.`
            : `Rejection recorded for ${rejectingLead.student_name} (${REJECTION_REASON_LABELS[rejectionReason]}).`,
        });
      } else {
        const res = await fetch(`/api/leads/${rejectingLead.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pipeline_stage: "rejected",
            rejection_reason: rejectionReason,
            rejection_notes: rejectionNotes || null,
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          setBanner({ type: "error", text: payload.error || "Failed to record rejection" });
          return;
        }
        setLeads((prev) =>
          prev.map((l) => (l.id === rejectingLead.id ? payload.lead : l))
        );
        if (payload.transfer) {
          setTransfers((prev) => [payload.transfer, ...prev]);
        }
        setBanner({
          type: "success",
          text: payload.routedTodirasa
            ? `${payload.lead.student_name} requested 1-on-1 and was automatically transferred to Dirasa.`
            : `Rejection recorded for ${payload.lead.student_name}.`,
        });
      }

      setRejectingLead(null);
      setRejectionNotes("");
    } finally {
      setSubmitting(false);
    }
  }

  function openBookingModal(lead: Lead) {
    setModalError(null);
    setSchedulingLead(lead);
  }

  async function handleScheduleSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!schedulingLead) return;
    setBanner(null);
    setModalError(null);
    setSubmitting(true);

    const selectedTeacher = teachers.find((t) => t.id === teacherId);
    const teacherName = selectedTeacher?.full_name ?? "Assigned Teacher";

    try {
      const isoScheduledAt = new Date(scheduledAt).toISOString();
      const nextStage: LeadPipelineStage =
        schedulingLead.pipeline_stage === "enrolled"
          ? "enrolled"
          : sessionType === "assessment"
          ? "assessment_scheduled"
          : "demo_scheduled";

      if (!supabaseConfigured) {
        const newSession: LeadSession = {
          id: `ses-preview-${Date.now()}`,
          lead_id: schedulingLead.id,
          session_type: sessionType,
          teacher_id: selectedTeacher?.id ?? null,
          teacher_name: teacherName,
          scheduled_at: isoScheduledAt,
          duration_minutes: Number(durationMinutes) || 30,
          meeting_link: meetingLink.trim() || null,
          status: "scheduled",
          notes: sessionNotes.trim() || null,
          created_by: currentUserId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setSessions((prev) => [...prev, newSession]);
        setLeads((prev) =>
          prev.map((l) =>
            l.id === schedulingLead.id ? { ...l, pipeline_stage: nextStage } : l
          )
        );
        setBanner({
          type: "success",
          text: `Scheduled ${SESSION_TYPE_LABELS[sessionType]} for ${schedulingLead.student_name} with ${teacherName}.`,
        });
      } else {
        const res = await fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lead_id: schedulingLead.id,
            session_type: sessionType,
            teacher_id: selectedTeacher?.id ?? null,
            teacher_name: teacherName,
            scheduled_at: isoScheduledAt,
            duration_minutes: Number(durationMinutes) || 30,
            meeting_link: meetingLink || null,
            notes: sessionNotes || null,
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          setModalError(payload.error || "Failed to schedule session");
          return;
        }
        setSessions((prev) => [...prev, payload.session]);
        setLeads((prev) =>
          prev.map((l) =>
            l.id === schedulingLead.id
              ? { ...l, pipeline_stage: payload.updatedLeadStage }
              : l
          )
        );
        setBanner({
          type: "success",
          text: `Scheduled ${SESSION_TYPE_LABELS[sessionType]} for ${schedulingLead.student_name} with ${teacherName}.`,
        });
      }

      setSchedulingLead(null);
      setSessionNotes("");
    } finally {
      setSubmitting(false);
    }
  }

  const canSchedule = hasPermission(role, "sessions:schedule");

  function renderLeadCard(lead: Lead) {
    const canUpdate = canModifyRecord({
      role,
      userId: currentUserId,
      ownerId: lead.owner_id,
      resource: "leads",
      action: "update",
    });
    const leadSessionCount = sessions.filter((s) => s.lead_id === lead.id).length;
    const appMeta = APPLICATION_STATUS_META[lead.application_status];
    const stageMeta = PIPELINE_STAGE_MAP[lead.pipeline_stage];

    return (
      <div
        key={lead.id}
        className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:bg-slate-50/70"
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedLeadId(lead.id)}
            className="min-w-0 flex-1 text-left"
          >
            <p className="truncate text-base font-semibold text-slate-900 sm:text-sm">
              {lead.student_name}{" "}
              <span className="font-normal text-slate-500">({lead.student_age}y)</span>
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-600">
              Guardian: {lead.guardian_name}
            </p>
          </button>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {lead.routed_to === "dirasa" && (
              <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                Dirasa
              </span>
            )}
            <button
              type="button"
              disabled={!canUpdate}
              onClick={() => handleToggleApplicationStatus(lead)}
              title="Tap to toggle Application Status"
              className={`inline-flex min-h-[32px] items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 ${appMeta.badgeClass} ${
                canUpdate ? "cursor-pointer hover:opacity-80" : ""
              }`}
            >
              <FileCheck2 className="h-3 w-3" />
              {appMeta.label}
            </button>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className={`rounded-full px-2.5 py-0.5 font-medium md:hidden ${stageMeta.badgeClass}`}>
            {stageMeta.label}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700 sm:bg-white sm:ring-1 sm:ring-slate-200">
            {PROGRAM_LABELS[lead.program]}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600 sm:bg-white sm:ring-1 sm:ring-slate-200">
            {BATCH_SIZE_LABELS[lead.batch_size]}
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <a
            href={`tel:${lead.phone}`}
            className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
          >
            <Phone className="h-3 w-3" />
            {lead.phone}
          </a>
          {leadSessionCount > 0 && (
            <span className="font-medium text-indigo-700">
              {leadSessionCount} session(s)
            </span>
          )}
        </div>

        {lead.rejection_reason && (
          <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700">
            Reason: {REJECTION_REASON_LABELS[lead.rejection_reason]}
          </p>
        )}

        <div className="mt-3 space-y-2 border-t border-slate-200/70 pt-2.5">
          <select
            aria-label={`Stage for ${lead.student_name}`}
            value={lead.pipeline_stage}
            disabled={!canUpdate}
            onChange={(e) =>
              handleStageChange(lead, e.target.value as LeadPipelineStage)
            }
            className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 disabled:bg-slate-100 sm:min-h-[34px] sm:text-xs"
          >
            {PIPELINE_STAGES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedLeadId(lead.id)}
              className="flex min-h-[42px] items-center justify-center rounded-lg bg-slate-100 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 active:bg-slate-200 sm:min-h-[34px]"
            >
              Details
            </button>
            {canSchedule ? (
              <button
                type="button"
                onClick={() => openBookingModal(lead)}
                className="flex min-h-[42px] items-center justify-center gap-1 rounded-lg bg-indigo-50 px-2 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 active:bg-indigo-100 sm:min-h-[34px]"
                title="Schedule Assessment/Demo or Direct Enroll"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Book
              </button>
            ) : (
              <span />
            )}
            {canUpdate && lead.pipeline_stage !== "rejected" ? (
              <button
                type="button"
                onClick={() => setRejectingLead(lead)}
                className="flex min-h-[42px] items-center justify-center rounded-lg bg-rose-50 px-2 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 active:bg-rose-100 sm:min-h-[34px]"
                title="Reject with reason"
              >
                Reject
              </button>
            ) : (
              <span />
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Student Inquiries &amp; Pipeline
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            Capture inquiries, track applications, schedule demos, and manage Dirasa routing.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <Link
            href="/post-demo"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 active:bg-slate-100"
          >
            <ClipboardCheck className="h-4 w-4 text-indigo-600" />
            <span>Post-Demo</span>
          </Link>

          <RoleGate role={role} permission="leads:create">
            <button
              type="button"
              onClick={() => setShowInquiryForm((v) => !v)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 active:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>{showInquiryForm ? "Close Form" : "New Inquiry"}</span>
            </button>
          </RoleGate>
        </div>
      </div>

      {/* Alert / Toast Banner */}
      {banner && (
        <div
          role="alert"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-xs ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-300 bg-rose-50 font-medium text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-black/5"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Compact Mobile-Friendly KPI Strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6 sm:gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs sm:p-4">
          <p className="text-[11px] font-medium text-slate-500 sm:text-xs">Total</p>
          <p className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">{metrics.total}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs sm:p-4">
          <p className="text-[11px] font-medium text-slate-500 sm:text-xs">Applied</p>
          <p className="mt-1 text-xl font-bold text-emerald-700 sm:text-2xl">{metrics.applied}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs sm:p-4">
          <p className="text-[11px] font-medium text-slate-500 sm:text-xs">Scheduled</p>
          <p className="mt-1 text-xl font-bold text-indigo-600 sm:text-2xl">{metrics.scheduled}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs sm:p-4">
          <p className="text-[11px] font-medium text-slate-500 sm:text-xs">Enrolled</p>
          <p className="mt-1 text-xl font-bold text-emerald-600 sm:text-2xl">{metrics.enrolled}</p>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3 shadow-2xs sm:p-4">
          <p className="text-[11px] font-medium text-teal-800 sm:text-xs">Dirasa</p>
          <p className="mt-1 text-xl font-bold text-teal-700 sm:text-2xl">{metrics.dirasa}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs sm:p-4">
          <p className="text-[11px] font-medium text-slate-500 sm:text-xs">Rejected</p>
          <p className="mt-1 text-xl font-bold text-rose-600 sm:text-2xl">{metrics.rejected}</p>
        </div>
      </div>

      {/* Streamlined New Inquiry Form (Grouped for Fast Officer Entry) */}
      {showInquiryForm && (
        <form
          onSubmit={handleCreateInquiry}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Capture Student Inquiry
              </h2>
              <p className="text-xs text-slate-500">
                Essential fields grouped for quick entry · 1-on-1 auto-routes to Dirasa
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowInquiryForm(false)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
              aria-label="Close inquiry form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Group 1: Student & Program */}
          <div className="space-y-3 rounded-xl bg-slate-50/80 p-3.5 sm:p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              1. Student &amp; Batch Details
            </p>
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-700">
                  Student Name *
                </label>
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g., Zayd Rahman"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base focus:border-indigo-500 focus:outline-none sm:text-sm"
                />
              </div>
              <div className="col-span-1">
                <label className="block text-xs font-medium text-slate-700">
                  Age *
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  required
                  min={3}
                  max={99}
                  value={studentAge}
                  onChange={(e) => setStudentAge(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base focus:border-indigo-500 focus:outline-none sm:text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Program *
                </label>
                <select
                  value={program}
                  onChange={(e) => setProgram(e.target.value as ProgramType)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base focus:border-indigo-500 focus:outline-none sm:text-sm"
                >
                  {PROGRAM_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Website Application Status
                </label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {(["not_applied", "applied"] as const).map((statusOption) => (
                    <button
                      key={statusOption}
                      type="button"
                      onClick={() => setApplicationStatus(statusOption)}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        applicationStatus === statusOption
                          ? statusOption === "applied"
                            ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                            : "border-amber-500 bg-amber-50 text-amber-800"
                          : "border-slate-300 bg-white text-slate-600"
                      }`}
                    >
                      {statusOption === "applied" ? "Applied ✓" : "Not Applied"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Batch Size Preference *
              </label>
              <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
                {BATCH_SIZE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setBatchSize(opt.value)}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                      batchSize === opt.value
                        ? opt.value === "one_on_one"
                          ? "border-teal-600 bg-teal-50 text-teal-900 ring-1 ring-teal-500/30"
                          : "border-indigo-600 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-500/30"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {batchSize === "one_on_one" && (
            <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-medium text-teal-800">
              <ArrowRightLeft className="h-4 w-4 shrink-0" />
              Automated Routing Active: Selecting One-on-One Private Tutoring will immediately transfer this inquiry to Dirasa.
            </div>
          )}

          {/* Group 2: Guardian Contact */}
          <div className="space-y-3 rounded-xl bg-slate-50/80 p-3.5 sm:p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              2. Parent / Guardian Contact
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Guardian Name *
                </label>
                <input
                  type="text"
                  required
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="e.g., Aisha Rahman"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base focus:border-indigo-500 focus:outline-none sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Phone / WhatsApp *
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 012-3456"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base focus:border-indigo-500 focus:outline-none sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="parent@example.com"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base focus:border-indigo-500 focus:outline-none sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Timezone
                  </label>
                  <input
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-base focus:border-indigo-500 focus:outline-none sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Source
                  </label>
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value as LeadSource)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-base focus:border-indigo-500 focus:outline-none sm:text-sm"
                  >
                    {LEAD_SOURCE_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Notes / Learning Goals (Optional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Reading level, preferred days/times..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base focus:border-indigo-500 focus:outline-none sm:text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setShowInquiryForm(false)}
              className="min-h-[46px] rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {submitting ? "Saving..." : "Save Student Inquiry"}
            </button>
          </div>
        </form>
      )}

      {/* Search, Collapsible Mobile Filters & View Switcher */}
      <div className="space-y-2.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 sm:flex-1">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student, parent, phone..."
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-10 text-base focus:border-indigo-500 focus:outline-none sm:text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold sm:hidden ${
                showFilters
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              <Filter className="h-4 w-4" />
              Filters
            </button>
          </div>

          <div className="grid grid-cols-3 rounded-xl border border-slate-200 bg-white p-1 sm:inline-flex">
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === "board"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Pipeline
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === "table"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("dirasa")}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === "dirasa"
                  ? "bg-teal-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Dirasa ({transfers.length})
            </button>
          </div>
        </div>

        <div
          className={`${
            showFilters ? "grid" : "hidden"
          } grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center`}
        >
          <select
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none sm:min-h-[38px]"
          >
            <option value="all">All Programs</option>
            {PROGRAM_OPTIONS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none sm:min-h-[38px]"
          >
            <option value="all">All Stages</option>
            {PIPELINE_STAGES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            value={applicationFilter}
            onChange={(e) => setApplicationFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none sm:min-h-[38px]"
          >
            <option value="all">All Applications</option>
            <option value="applied">Applied</option>
            <option value="not_applied">Not Applied</option>
          </select>
        </div>
      </div>

      {/* View: Pipeline Board (Swipeable Stage Tabs on Mobile + Kanban Grid on Desktop) */}
      {viewMode === "board" && (
        <>
          {/* Mobile Stage Pill Tabs */}
          <div className="space-y-3 md:hidden">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {PIPELINE_STAGES.map((stage) => {
                const count = filteredLeads.filter(
                  (l) => l.pipeline_stage === stage.key
                ).length;
                const active = mobileBoardStage === stage.key;
                return (
                  <button
                    key={stage.key}
                    type="button"
                    onClick={() => setMobileBoardStage(stage.key)}
                    className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    <span>{stage.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              {filteredLeads.filter((l) => l.pipeline_stage === mobileBoardStage)
                .length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
                  No leads in {PIPELINE_STAGE_MAP[mobileBoardStage].label}
                </div>
              ) : (
                filteredLeads
                  .filter((l) => l.pipeline_stage === mobileBoardStage)
                  .map((lead) => renderLeadCard(lead))
              )}
            </div>
          </div>

          {/* Desktop & Tablet Kanban Grid */}
          <div className="hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-4">
            {PIPELINE_STAGES.map((stage) => {
              const stageLeads = filteredLeads.filter(
                (l) => l.pipeline_stage === stage.key
              );

              return (
                <div
                  key={stage.key}
                  className={`rounded-xl border border-slate-200 border-t-4 bg-white p-4 shadow-2xs ${stage.accentClass}`}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">
                      {stage.label}
                    </h2>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      {stageLeads.length}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {stageLeads.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                        No leads
                      </p>
                    ) : (
                      stageLeads.map((lead) => renderLeadCard(lead))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* View: List (Stacked Cards on Mobile, Table on Desktop) */}
      {viewMode === "table" && (
        <>
          <div className="space-y-3 md:hidden">
            {filteredLeads.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No inquiries match your filters.
              </div>
            ) : (
              filteredLeads.map((lead) => renderLeadCard(lead))
            )}
          </div>

          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Guardian &amp; Contact</th>
                    <th className="px-4 py-3">Program &amp; Batch</th>
                    <th className="px-4 py-3">Application</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3">Routing / Rejection</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLeads.map((lead) => {
                    const stageMeta = PIPELINE_STAGE_MAP[lead.pipeline_stage];
                    const appMeta = APPLICATION_STATUS_META[lead.application_status];
                    const canUpdate = canModifyRecord({
                      role,
                      userId: currentUserId,
                      ownerId: lead.owner_id,
                      resource: "leads",
                      action: "update",
                    });

                    return (
                      <tr key={lead.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setSelectedLeadId(lead.id)}
                            className="text-left font-medium text-indigo-700 hover:underline"
                          >
                            {lead.student_name}
                          </button>
                          <p className="text-xs text-slate-500">
                            Age {lead.student_age} · {lead.timezone}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-slate-800">{lead.guardian_name}</p>
                          <p className="text-xs text-slate-500">{lead.phone}</p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-medium text-slate-800">
                            {PROGRAM_LABELS[lead.program]}
                          </p>
                          <p className="text-slate-500">
                            {BATCH_SIZE_LABELS[lead.batch_size]}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={!canUpdate}
                            onClick={() => handleToggleApplicationStatus(lead)}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${appMeta.badgeClass}`}
                          >
                            <FileCheck2 className="h-3 w-3" />
                            {appMeta.label}
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${stageMeta.badgeClass}`}
                          >
                            {stageMeta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {lead.routed_to === "dirasa" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 font-medium text-teal-800 ring-1 ring-teal-600/20">
                              <ArrowRightLeft className="h-3 w-3" />
                              Dirasa ({lead.routing_status})
                            </span>
                          ) : lead.rejection_reason ? (
                            <span className="text-rose-700">
                              {REJECTION_REASON_LABELS[lead.rejection_reason]}
                            </span>
                          ) : (
                            <span className="text-slate-400">Read School</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedLeadId(lead.id)}
                              className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                            >
                              Details
                            </button>
                            {canSchedule && (
                              <button
                                type="button"
                                onClick={() => openBookingModal(lead)}
                                className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                              >
                                Schedule
                              </button>
                            )}
                            {canUpdate && lead.pipeline_stage !== "rejected" && (
                              <button
                                type="button"
                                onClick={() => setRejectingLead(lead)}
                                className="rounded-md bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                              >
                                Reject
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* View: Automated Dirasa Routing Log */}
      {viewMode === "dirasa" && (
        <div className="rounded-xl border border-teal-200 bg-white p-4 shadow-2xs sm:p-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Automated Dirasa Routing Log (1-on-1 Transfers)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Every inquiry selecting 1-on-1 tutoring, rejected for an explicit 1-on-1 request, or recommended 1-on-1 post-demo is automatically routed here.
            </p>
          </div>

          {transfers.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No 1-on-1 transfers recorded yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {transfers.map((tr) => {
                const matchedLead = leads.find((l) => l.id === tr.lead_id);
                return (
                  <div
                    key={tr.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {matchedLead?.student_name ?? "Transferred Student"}{" "}
                        <span className="ml-1.5 rounded bg-teal-50 px-2 py-0.5 font-mono text-xs text-teal-800">
                          {tr.external_reference ?? "INTERNAL"}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Trigger: <code className="font-mono">{tr.trigger_reason}</code> ·{" "}
                        <span className="font-medium text-teal-700">
                          {tr.delivery_status}
                        </span>
                      </p>
                    </div>
                    <span className="text-xs text-slate-400">
                      {new Date(tr.created_at).toLocaleDateString()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Slide-over: Lead Detail Drawer (Full-screen on mobile) */}
      {detailLead && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[1px]">
          <div className="flex h-full w-full flex-col justify-between overflow-y-auto bg-white p-4 pb-8 shadow-2xl sm:max-w-lg sm:p-6">
            <div className="space-y-4 sm:space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-slate-900">
                      {detailLead.student_name}
                    </h2>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        PIPELINE_STAGE_MAP[detailLead.pipeline_stage].badgeClass
                      }`}
                    >
                      {PIPELINE_STAGE_MAP[detailLead.pipeline_stage].label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Age {detailLead.student_age} · {PROGRAM_LABELS[detailLead.program]} ·{" "}
                    {BATCH_SIZE_LABELS[detailLead.batch_size]}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedLeadId(null)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                  aria-label="Close drawer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Application Status Toggle Box */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Application Status
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          APPLICATION_STATUS_META[detailLead.application_status]
                            .badgeClass
                        }`}
                      >
                        <FileCheck2 className="h-3.5 w-3.5" />
                        {APPLICATION_STATUS_META[detailLead.application_status].label}
                      </span>
                      {detailLead.application_date && (
                        <span className="text-xs text-slate-500">
                          on {new Date(detailLead.application_date).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleApplicationStatus(detailLead)}
                    className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-semibold transition ${
                      detailLead.application_status === "applied"
                        ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                        : "bg-emerald-600 text-white hover:bg-emerald-500"
                    }`}
                  >
                    {detailLead.application_status === "applied"
                      ? "Mark Not Applied"
                      : "Mark as Applied"}
                  </button>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Students can apply before or after an assessment/demo, but{" "}
                  <strong>Applied</strong> status is required before enrolling.
                </p>
              </div>

              {/* Flexible Stage & Direct Enrollment */}
              <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Flexible Pipeline Controls
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Move to Any Stage
                    </label>
                    <select
                      value={detailLead.pipeline_stage}
                      onChange={(e) =>
                        handleStageChange(
                          detailLead,
                          e.target.value as LeadPipelineStage
                        )
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                    >
                      {PIPELINE_STAGES.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => handleDirectEnrollment(detailLead)}
                      disabled={detailLead.pipeline_stage === "enrolled" || submitting}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Sparkles className="h-4 w-4" />
                      Direct Enroll (Skip Demo)
                    </button>
                  </div>
                </div>
              </div>

              {/* Guardian & Lead Metadata */}
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                <div>
                  <span className="text-slate-400">Guardian</span>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {detailLead.guardian_name}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Phone / WhatsApp</span>
                  <p className="mt-0.5">
                    <a
                      href={`tel:${detailLead.phone}`}
                      className="font-semibold text-indigo-600 hover:underline"
                    >
                      {detailLead.phone}
                    </a>
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Email</span>
                  <p className="mt-0.5 truncate font-medium text-slate-900">
                    {detailLead.email ? (
                      <a
                        href={`mailto:${detailLead.email}`}
                        className="text-indigo-600 hover:underline"
                      >
                        {detailLead.email}
                      </a>
                    ) : (
                      "—"
                    )}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Timezone</span>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {detailLead.timezone}
                  </p>
                </div>
                {detailLead.notes && (
                  <div className="col-span-2">
                    <span className="text-slate-400">Notes</span>
                    <p className="mt-0.5 text-slate-700">{detailLead.notes}</p>
                  </div>
                )}
              </div>

              {/* Scheduled Sessions for this Lead */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Assessment &amp; Demo Sessions
                  </p>
                  {canSchedule && (
                    <button
                      type="button"
                      onClick={() => openBookingModal(detailLead)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Book Session
                    </button>
                  )}
                </div>

                {sessions.filter((s) => s.lead_id === detailLead.id).length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No assessment or demo booked yet. You can book either independently or directly enroll if Applied.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {sessions
                      .filter((s) => s.lead_id === detailLead.id)
                      .map((s) => (
                        <li
                          key={s.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">
                              {SESSION_TYPE_LABELS[s.session_type]} ({s.status})
                            </p>
                            <p className="text-slate-500">
                              {s.teacher_name} ·{" "}
                              {new Date(s.scheduled_at).toLocaleString()}
                            </p>
                          </div>
                          {s.status !== "completed" && (
                            <Link
                              href={`/post-demo?sessionId=${s.id}`}
                              className="inline-flex min-h-[36px] items-center rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                            >
                              Feedback
                            </Link>
                          )}
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Sheet / Modal: Schedule Assessment / Demo + Direct Enrollment */}
      {schedulingLead && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4">
          <div className="max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 pb-8 shadow-xl sm:max-w-lg sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Book Session or Direct Enroll — {schedulingLead.student_name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Stage: {PIPELINE_STAGE_MAP[schedulingLead.pipeline_stage].label} ·{" "}
                  Application:{" "}
                  <strong
                    className={
                      schedulingLead.application_status === "applied"
                        ? "text-emerald-700"
                        : "text-amber-700"
                    }
                  >
                    {APPLICATION_STATUS_META[schedulingLead.application_status].label}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSchedulingLead(null)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="mt-3 flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{modalError}</span>
              </div>
            )}

            {/* Direct Enrollment Option */}
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold text-emerald-900">
                    Direct Enrollment (Skip Assessment &amp; Demo)
                  </p>
                  <p className="text-[11px] text-emerald-800">
                    Move straight to Enrolled if the student has already submitted their application.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDirectEnrollment(schedulingLead, true)}
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Direct Enroll
                </button>
              </div>
            </div>

            <form onSubmit={handleScheduleSession} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Session Type (Independent)
                </label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {(["assessment", "demo"] as const).map((typeOption) => (
                    <button
                      key={typeOption}
                      type="button"
                      onClick={() => setSessionType(typeOption)}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        sessionType === typeOption
                          ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                          : "border-slate-300 bg-white text-slate-700"
                      }`}
                    >
                      {SESSION_TYPE_LABELS[typeOption]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Allocate Teacher
                  </label>
                  <select
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name} ({t.timezone})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={15}
                    max={120}
                    step={5}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Meeting Link
                </label>
                <input
                  type="url"
                  value={meetingLink}
                  onChange={(e) => setMeetingLink(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Teacher Brief / Notes
                </label>
                <textarea
                  rows={2}
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  placeholder="Notes for the allocated teacher..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-base sm:text-sm"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setSchedulingLead(null)}
                  className="min-h-[46px] rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[46px] rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {submitting ? "Scheduling..." : "Confirm Schedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bottom Sheet / Modal: Comprehensive Rejection Tracking */}
      {rejectingLead && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4">
          <form
            onSubmit={handleSubmitRejection}
            className="max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 pb-8 shadow-xl sm:max-w-md sm:rounded-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Record Rejection — {rejectingLead.student_name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Select the primary rejection reason for reporting and automated routing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectingLead(null)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Rejection Reason *
                </label>
                <select
                  value={rejectionReason}
                  onChange={(e) =>
                    setRejectionReason(e.target.value as RejectionReason)
                  }
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm"
                >
                  {REJECTION_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              {rejectionReason === "explicit_1on1_request" && (
                <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs font-medium text-teal-800">
                  <ArrowRightLeft className="h-4 w-4 shrink-0" />
                  This prospect will be automatically transferred to Dirasa for 1-on-1 enrollment.
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Detailed Notes
                </label>
                <textarea
                  rows={3}
                  value={rejectionNotes}
                  onChange={(e) => setRejectionNotes(e.target.value)}
                  placeholder="Context on fees, schedule conflict, curriculum expectations, or demo feedback..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-base sm:text-sm"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setRejectingLead(null)}
                  className="min-h-[46px] rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[46px] rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                >
                  {submitting
                    ? "Saving..."
                    : rejectionReason === "explicit_1on1_request"
                    ? "Reject & Route to Dirasa"
                    : "Save Rejection"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
