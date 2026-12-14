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
  CancellationPathway,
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
  student_ages?: string[];
  remarks?: string | null;
  initial_statuses: InitialQueryStatus[];
  cancellation_reason?: CancellationReason | null;
  cancellation_custom_reason?: string | null;
  cancellation_pathway?: CancellationPathway | null;
  future_joiner_condition?: string | null;
}

export interface UpdateQueryPayload {
  contact_number: string;
  student_count: number;
  student_names: string[];
  student_ages?: string[];
  remarks?: string | null;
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
  updateQuery: (queryId: string, payload: UpdateQueryPayload) => Promise<boolean>;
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

  if (payload.student_age !== undefined) {
    const trimmedAge = String(payload.student_age ?? "").trim();
    updated.student_age = trimmedAge.length > 0 ? trimmedAge : "NA";
  }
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

  // Mutual exclusion between Confirm and Cancelled only
  if (typeof payload.is_confirmed === "boolean") {
    updated.is_confirmed = payload.is_confirmed;
    if (
      payload.is_confirmed &&
      payload.final_outcome === undefined &&
      updated.final_outcome === "cancelled"
    ) {
      updated.final_outcome = "pending";
      updated.cancellation_reason = null;
      updated.cancellation_custom_reason = null;
      updated.cancellation_pathway = null;
      updated.future_joiner_condition = null;
      updated.cancelled_at = null;
    }
  }

  if (typeof payload.final_outcome === "string") {
    updated.final_outcome =
      payload.final_outcome as StudentRecord["final_outcome"];
    if (updated.final_outcome === "cancelled") {
      updated.is_confirmed = false;
      updated.cancelled_at = student.cancelled_at ?? now;
    } else {
      updated.cancellation_reason = null;
      updated.cancellation_custom_reason = null;
      updated.cancellation_pathway = null;
      updated.future_joiner_condition = null;
      updated.cancelled_at = null;
    }
  }

