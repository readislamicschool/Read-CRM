"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  AppRole,
  CancellationReason,
  QueryRecord,
  StudentRecord,
} from "@/types/database";
import {
  resolveInitialStatusFields,
  type InitialQueryStatus,
} from "@/lib/query-constants";
import { createClient } from "@/lib/supabase/client";

const DEFAULT_STALE_TIME_MS = 10 * 60 * 1000; // 10 minutes

export interface BannerMessage {
  type: "success" | "error";
  text: string;
}

export interface CreateQueryPayload {
  contact_number: string;
  student_count: number;
  student_names: string[];
  remarks?: string | null;
  initial_statuses: InitialQueryStatus[];
  cancellation_reason?: CancellationReason | null;
  cancellation_custom_reason?: string | null;
}

interface QueryDataContextValue {
  queries: QueryRecord[];
  students: StudentRecord[];
  role: AppRole;
  userId: string;
  userEmail: string;
  userName: string | null;
  supabaseConfigured: boolean;
  isRefreshing: boolean;
  lastFetchedAt: number;
  banner: BannerMessage | null;
  setBanner: (banner: BannerMessage | null) => void;
  refreshData: (force?: boolean) => Promise<void>;
  createQuery: (payload: CreateQueryPayload) => Promise<boolean>;
  updateStudent: (
    studentId: string,
    payload: Record<string, unknown>
  ) => Promise<boolean>;
}

const QueryDataContext = createContext<QueryDataContextValue | null>(null);

