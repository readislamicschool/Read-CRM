"use client";

import { useState, type FormEvent } from "react";
import { Phone, Plus, Send, Users, X } from "lucide-react";

interface NewQueryModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: {
    contact_number: string;
    student_count: number;
    student_names: string[];
  }) => Promise<void>;
  submitting: boolean;
}

export function NewQueryModal({
  open,
  onClose,
  onCreate,
  submitting,
}: NewQueryModalProps) {
  const [contactNumber, setContactNumber] = useState("");
  const [studentCount, setStudentCount] = useState(1);
  const [studentNames, setStudentNames] = useState<string[]>([""]);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleCountChange(nextCount: number) {
    setStudentCount(nextCount);
    setStudentNames((prev) =>
      Array.from({ length: nextCount }, (_, i) => prev[i] ?? "")
    );
  }

  function handleNameChange(index: number, value: string) {
    setStudentNames((prev) => {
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
    await onCreate({
      contact_number: cleanedPhone,
      student_count: studentCount,
      student_names: studentNames.slice(0, studentCount),
    });

    setContactNumber("");
    setStudentCount(1);
    setStudentNames([""]);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 backdrop-blur-[1px] sm:items-center sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 pb-8 shadow-2xl sm:max-w-md sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Plus className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-slate-900">New Query</h2>
              <p className="text-xs text-slate-500">Fast mobile inquiry capture</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new query form"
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
          {/* Primary Field: Contact Number */}
          <div>
            <label
              htmlFor="new-query-phone"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Contact Number *
            </label>
            <div className="relative mt-1.5">
              <Phone className="pointer-events-none absolute top-4 left-3.5 h-5 w-5 text-emerald-600" />
              <input
                id="new-query-phone"
                type="tel"
                inputMode="tel"
                required
                autoFocus
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="+971 50 123 4567"
                className="min-h-[54px] w-full rounded-2xl border-2 border-slate-300 bg-slate-50 py-3 pr-4 pl-11 text-lg font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Number of Students Dropdown 1 to 10 */}
          <div>
            <label
              htmlFor="new-query-count"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Number of Students Wanting to Register
            </label>
            <div className="relative mt-1.5">
              <Users className="pointer-events-none absolute top-3.5 left-3.5 h-5 w-5 text-slate-400" />
              <select
                id="new-query-count"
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
          </div>

          {/* Dynamic Student Name Inputs */}
          <div className="space-y-2.5 rounded-2xl bg-slate-50 p-3.5">
            <p className="text-xs font-medium text-slate-500">
              Student Names (Optional — blank saves automatically as <strong>NA</strong>)
            </p>
            {Array.from({ length: studentCount }, (_, idx) => (
              <div key={idx}>
                <label
                  htmlFor={`student-name-${idx}`}
                  className="block text-xs font-medium text-slate-700"
                >
                  Name of Student {idx + 1}
                </label>
                <input
                  id={`student-name-${idx}`}
                  type="text"
                  value={studentNames[idx] ?? ""}
                  onChange={(e) => handleNameChange(idx, e.target.value)}
                  placeholder="Leave blank for NA"
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            ))}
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
            className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-base font-semibold text-white shadow-sm hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitting ? "Saving..." : "Save Query"}
          </button>
        </div>
      </form>
    </div>
  );
}
