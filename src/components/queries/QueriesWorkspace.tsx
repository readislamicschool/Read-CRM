"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  FileDown,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import type { CancellationReason } from "@/types/database";
import { hasPermission } from "@/lib/rbac";
import type { InitialQueryStatus } from "@/lib/query-constants";
import { useQueryData } from "./QueryDataProvider";
import { EditQueryModal } from "./EditQueryModal";
import { NewQueryModal } from "./NewQueryModal";
import { StudentCard } from "./StudentCard";

interface QueriesWorkspaceProps {
  mode: "all" | "assessments" | "demos";
}

export function QueriesWorkspace({ mode }: QueriesWorkspaceProps) {
  const {
    queries,
    students,
    role,
    supabaseConfigured,
    isRefreshing,
    banner,
    setBanner,
    refreshData,
    createQuery,
    updateQuery,
    updateStudent,
  } = useQueryData();

  const [search, setSearch] = useState("");
  const [quickFilter, setQuickFilter] = useState<string>("all");
  const [newQueryOpen, setNewQueryOpen] = useState(false);
  const [editingQueryId, setEditingQueryId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canCreateQuery = hasPermission(role, "queries:create");

  const editingQuery = useMemo(
    () => (editingQueryId ? queries.find((q) => q.id === editingQueryId) ?? null : null),
    [queries, editingQueryId]
  );

  const editingChildStudents = useMemo(
    () =>
      editingQueryId
        ? students.filter((s) => s.query_id === editingQueryId)
        : [],
    [students, editingQueryId]
  );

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
      if (quickFilter === "confirm" && !s.is_confirmed) return false;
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
        s.student_name.toLowerCase().includes(q) ||
        (s.student_age?.toLowerCase().includes(q) ?? false) ||
        (s.remarks?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [students, mode, search, quickFilter]);

  async function handleCreateQuery(payload: {
    contact_number: string;
    student_count: number;
    student_names: string[];
    student_ages?: string[];
    remarks?: string | null;
    initial_statuses: InitialQueryStatus[];
    cancellation_reason?: CancellationReason | null;
    cancellation_custom_reason?: string | null;
  }) {
    setSubmitting(true);
    try {
      const ok = await createQuery(payload);
      if (ok) {
        setNewQueryOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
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
            "Tap Update Status on any student card for instant status & multi-select updates.",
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
          {supabaseConfigured && (
            <button
              type="button"
              onClick={() => void refreshData(true)}
              disabled={isRefreshing}
              title="Sync latest from server"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 text-slate-500 ${
                  isRefreshing ? "animate-spin" : ""
                }`}
              />
              <span className="hidden sm:inline">Sync</span>
            </button>
          )}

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
              { key: "confirm", label: "Confirm" },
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
                    ? chip.key === "confirm"
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-emerald-600 bg-emerald-600 text-white"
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
      <div className="space-y-3.5">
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
              onUpdateStudent={updateStudent}
              onEditQuery={(queryId) => setEditingQueryId(queryId)}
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

      <EditQueryModal
        query={editingQuery}
        childStudents={editingChildStudents}
        onClose={() => setEditingQueryId(null)}
        onSave={updateQuery}
      />
    </div>
  );
}