function applyOptimisticStudentPatch(
  student: StudentRecord,
  payload: Record<string, unknown>,
  authorName: string
): StudentRecord {
  const now = new Date().toISOString();
  const updated: StudentRecord = { ...student, updated_at: now };

  if (payload.remarks !== undefined) {
    updated.remarks = (payload.remarks as string | null)?.trim() || null;
  }
  if (typeof payload.application_status === "string") {
    updated.application_status =
      payload.application_status as StudentRecord["application_status"];
  }
  if (typeof payload.communication_status === "string") {
    updated.communication_status =
      payload.communication_status as StudentRecord["communication_status"];
  }
  if (typeof payload.new_communication_note === "string") {
    const trimmed = payload.new_communication_note.trim();
    if (trimmed.length > 0) {
      updated.communication_notes = [
        {
          id: `note-opt-${Date.now()}`,
          text: trimmed,
          author_name: authorName,
          created_at: now,
        },
        ...(Array.isArray(updated.communication_notes)
          ? updated.communication_notes
          : []),
      ];
      if (
        updated.communication_status === "pending" &&
        !payload.communication_status
      ) {
        updated.communication_status = "in_progress";
      }
    }
  }
  if (typeof payload.assessment_status === "string") {
    updated.assessment_status =
      payload.assessment_status as StudentRecord["assessment_status"];
    if (updated.assessment_status === "completed") {
      updated.assessment_submitted_at = now;
    }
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
    if (updated.demo_status === "finished" && !payload.demo_finished_at) {
      updated.demo_finished_at = now;
    }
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

  // Mutual exclusion between Confirm and Cancelled / Not Enrolled
  if (typeof payload.is_confirmed === "boolean") {
    updated.is_confirmed = payload.is_confirmed;
    if (
      payload.is_confirmed &&
      payload.final_outcome === undefined &&
      (updated.final_outcome === "cancelled" ||
        updated.final_outcome === "not_enrolled")
    ) {
      updated.final_outcome = "pending";
      updated.cancellation_reason = null;
      updated.cancellation_custom_reason = null;
      updated.cancelled_at = null;
    }
  }

  if (typeof payload.final_outcome === "string") {
    updated.final_outcome =
      payload.final_outcome as StudentRecord["final_outcome"];
    if (updated.final_outcome === "cancelled") {
      updated.is_confirmed = false;
      updated.cancelled_at = now;
    } else if (updated.final_outcome === "not_enrolled") {
      updated.is_confirmed = false;
      updated.cancellation_reason = null;
      updated.cancellation_custom_reason = null;
      updated.cancelled_at = null;
    } else {
      updated.cancellation_reason = null;
      updated.cancellation_custom_reason = null;
      updated.cancelled_at = null;
    }
  }

  if (payload.cancellation_reason !== undefined) {
    updated.cancellation_reason =
      (payload.cancellation_reason as StudentRecord["cancellation_reason"]) ??
      null;
  }
  if (payload.cancellation_custom_reason !== undefined) {
    updated.cancellation_custom_reason =
      (payload.cancellation_custom_reason as string | null) ?? null;
  }

  return updated;
}

interface QueryDataProviderProps {
  children: ReactNode;
  initialQueries: QueryRecord[];
  initialStudents: StudentRecord[];
  role: AppRole;
  userId: string;
  userEmail: string;
  userName: string | null;
  supabaseConfigured: boolean;
}

export function QueryDataProvider({
  children,
  initialQueries,
  initialStudents,
  role,
  userId,
  userEmail,
  userName,
  supabaseConfigured,
}: QueryDataProviderProps) {
  const [queries, setQueries] = useState<QueryRecord[]>(initialQueries);
  const [students, setStudents] = useState<StudentRecord[]>(initialStudents);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastFetchedAt, setLastFetchedAt] = useState<number>(() => Date.now());
  const [banner, setBanner] = useState<BannerMessage | null>(null);

  const studentsRef = useRef<StudentRecord[]>(initialStudents);
  useEffect(() => {
    studentsRef.current = students;
  }, [students]);

  const lastFetchedRef = useRef<number>(lastFetchedAt);
  useEffect(() => {
    lastFetchedRef.current = lastFetchedAt;
  }, [lastFetchedAt]);

  // Single layout-level Supabase Realtime subscription so tab switches never tear down or re-fetch
  useEffect(() => {
    if (!supabaseConfigured) return;

    const supabase = createClient();
    const channel = supabase
      .channel("crm-global-queries-sync")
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
            if (oldId) {
              setQueries((prev) => prev.filter((q) => q.id !== oldId));
            }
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
            if (oldId) {
              setStudents((prev) => prev.filter((s) => s.id !== oldId));
            }
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabaseConfigured]);

  const refreshData = useCallback(
    async (force = false) => {
      if (!supabaseConfigured) return;
      if (!force && Date.now() - lastFetchedRef.current < DEFAULT_STALE_TIME_MS) {
        return;
      }

      setIsRefreshing(true);
      try {
        const res = await fetch("/api/queries", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          setBanner({
            type: "error",
            text: data.error || "Failed to refresh queries",
          });
          return;
        }
        if (Array.isArray(data.queries)) setQueries(data.queries);
        if (Array.isArray(data.students)) setStudents(data.students);
        setLastFetchedAt(Date.now());
      } catch {
        setBanner({
          type: "error",
          text: "Network error while refreshing query cache",
        });
      } finally {
        setIsRefreshing(false);
      }
    },
    [supabaseConfigured]
  );

  const createQuery = useCallback(
    async (payload: CreateQueryPayload): Promise<boolean> => {
      setBanner(null);

      if (!supabaseConfigured) {
        const now = new Date().toISOString();
        const queryId = `qry-preview-${Date.now()}`;
        const statusFields = resolveInitialStatusFields({
          initialStatuses: payload.initial_statuses,
          cancellationReason: payload.cancellation_reason,
          cancellationCustomReason: payload.cancellation_custom_reason,
          nowIso: now,
        });

        const cleanedRemarks = payload.remarks?.trim() || null;

        const newQuery: QueryRecord = {
          id: queryId,
          contact_number: payload.contact_number,
          student_count: payload.student_count,
          remarks: cleanedRemarks,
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
              remarks: cleanedRemarks,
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
        setLastFetchedAt(Date.now());
        setBanner({
          type: "success",
          text: `Added ${payload.student_count} student query record(s) for ${payload.contact_number}.`,
        });
        return true;
      }

      const res = await fetch("/api/queries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Failed to save query" });
        return false;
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
      setLastFetchedAt(Date.now());
      setBanner({
        type: "success",
        text: `Saved query for ${payload.contact_number} (${payload.student_count} student${
          payload.student_count > 1 ? "s" : ""
        }).`,
      });
      return true;
    },
    [supabaseConfigured, userId]
  );

  const updateStudent = useCallback(
    async (
      studentId: string,
      payload: Record<string, unknown>
    ): Promise<boolean> => {
      setBanner(null);

      const snapshot = studentsRef.current.find((s) => s.id === studentId);
      if (!snapshot) return false;

      // 0ms Optimistic UI Update applied immediately in memory
      const authorName = userName || userEmail || "Staff";
      const optimistic = applyOptimisticStudentPatch(
        snapshot,
        payload,
        authorName
      );
      setStudents((prev) =>
        prev.map((s) => (s.id === studentId ? optimistic : s))
      );

      if (!supabaseConfigured) {
        return true;
      }

      try {
        const res = await fetch(`/api/students/${studentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          // Rollback to snapshot on server error
          setStudents((prev) =>
            prev.map((s) => (s.id === studentId ? snapshot : s))
          );
          setBanner({
            type: "error",
            text: data.error || "Failed to update status",
          });
          return false;
        }

        // Reconcile with authoritative server record
        setStudents((prev) =>
          prev.map((s) =>
            s.id === studentId ? (data.student as StudentRecord) : s
          )
        );
        return true;
      } catch {
        setStudents((prev) =>
          prev.map((s) => (s.id === studentId ? snapshot : s))
        );
        setBanner({
          type: "error",
          text: "Network error — status change reverted.",
        });
        return false;
      }
    },
    [supabaseConfigured, userEmail, userName]
  );

  const value = useMemo<QueryDataContextValue>(
    () => ({
      queries,
      students,
      role,
      userId,
      userEmail,
      userName,
      supabaseConfigured,
      isRefreshing,
      lastFetchedAt,
      banner,
      setBanner,
      refreshData,
      createQuery,
      updateStudent,
    }),
    [
      queries,
      students,
      role,
      userId,
      userEmail,
      userName,
      supabaseConfigured,
      isRefreshing,
      lastFetchedAt,
      banner,
      refreshData,
      createQuery,
      updateStudent,
    ]
  );

  return (
    <QueryDataContext.Provider value={value}>
      {children}
    </QueryDataContext.Provider>
  );
}

export function useQueryData(): QueryDataContextValue {
  const ctx = useContext(QueryDataContext);
  if (!ctx) {
    throw new Error("useQueryData must be used inside QueryDataProvider");
  }
  return ctx;
}
