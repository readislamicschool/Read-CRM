"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  FileDown,
  Plus,
  Search,
  X,
} from "lucide-react";
import type {
  AppRole,
  CancellationReason,
  QueryRecord,
  StudentRecord,
} from "@/types/database";
import { hasPermission } from "@/lib/rbac";
import {
  resolveInitialStatusFields,
  type InitialQueryStatus,
} from "@/lib/query-constants";
import { createClient } from "@/lib/supabase/client";
import { NewQueryModal } from "./NewQueryModal";
import { StudentCard } from "./StudentCard";

interface QueriesWorkspaceProps {
  initialQueries: QueryRecord[];
  initialStudents: StudentRecord[];
  role: AppRole;
  userId: string;
  supabaseConfigured: boolean;
  mode: "all" | "assessments" | "demos";
}

export function QueriesWorkspace({
  initialQueries,
  initialStudents,
  role,
  userId,
  supabaseConfigured,
  mode,
}: QueriesWorkspaceProps) {
  const [queries, setQueries] = useState<QueryRecord[]>(initialQueries);
  const [students, setStudents] = useState<StudentRecord[]>(initialStudents);
  const [search, setSearch] = useState("");
  const [quickFilter, setQuickFilter] = useState<string>("all");
  const [newQueryOpen, setNewQueryOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const canCreateQuery = hasPermission(role, "queries:create");

  // Subscribe to Supabase Realtime updates so mobile screens sync instantly
  useEffect(() => {
    if (!supabaseConfigured) return;

    const supabase = createClient();
    const channel = supabase
      .channel("queries-realtime-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "queries" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const row = payload.new as QueryRecord;
            setQueries((prev) =>
              prev.some((q) => q.id === row.id) ? prev : [row, ...prev]
            );
          } else if (payload.eventType === "UPDATE") {
            const row = payload.new as QueryRecord;
            setQueries((prev) => prev.map((q) => (q.id === row.id ? row : q)));
          } else if (payload.eventType === "DELETE") {
            const oldId = (payload.old as { id?: string }).id;
            if (oldId) setQueries((prev) => prev.filter((q) => q.id !== oldId));
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "students" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const row = payload.new as StudentRecord;
            setStudents((prev) =>
              prev.some((s) => s.id === row.id) ? prev : [row, ...prev]
            );
          } else if (payload.eventType === "UPDATE") {
            const row = payload.new as StudentRecord;
            setStudents((prev) => prev.map((s) => (s.id === row.id ? row : s)));
          } else if (payload.eventType === "DELETE") {
            const oldId = (payload.old as { id?: string }).id;
            if (oldId) setStudents((prev) => prev.filter((s) => s.id !== oldId));
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabaseConfigured]);

  const queryCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of queries) {
      map.set(q.id, q.student_count);
    }
    return map;
  }, [queries]);

  const scopedStudents = useMemo(() => {
    let base = students;
    if (mode === "assessments") {
      base = students.filter((s) =>
        ["pending", "scheduled", "completed"].includes(s.assessment_status)
      );
    } else if (mode === "demos") {
      base = students.filter((s) =>
        ["requested", "scheduled", "finished"].includes(s.demo_status)
      );
    }

    const q = search.trim().toLowerCase();
    return base.filter((s) => {
      if (quickFilter === "applied" && s.application_status !== "applied") return false;
      if (quickFilter === "not_applied" && s.application_status !== "not_applied")
        return false;
      if (
        quickFilter === "comm_in_progress" &&
        s.communication_status !== "in_progress"
      ) {
        return false;
      }
      if (quickFilter === "enrolled" && s.final_outcome !== "enrolled") return false;
      if (quickFilter === "cancelled" && s.final_outcome !== "cancelled") return false;
      if (
        quickFilter === "assess_pending" &&
        s.assessment_status !== "pending" &&
        s.assessment_status !== "scheduled"
      ) {
        return false;
      }
      if (
        quickFilter === "demo_active" &&
        s.demo_status !== "requested" &&
        s.demo_status !== "scheduled"
      ) {
        return false;
      }

      if (!q) return true;
      return (
        s.contact_number.toLowerCase().includes(q) ||
        s.student_name.toLowerCase().includes(q)
      );
    });
  }, [students, mode, search, quickFilter]);

  async function handleCreateQuery(payload: {
    contact_number: string;
    student_count: number;
    student_names: string[];
    initial_statuses: InitialQueryStatus[];
    cancellation_reason?: CancellationReason | null;
    cancellation_custom_reason?: string | null;
  }) {
    setBanner(null);
    setSubmitting(true);

    try {
      if (!supabaseConfigured) {
        const now = new Date().toISOString();
        const queryId = `qry-preview-${Date.now()}`;
        const statusFields = resolveInitialStatusFields({
          initialStatuses: payload.initial_statuses,
          cancellationReason: payload.cancellation_reason,
          cancellationCustomReason: payload.cancellation_custom_reason,
          nowIso: now,
        });
        const newQuery: QueryRecord = {
          id: queryId,
          contact_number: payload.contact_number,
          student_count: payload.student_count,
          created_by: userId,
          created_at: now,
          updated_at: now,
        };
        const newStudents: StudentRecord[] = Array.from(
          { length: payload.student_count },
          (_, idx) => {
            const raw = payload.student_names[idx]?.trim();
            return {
              id: `stu-preview-${Date.now()}-${idx}`,
              query_id: queryId,
              contact_number: payload.contact_number,
              student_index: idx + 1,
              student_name: raw && raw.length > 0 ? raw : "NA",
              ...statusFields,
              communication_notes: [],
              assessment_teacher_name: null,
              assessment_scheduled_at: null,
              assessment_enrolled_level: null,
              assessment_feedback: null,
              assessment_submitted_at: null,
              demo_teacher_name: null,
              demo_scheduled_at: null,
              demo_finished_at: null,
              post_demo_feedback: null,
              created_at: now,
              updated_at: now,
            };
          }
        );

        setQueries((prev) => [newQuery, ...prev]);
        setStudents((prev) => [...newStudents, ...prev]);
        setNewQueryOpen(false);
        setBanner({
          type: "success",
          text: `Added ${payload.student_count} student query record(s) for ${payload.contact_number}.`,
        });
        return;
      }

      const res = await fetch("/api/queries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Failed to save query" });
        return;
      }

      setQueries((prev) =>
        prev.some((q) => q.id === data.query.id) ? prev : [data.query, ...prev]
      );
      setStudents((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const fresh = (data.students as StudentRecord[]).filter(
          (s) => !existingIds.has(s.id)
        );
        return [...fresh, ...prev];
      });
      setNewQueryOpen(false);
      setBanner({
        type: "success",
        text: `Saved query for ${payload.contact_number} (${payload.student_count} student${
          payload.student_count > 1 ? "s" : ""
        }).`,
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateStudent(
    studentId: string,
    payload: Record<string, unknown>
  ): Promise<boolean> {
    setBanner(null);

    if (!supabaseConfigured) {
      setStudents((prev) =>
        prev.map((s) => {
          if (s.id !== studentId) return s;
          const updated: StudentRecord = { ...s };
          if (typeof payload.application_status === "string") {
            updated.application_status = payload.application_status as StudentRecord["application_status"];
          }
          if (typeof payload.communication_status === "string") {
            updated.communication_status = payload.communication_status as StudentRecord["communication_status"];
          }
          if (typeof payload.new_communication_note === "string") {
            updated.communication_notes = [
              {
                id: `note-${Date.now()}`,
                text: payload.new_communication_note,
                author_name: "Staff",
                created_at: new Date().toISOString(),
              },
              ...updated.communication_notes,
            ];
            if (updated.communication_status === "pending") {
              updated.communication_status = "in_progress";
            }
          }
          if (typeof payload.assessment_status === "string") {
            updated.assessment_status = payload.assessment_status as StudentRecord["assessment_status"];
          }
          if (payload.assessment_teacher_name !== undefined) {
            updated.assessment_teacher_name =
              (payload.assessment_teacher_name as string | null) ?? null;
          }
          if (payload.assessment_scheduled_at !== undefined) {
            updated.assessment_scheduled_at =
              (payload.assessment_scheduled_at as string | null) ?? null;
          }
          if (payload.assessment_enrolled_level !== undefined) {
            updated.assessment_enrolled_level =
              (payload.assessment_enrolled_level as string | null) ?? null;
          }
          if (payload.assessment_feedback !== undefined) {
            updated.assessment_feedback =
              (payload.assessment_feedback as string | null) ?? null;
          }
          if (typeof payload.demo_status === "string") {
            updated.demo_status = payload.demo_status as StudentRecord["demo_status"];
          }
          if (payload.demo_requested_at !== undefined) {
            updated.demo_requested_at =
              (payload.demo_requested_at as string | null) ?? null;
          }
          if (payload.demo_teacher_name !== undefined) {
            updated.demo_teacher_name =
              (payload.demo_teacher_name as string | null) ?? null;
          }
          if (payload.demo_scheduled_at !== undefined) {
            updated.demo_scheduled_at =
              (payload.demo_scheduled_at as string | null) ?? null;
          }
          if (payload.demo_finished_at !== undefined) {
            updated.demo_finished_at =
              (payload.demo_finished_at as string | null) ?? null;
          }
          if (payload.post_demo_feedback !== undefined) {
            updated.post_demo_feedback =
              (payload.post_demo_feedback as string | null) ?? null;
          }
          if (typeof payload.final_outcome === "string") {
            updated.final_outcome = payload.final_outcome as StudentRecord["final_outcome"];
            if (updated.final_outcome !== "cancelled") {
              updated.cancellation_reason = null;
              updated.cancellation_custom_reason = null;
            }
          }
          if (payload.cancellation_reason !== undefined) {
            updated.cancellation_reason =
              (payload.cancellation_reason as StudentRecord["cancellation_reason"]) ?? null;
          }
          if (payload.cancellation_custom_reason !== undefined) {
            updated.cancellation_custom_reason =
              (payload.cancellation_custom_reason as string | null) ?? null;
          }
          updated.updated_at = new Date().toISOString();
          return updated;
        })
      );
      return true;
    }

    const res = await fetch(`/api/students/${studentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: data.error || "Failed to update status" });
      return false;
    }
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? (data.student as StudentRecord) : s))
    );
    return true;
  }

  const pageHeader =
    mode === "assessments"
      ? {
          title: "Assessments Queue",
          subtitle:
            "Assign assessment teachers and submit Level to be Enrolled + feedback.",
        }
      : mode === "demos"
      ? {
          title: "Demos Queue",
          subtitle:
            "Schedule requested demos, assign demo teachers, and submit post-demo feedback.",
        }
      : {
          title: "Student Queries",
          subtitle:
            "Tap any status pill on a student card to update progress immediately.",
        };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {pageHeader.title}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            {pageHeader.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/reports"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 sm:text-sm"
          >
            <FileDown className="h-4 w-4 text-emerald-600" />
            <span className="hidden sm:inline">Reports &amp; Export</span>
            <span className="sm:hidden">Reports</span>
          </Link>

          {canCreateQuery && (
            <button
              type="button"
              onClick={() => setNewQueryOpen(true)}
              className="hidden min-h-[48px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 lg:inline-flex"
            >
              <Plus className="h-4 w-4" />
              New Query
            </button>
          )}
        </div>
      </div>

      {banner && (
        <div
          role="alert"
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium sm:text-sm ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-300 bg-rose-50 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-black/5"
            aria-label="Dismiss message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Quick Filter Chips */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search phone number or student name..."
            className="min-h-[48px] w-full rounded-2xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-base focus:border-emerald-600 focus:outline-none sm:text-sm"
          />
        </div>

        {mode === "all" && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {[
              { key: "all", label: `All (${students.length})` },
              { key: "applied", label: "Applied" },
              { key: "not_applied", label: "Not Applied" },
              { key: "comm_in_progress", label: "Communication In Progress" },
              { key: "assess_pending", label: "Assessment" },
              { key: "demo_active", label: "Demo" },
              { key: "enrolled", label: "Enrolled" },
              { key: "cancelled", label: "Cancelled" },
            ].map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setQuickFilter(chip.key)}
                className={`min-h-[40px] shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  quickFilter === chip.key
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Stacked Student Cards */}
      <div className="space-y-3">
        {scopedStudents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No matching student queries found.
          </div>
        ) : (
          scopedStudents.map((student) => (
            <StudentCard
              key={student.id}
              student={student}
              totalInQuery={queryCountMap.get(student.query_id) ?? 1}
              role={role}
              defaultTab={
                mode === "assessments"
                  ? "assess"
                  : mode === "demos"
                  ? "demo"
                  : null
              }
              onUpdateStudent={handleUpdateStudent}
            />
          ))
        )}
      </div>

      {/* Quick "+ New Query" Floating Action Button (FAB) for one-thumb mobile entry */}
      {canCreateQuery && (
        <button
          type="button"
          onClick={() => setNewQueryOpen(true)}
          aria-label="New Query"
          className="fixed right-4 bottom-20 z-40 inline-flex min-h-[56px] items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-xl shadow-emerald-900/25 transition hover:bg-emerald-500 active:scale-95 lg:hidden"
        >
          <Plus className="h-5 w-5" />
          New Query
        </button>
      )}

      <NewQueryModal
        open={newQueryOpen}
        onClose={() => setNewQueryOpen(false)}
        onCreate={handleCreateQuery}
        submitting={submitting}
      />
    </div>
  );
}
