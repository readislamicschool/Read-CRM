"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { CalendarClock, ClipboardCheck, Plus, UserCheck, Video } from "lucide-react";
import type {
  AppRole,
  Lead,
  LeadSession,
  SessionType,
  Teacher,
} from "@/types/database";
import {
  BATCH_SIZE_LABELS,
  PROGRAM_LABELS,
  SESSION_TYPE_LABELS,
} from "@/lib/leads-constants";
import { RoleGate } from "./RoleGate";

interface SessionsSchedulerProps {
  initialSessions: LeadSession[];
  leads: Lead[];
  teachers: Teacher[];
  role: AppRole;
  currentUserId: string;
  supabaseConfigured: boolean;
}

export function SessionsScheduler({
  initialSessions,
  leads,
  teachers,
  role,
  currentUserId,
  supabaseConfigured,
}: SessionsSchedulerProps) {
  const [sessions, setSessions] = useState<LeadSession[]>(initialSessions);
  const [showForm, setShowForm] = useState(false);
  const [filterType, setFilterType] = useState<"all" | SessionType>("all");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const eligibleLeads = useMemo(() => leads, [leads]);

  const [leadId, setLeadId] = useState(eligibleLeads[0]?.id ?? "");
  const [sessionType, setSessionType] = useState<SessionType>("demo");
  const [teacherId, setTeacherId] = useState(teachers[0]?.id ?? "");
  const [scheduledAt, setScheduledAt] = useState(() => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setMinutes(0, 0, 0);
    return tomorrow.toISOString().slice(0, 16);
  });
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [meetingLink, setMeetingLink] = useState("https://meet.readschool.org/live-session");
  const [notes, setNotes] = useState("");

  const leadMap = useMemo(() => new Map(leads.map((l) => [l.id, l])), [leads]);

  const filteredSessions = useMemo(
    () =>
      sessions.filter((s) =>
        filterType === "all" ? true : s.session_type === filterType
      ),
    [sessions, filterType]
  );

  async function handleSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!leadId) {
      setError("Please select a student lead.");
      return;
    }
    setError(null);
    setSubmitting(true);

    const teacher = teachers.find((t) => t.id === teacherId);
    const teacherName = teacher?.full_name ?? "Assigned Teacher";

    try {
      const isoDate = new Date(scheduledAt).toISOString();

      if (!supabaseConfigured) {
        const previewSession: LeadSession = {
          id: `ses-preview-${Date.now()}`,
          lead_id: leadId,
          session_type: sessionType,
          teacher_id: teacher?.id ?? null,
          teacher_name: teacherName,
          scheduled_at: isoDate,
          duration_minutes: Number(durationMinutes) || 30,
          meeting_link: meetingLink.trim() || null,
          status: "scheduled",
          notes: notes.trim() || null,
          created_by: currentUserId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setSessions((prev) => [...prev, previewSession]);
      } else {
        const res = await fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lead_id: leadId,
            session_type: sessionType,
            teacher_id: teacher?.id ?? null,
            teacher_name: teacherName,
            scheduled_at: isoDate,
            duration_minutes: Number(durationMinutes) || 30,
            meeting_link: meetingLink || null,
            notes: notes || null,
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          setError(payload.error || "Failed to schedule session");
          return;
        }
        setSessions((prev) => [...prev, payload.session]);
      }

      setNotes("");
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Assessment &amp; Demo Sessions
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Allocate teachers for placement assessments and live trial demos across student timezones.
          </p>
        </div>

        <RoleGate role={role} permission="sessions:schedule">
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            {showForm ? "Close" : "Schedule Session"}
          </button>
        </RoleGate>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSchedule}
          className="grid gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 sm:p-6 lg:grid-cols-3"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Student Lead *
            </label>
            <select
              value={leadId}
              onChange={(e) => setLeadId(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm"
            >
              {eligibleLeads.length === 0 ? (
                <option value="">No eligible leads</option>
              ) : (
                eligibleLeads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.student_name} ({l.student_age}y · {PROGRAM_LABELS[l.program]})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">
              Session Type *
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
                  {typeOption === "assessment" ? "Assessment" : "Trial Demo"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">
              Allocated Teacher *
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
            <label className="block text-xs font-medium text-slate-600">
              Date &amp; Time *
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
            <label className="block text-xs font-medium text-slate-600">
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

          <div>
            <label className="block text-xs font-medium text-slate-600">
              Meeting Link
            </label>
            <input
              type="url"
              value={meetingLink}
              onChange={(e) => setMeetingLink(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base sm:text-sm"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-medium text-slate-600">
              Notes for Teacher
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any parent preferences or student background..."
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base sm:text-sm"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              disabled={submitting || eligibleLeads.length === 0}
              className="min-h-[46px] w-full rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 sm:w-auto"
            >
              {submitting ? "Scheduling..." : "Confirm Session"}
            </button>
          </div>
        </form>
      )}

      {/* Filter & Teacher Roster */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
              {(["all", "assessment", "demo"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setFilterType(type)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${filterType === type
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                    }`}
                >
                  {type === "all" ? "All Sessions" : `${type}s`}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500">
              {filteredSessions.length} sessions
            </span>
          </div>

          <div className="space-y-3">
            {filteredSessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No assessment or demo sessions scheduled yet.
              </div>
            ) : (
              filteredSessions.map((session) => {
                const lead = leadMap.get(session.lead_id);
                return (
                  <div
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${session.session_type === "demo"
                              ? "bg-violet-50 text-violet-700 ring-1 ring-violet-600/20"
                              : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20"
                            }`}
                        >
                          {SESSION_TYPE_LABELS[session.session_type]}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-700">
                          {session.status}
                        </span>
                      </div>

                      <p className="text-base font-semibold text-slate-900">
                        {lead ? `${lead.student_name} (${lead.student_age}y)` : "Student Lead"}
                      </p>

                      <p className="text-xs text-slate-600">
                        {lead
                          ? `${PROGRAM_LABELS[lead.program]} · ${BATCH_SIZE_LABELS[lead.batch_size]} · Guardian: ${lead.guardian_name}`
                          : ""}
                      </p>

                      <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="h-3.5 w-3.5 text-indigo-600" />
                          {session.teacher_name}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                          {new Date(session.scheduled_at).toLocaleString()} ({session.duration_minutes}m)
                        </span>
                      </div>
                    </div>

                    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
                      {session.meeting_link && (
                        <a
                          href={session.meeting_link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Video className="h-3.5 w-3.5 text-indigo-600" />
                          Join Room
                        </a>
                      )}
                      {session.status !== "completed" && (
                        <Link
                          href={`/post-demo?sessionId=${session.id}`}
                          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" />
                          Feedback
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Allocated Teachers Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-semibold text-slate-900">
            Teacher Allocation Roster
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Active instructors available for assessments and trial demos.
          </p>
          <ul className="mt-4 space-y-3">
            {teachers.map((teacher) => (
              <li
                key={teacher.id}
                className="rounded-lg border border-slate-100 bg-slate-50 p-3"
              >
                <p className="text-sm font-medium text-slate-900">
                  {teacher.full_name}
                </p>
                <p className="text-xs text-slate-500">{teacher.timezone}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {teacher.specialties.map((spec) => (
                    <span
                      key={spec}
                      className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200"
                    >
                      {spec.replace("_", " ")}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