  if (payload.cancellation_reason !== undefined) {
    updated.cancellation_reason =
      (payload.cancellation_reason as StudentRecord["cancellation_reason"]) ??
      null;
    if (
      payload.cancellation_reason !== "other" &&
      payload.cancellation_custom_reason === undefined
    ) {
      updated.cancellation_custom_reason = null;
    }
  }
  if (payload.cancellation_custom_reason !== undefined) {
    updated.cancellation_custom_reason =
      (payload.cancellation_custom_reason as string | null) ?? null;
  }
  if (payload.cancellation_pathway !== undefined) {
    updated.cancellation_pathway =
      updated.final_outcome === "cancelled"
        ? ((payload.cancellation_pathway as CancellationPathway | null) ?? null)
        : null;
    if (updated.cancellation_pathway !== "future_joiner") {
      updated.future_joiner_condition = null;
    }
  }
  if (payload.future_joiner_condition !== undefined) {
    updated.future_joiner_condition =
      updated.final_outcome === "cancelled" &&
      updated.cancellation_pathway === "future_joiner"
        ? String(payload.future_joiner_condition || "").trim() || null
        : null;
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

  const queriesRef = useRef<QueryRecord[]>(initialQueries);
  useEffect(() => {
    queriesRef.current = queries;
  }, [queries]);

  const studentsRef = useRef<StudentRecord[]>(initialStudents);
  useEffect(() => {
    studentsRef.current = students;
  }, [students]);

  const lastFetchedRef = useRef<number>(lastFetchedAt);
  useEffect(() => {
    lastFetchedRef.current = lastFetchedAt;
  }, [lastFetchedAt]);

  // Per-student sequence counter so rapid mobile taps never clobber newer optimistic patches
  const studentUpdateSeqRef = useRef<Map<string, number>>(new Map());

  // Persist in-memory cache snapshot per user for instant resume while online
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        `read-crm-cache:${userId}`,
        JSON.stringify({
          queries,
          students,
          cachedAt: lastFetchedAt,
        })
      );
    } catch {
      // Ignore storage quota / private-browsing failures
    }
  }, [userId, queries, students, lastFetchedAt]);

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
        if (Array.isArray(data.queries)) {
          queriesRef.current = data.queries;
          setQueries(data.queries);
        }
        if (Array.isArray(data.students)) {
          studentsRef.current = data.students;
          setStudents(data.students);
        }
        const now = Date.now();
        lastFetchedRef.current = now;
        setLastFetchedAt(now);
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

  // Silent background refresh only when app returns to foreground after staleTime expires
  useEffect(() => {
    if (!supabaseConfigured || typeof document === "undefined") return;
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshData(false);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [supabaseConfigured, refreshData]);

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
          cancellationPathway: payload.cancellation_pathway,
          futureJoinerCondition: payload.future_joiner_condition,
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
            const rawName = payload.student_names[idx]?.trim();
            const rawAge = payload.student_ages?.[idx]?.trim();
            return {
              id: `stu-preview-${Date.now()}-${idx}`,
              query_id: queryId,
              contact_number: payload.contact_number,
              student_index: idx + 1,
              student_name: rawName && rawName.length > 0 ? rawName : "NA",
              student_age: rawAge && rawAge.length > 0 ? rawAge : "NA",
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

  const updateQuery = useCallback(
    async (queryId: string, payload: UpdateQueryPayload): Promise<boolean> => {
      setBanner(null);

      const prevQueries = queriesRef.current;
      const prevStudents = studentsRef.current;
      const targetQuery = prevQueries.find((q) => q.id === queryId);
      if (!targetQuery) return false;

      const now = new Date().toISOString();
      const contactNumber = payload.contact_number.trim();
      const nextCount = payload.student_count;
      const cleanedRemarks = payload.remarks?.trim() || null;

      // Build optimistic query & child students
      const optimisticQuery: QueryRecord = {
        ...targetQuery,
        contact_number: contactNumber,
        student_count: nextCount,
        remarks: cleanedRemarks,
        updated_at: now,
      };

      const existingChildren = prevStudents
        .filter((s) => s.query_id === queryId)
        .sort((a, b) => a.student_index - b.student_index);
      const existingByIndex = new Map<number, StudentRecord>();
      for (const stu of existingChildren) {
        existingByIndex.set(stu.student_index, stu);
      }

      const nextChildren: StudentRecord[] = [];
      for (let idx = 1; idx <= nextCount; idx++) {
        const rawName = payload.student_names[idx - 1]?.trim();
        const cleanedName = rawName && rawName.length > 0 ? rawName : "NA";
        const rawAge = payload.student_ages?.[idx - 1]?.trim();
        const cleanedAge = rawAge && rawAge.length > 0 ? rawAge : "NA";
        const existing = existingByIndex.get(idx);
        if (existing) {
          nextChildren.push({
            ...existing,
            contact_number: contactNumber,
            student_name: cleanedName,
            student_age: cleanedAge,
            remarks: cleanedRemarks,
            updated_at: now,
          });
        } else {
          nextChildren.push({
            id: `stu-opt-${Date.now()}-${idx}`,
            query_id: queryId,
            contact_number: contactNumber,
            student_index: idx,
            student_name: cleanedName,
            student_age: cleanedAge,
            remarks: cleanedRemarks,
            application_status: "not_applied",
            communication_status: "pending",
            communication_notes: [],
            assessment_status: "none",
            assessment_teacher_name: null,
            assessment_scheduled_at: null,
            assessment_enrolled_level: null,
            assessment_feedback: null,
            assessment_submitted_at: null,
            demo_status: "none",
            demo_requested_at: null,
            demo_teacher_name: null,
            demo_scheduled_at: null,
            demo_finished_at: null,
            post_demo_feedback: null,
            is_confirmed: false,
            final_outcome: "pending",
            cancellation_reason: null,
            cancellation_custom_reason: null,
            cancellation_pathway: null,
            future_joiner_condition: null,
            cancelled_at: null,
            created_at: now,
            updated_at: now,
          });
        }
      }

      // Apply 0ms optimistic update
      setQueries((prev) =>
        prev.map((q) => (q.id === queryId ? optimisticQuery : q))
      );
      setStudents((prev) => {
        const remaining = prev.filter((s) => s.query_id !== queryId);
        // Preserve newly added/updated students near the top or original order
        const firstIdx = prev.findIndex((s) => s.query_id === queryId);
        if (firstIdx === -1) return [...nextChildren, ...remaining];
        const before = prev
          .slice(0, firstIdx)
          .filter((s) => s.query_id !== queryId);
        const after = prev
          .slice(firstIdx)
          .filter((s) => s.query_id !== queryId);
        return [...before, ...nextChildren, ...after];
      });

      if (!supabaseConfigured) {
        setBanner({
          type: "success",
          text: `Updated enquiry details for ${contactNumber} (${nextCount} student${
            nextCount > 1 ? "s" : ""
          }).`,
        });
        return true;
      }

      try {
        const res = await fetch(`/api/queries/${queryId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          setQueries(prevQueries);
          setStudents(prevStudents);
          setBanner({
            type: "error",
            text: data.error || "Failed to update enquiry details",
          });
          return false;
        }

        const serverQuery = data.query as QueryRecord;
        const serverStudents = (data.students as StudentRecord[]) ?? [];

        setQueries((prev) =>
          prev.map((q) => (q.id === queryId ? serverQuery : q))
        );
        setStudents((prev) => {
          const firstIdx = prev.findIndex((s) => s.query_id === queryId);
          const remaining = prev.filter((s) => s.query_id !== queryId);
          if (firstIdx === -1) return [...serverStudents, ...remaining];
          const before = prev
            .slice(0, firstIdx)
            .filter((s) => s.query_id !== queryId);
          const after = prev
            .slice(firstIdx)
            .filter((s) => s.query_id !== queryId);
          return [...before, ...serverStudents, ...after];
        });
        setBanner({
          type: "success",
          text: `Updated enquiry details for ${serverQuery.contact_number}.`,
        });
        return true;
      } catch {
        setQueries(prevQueries);
        setStudents(prevStudents);
        setBanner({
          type: "error",
          text: "Network error — enquiry edits reverted.",
        });
        return false;
      }
    },
    [supabaseConfigured]
  );

  const updateStudent = useCallback(
    async (
      studentId: string,
      payload: Record<string, unknown>
    ): Promise<boolean> => {
      setBanner(null);

      const snapshot = studentsRef.current.find((s) => s.id === studentId);
      if (!snapshot) return false;

      const seq = (studentUpdateSeqRef.current.get(studentId) ?? 0) + 1;
      studentUpdateSeqRef.current.set(studentId, seq);

      // 0ms Optimistic UI Update applied immediately in memory & ref
      const authorName = userName || userEmail || "Staff";
      const optimistic = applyOptimisticStudentPatch(
        snapshot,
        payload,
        authorName
      );
      const nextList = studentsRef.current.map((s) =>
        s.id === studentId ? optimistic : s
      );
      studentsRef.current = nextList;
      setStudents(nextList);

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
        const isLatest =
          studentUpdateSeqRef.current.get(studentId) === seq;

        if (!res.ok) {
          if (isLatest) {
            setStudents((prev) =>
              prev.map((s) => (s.id === studentId ? snapshot : s))
            );
          }
          setBanner({
            type: "error",
            text: data.error || "Failed to update status",
          });
          return false;
        }

        // Only overwrite local optimistic state if no newer tap occurred while request was in flight
        if (isLatest && data.student) {
          setStudents((prev) =>
            prev.map((s) =>
              s.id === studentId ? (data.student as StudentRecord) : s
            )
          );
        }
        return true;
      } catch {
        if (studentUpdateSeqRef.current.get(studentId) === seq) {
          setStudents((prev) =>
            prev.map((s) => (s.id === studentId ? snapshot : s))
          );
        }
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
      updateQuery,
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
      updateQuery,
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
