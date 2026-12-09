"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, Pencil, Phone, Save, Users, X } from "lucide-react";
import type { QueryRecord, StudentRecord } from "@/types/database";
import type { UpdateQueryPayload } from "./QueryDataProvider";

interface EditQueryModalProps {
  query: QueryRecord | null;
  childStudents: StudentRecord[];
  onClose: () => void;
  onSave: (queryId: string, payload: UpdateQueryPayload) => Promise<boolean>;
}

function EditQueryForm({
  query,
  childStudents,
  onClose,
  onSave,
}: {
  query: QueryRecord;
  childStudents: StudentRecord[];
  onClose: () => void;
  onSave: (queryId: string, payload: UpdateQueryPayload) => Promise<boolean>;
}) {
  const ordered = [...childStudents].sort(
    (a, b) => a.student_index - b.student_index
  );
  const initialCount = Math.max(1, Math.min(10, query.student_count || ordered.length || 1));

  const [contactNumber, setContactNumber] = useState(query.contact_number);
  const [studentCount, setStudentCount] = useState(initialCount);
  const [studentNames, setStudentNames] = useState<string[]>(() =>
    Array.from({ length: initialCount }, (_, idx) => {
      const existing = ordered[idx]?.student_name ?? "";
      return existing === "NA" ? "" : existing;
    })
  );
  const [studentAges, setStudentAges] = useState<string[]>(() =>
    Array.from({ length: initialCount }, (_, idx) => {
      const existing = ordered[idx]?.student_age ?? "";
      return existing === "NA" ? "" : existing;
    })
  );
  const [remarks, setRemarks] = useState(
    query.remarks ?? ordered.find((s) => s.remarks)?.remarks ?? ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleCountChange(nextCount: number) {
    setStudentCount(nextCount);
    setStudentNames((prev) =>
      Array.from({ length: nextCount }, (_, idx) => {
        if (prev[idx] !== undefined) return prev[idx];
        const existing = ordered[idx]?.student_name ?? "";
        return existing === "NA" ? "" : existing;
      })
    );
    setStudentAges((prev) =>
      Array.from({ length: nextCount }, (_, idx) => {
        if (prev[idx] !== undefined) return prev[idx];
        const existing = ordered[idx]?.student_age ?? "";
        return existing === "NA" ? "" : existing;
      })
    );
  }

  function handleNameChange(index: number, value: string) {
    setStudentNames((prev) => {
      const copy = [...prev];
      copy[index] = value;
      return copy;
    });
  }

  function handleAgeChange(index: number, value: string) {
    setStudentAges((prev) => {
      const copy = [...prev];
      copy[index] = value;
      return copy;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedPhone = contactNumber.trim();
    if (!cleanedPhone) {
      setError("Contact Number is required");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const ok = await onSave(query.id, {
        contact_number: cleanedPhone,
        student_count: studentCount,
        student_names: studentNames.slice(0, studentCount),
        student_ages: studentAges.slice(0, studentCount),
        remarks: remarks.trim() || null,
      });
      if (ok) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  }

  const removedStudents = ordered.filter((s) => s.student_index > studentCount);

  return (
    <form
      onSubmit={handleSubmit}
      className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 pb-8 shadow-2xl sm:max-w-md sm:rounded-2xl sm:p-6"
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <Pencil className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Edit Enquiry Details
            </h2>
            <p className="text-xs text-slate-500">
              Update contact number, names &amp; student count
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close edit enquiry modal"
          className="flex h-12 w-12 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="mt-4 space-y-4">
        {/* Contact Number */}
        <div>
          <label
            htmlFor="edit-query-phone"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Contact Number *
          </label>
          <div className="relative mt-1.5">
            <Phone className="pointer-events-none absolute top-4 left-3.5 h-5 w-5 text-emerald-600" />
            <input
              id="edit-query-phone"
              type="tel"
              inputMode="tel"
              required
              value={contactNumber}
              onChange={(e) => setContactNumber(e.target.value)}
              placeholder="+971 50 123 4567"
              className="min-h-[54px] w-full rounded-2xl border-2 border-slate-300 bg-slate-50 py-3 pr-4 pl-11 text-lg font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Updates contact number for all students linked to this enquiry.
          </p>
        </div>

        {/* Number of Students in Enquiry */}
        <div>
          <label
            htmlFor="edit-query-count"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Number of Students in Enquiry
          </label>
          <div className="relative mt-1.5">
            <Users className="pointer-events-none absolute top-3.5 left-3.5 h-5 w-5 text-slate-400" />
            <select
              id="edit-query-count"
              value={studentCount}
              onChange={(e) => handleCountChange(Number(e.target.value))}
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-4 pl-11 text-base font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              {Array.from({ length: 10 }, (_, idx) => idx + 1).map((num) => (
                <option key={num} value={num}>
                  {num} {num === 1 ? "Student" : "Students"}
                </option>
              ))}
            </select>
          </div>

          {removedStudents.length > 0 && (
            <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Reducing count will remove {removedStudents.length} trailing student
                {removedStudents.length > 1 ? "s" : ""} (
                {removedStudents
                  .map((s) =>
                    s.student_name === "NA"
                      ? `Student #${s.student_index}`
                      : s.student_name
                  )
                  .join(", ")}
                ).
              </span>
            </div>
          )}
        </div>

        {/* Dynamic Student Names & Ages */}
        <div className="space-y-2.5 rounded-2xl bg-slate-50 p-3.5">
          <p className="text-xs font-medium text-slate-500">
            Student Details (blank Name or Age saves as <strong>NA</strong>)
          </p>
          {Array.from({ length: studentCount }, (_, idx) => {
            const isNewSlot = idx >= ordered.length;
            return (
              <div key={idx} className="grid grid-cols-[1fr_92px] gap-2">
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor={`edit-student-name-${idx}`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Name of Student {idx + 1}
                    </label>
                    {isNewSlot && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        New
                      </span>
                    )}
                  </div>
                  <input
                    id={`edit-student-name-${idx}`}
                    type="text"
                    value={studentNames[idx] ?? ""}
                    onChange={(e) => handleNameChange(idx, e.target.value)}
                    placeholder="Blank = NA"
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`edit-student-age-${idx}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Age
                  </label>
                  <input
                    id={`edit-student-age-${idx}`}
                    type="text"
                    inputMode="numeric"
                    value={studentAges[idx] ?? ""}
                    onChange={(e) => handleAgeChange(idx, e.target.value)}
                    placeholder="NA"
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-center text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Remarks */}
        <div>
          <label
            htmlFor="edit-query-remarks"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Remarks (Optional)
          </label>
          <textarea
            id="edit-query-remarks"
            rows={2}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Add any remarks, preferred timings, or parent notes..."
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none sm:text-sm"
          />
        </div>
      </div>

      <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[48px] flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-base font-semibold text-white shadow-sm hover:bg-slate-800 active:bg-slate-950 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {submitting ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </form>
  );
}

export function EditQueryModal({
  query,
  childStudents,
  onClose,
  onSave,
}: EditQueryModalProps) {
  if (!query) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 backdrop-blur-[1px] sm:items-center sm:p-4">
      <EditQueryForm
        key={`${query.id}-${query.updated_at}`}
        query={query}
        childStudents={childStudents}
        onClose={onClose}
        onSave={onSave}
      />
    </div>
  );
}
