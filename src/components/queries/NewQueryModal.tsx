"use client";

import { useState, type FormEvent } from "react";
import { Check, Phone, Plus, Send, Users, X } from "lucide-react";
import type { CancellationPathway, CancellationReason } from "@/types/database";
import {
  CANCELLATION_REASONS,
  getConflictingInitialStatuses,
  INITIAL_STATUS_OPTIONS,
  type InitialQueryStatus,
} from "@/lib/query-constants";
import { CancellationPathwaySelector } from "./CancellationPathwaySelector";

interface NewQueryModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: {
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
  const [studentAges, setStudentAges] = useState<string[]>([""]);
  const [remarks, setRemarks] = useState("");
  const [selectedStatuses, setSelectedStatuses] = useState<
    InitialQueryStatus[]
  >(["not_applied"]);
  const [cancellationReason, setCancellationReason] = useState<
    CancellationReason | ""
  >("");
  const [cancellationCustomReason, setCancellationCustomReason] = useState("");
  const [cancellationPathway, setCancellationPathway] =
    useState<CancellationPathway | null>(null);
  const [futureJoinerCondition, setFutureJoinerCondition] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleCountChange(nextCount: number) {
    setStudentCount(nextCount);
    setStudentNames((prev) =>
      Array.from({ length: nextCount }, (_, i) => prev[i] ?? "")
    );
    setStudentAges((prev) =>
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

  function handleAgeChange(index: number, value: string) {
    setStudentAges((prev) => {
      const copy = [...prev];
      copy[index] = value;
      return copy;
    });
  }

  function handleToggleStatus(status: InitialQueryStatus) {
    setError(null);
    setSelectedStatuses((prev) => {
      if (prev.includes(status)) {
        const next = prev.filter((s) => s !== status);
        if (status === "cancelled") {
          setCancellationReason("");
          setCancellationCustomReason("");
          setCancellationPathway(null);
          setFutureJoinerCondition("");
        }
        return next;
      }

      const conflicts = getConflictingInitialStatuses(prev, status);
      const filtered = prev.filter((s) => !conflicts.includes(s));
      if (conflicts.includes("cancelled")) {
        setCancellationReason("");
        setCancellationCustomReason("");
        setCancellationPathway(null);
        setFutureJoinerCondition("");
      }
      return [...filtered, status];
    });
  }

  const isCancelledSelected = selectedStatuses.includes("cancelled");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedPhone = contactNumber.trim();
    if (!cleanedPhone) {
      setError("Contact Number is required");
      return;
    }

    if (
      isCancelledSelected &&
      cancellationReason === "other" &&
      !cancellationCustomReason.trim()
    ) {
      setError("Please enter the custom cancellation reason.");
      return;
    }

    if (
      isCancelledSelected &&
      cancellationPathway === "future_joiner" &&
      !futureJoinerCondition.trim()
    ) {
      setError(
        "Please enter the exact condition required for Future Joiner enrollment."
      );
      return;
    }

    setError(null);
    await onCreate({
      contact_number: cleanedPhone,
      student_count: studentCount,
      student_names: studentNames.slice(0, studentCount),
      student_ages: studentAges.slice(0, studentCount),
      remarks: remarks.trim() || null,
      initial_statuses: selectedStatuses,
      ...(isCancelledSelected &&
        cancellationReason && {
          cancellation_reason: cancellationReason,
          cancellation_custom_reason:
            cancellationReason === "other"
              ? cancellationCustomReason.trim()
              : null,
        }),
      ...(isCancelledSelected &&
        cancellationPathway && {
          cancellation_pathway: cancellationPathway,
          future_joiner_condition:
            cancellationPathway === "future_joiner"
              ? futureJoinerCondition.trim()
              : null,
        }),
    });

    setContactNumber("");
    setStudentCount(1);
    setStudentNames([""]);
    setStudentAges([""]);
    setRemarks("");
    setSelectedStatuses(["not_applied"]);
    setCancellationReason("");
    setCancellationCustomReason("");
    setCancellationPathway(null);
    setFutureJoinerCondition("");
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

          {/* Dynamic Student Name & Age Inputs */}
          <div className="space-y-2.5 rounded-2xl bg-slate-50 p-3.5">
            <p className="text-xs font-medium text-slate-500">
              Student Details (Optional — blank Name or Age saves automatically as{" "}
              <strong>NA</strong>)
            </p>
            {Array.from({ length: studentCount }, (_, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_92px] gap-2">
                <div>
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
                    placeholder="Blank = NA"
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`student-age-${idx}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Age
                  </label>
                  <input
                    id={`student-age-${idx}`}
                    type="text"
                    inputMode="numeric"
                    value={studentAges[idx] ?? ""}
                    onChange={(e) => handleAgeChange(idx, e.target.value)}
                    placeholder="NA"
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-center text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Multi-Select Status Checklist / Tags with Mutual Exclusion */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Initial Statuses (Multi-Select)
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                {selectedStatuses.length} selected
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Tap to combine active states (e.g., Confirm + Applied or Not Enrolled).
            </p>

            <div
              role="group"
              aria-label="Initial Statuses"
              className="mt-2 grid grid-cols-2 gap-2"
            >
              {INITIAL_STATUS_OPTIONS.map((opt) => {
                const isSelected = selectedStatuses.includes(opt.value);
                const conflicts = getConflictingInitialStatuses(
                  selectedStatuses,
                  opt.value
                );
                const isDisabled = !isSelected && conflicts.length > 0;

                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isDisabled}
                    aria-pressed={isSelected}
                    onClick={() => handleToggleStatus(opt.value)}
                    className={`flex min-h-[48px] items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                      isSelected
                        ? opt.value === "cancelled"
                          ? "border-rose-600 bg-rose-50 text-rose-800 ring-1 ring-rose-500/30"
                          : opt.value === "confirm"
                          ? "border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-500/30"
                          : "border-emerald-600 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-500/30"
                        : isDisabled
                        ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-55"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:scale-[0.98]"
                    }`}
                  >
                    <span className="leading-tight">{opt.label}</span>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        isSelected
                          ? opt.value === "cancelled"
                            ? "border-rose-600 bg-rose-600 text-white"
                            : opt.value === "confirm"
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Cancellation Reason when Cancelled is selected */}
          {isCancelledSelected && (
            <div className="space-y-2.5 rounded-2xl border border-rose-200 bg-rose-50/50 p-3.5">
              <div>
                <label
                  htmlFor="new-query-cancel-reason"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Reason of Cancellation (Optional)
                </label>
                <select
                  id="new-query-cancel-reason"
                  value={cancellationReason}
                  onChange={(e) =>
                    setCancellationReason(
                      e.target.value as CancellationReason | ""
                    )
                  }
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-rose-500 focus:outline-none sm:text-sm"
                >
                  <option value="">Select reason (optional)...</option>
                  {CANCELLATION_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              {cancellationReason === "other" && (
                <div>
                  <label
                    htmlFor="new-query-cancel-custom"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Custom Cancellation Reason *
                  </label>
                  <input
                    id="new-query-cancel-custom"
                    type="text"
                    required
                    value={cancellationCustomReason}
                    onChange={(e) => setCancellationCustomReason(e.target.value)}
                    placeholder="Enter specific reason..."
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-rose-500 focus:outline-none sm:text-sm"
                  />
                </div>
              )}

              <CancellationPathwaySelector
                idPrefix="new-query"
                selectedPathway={cancellationPathway}
                futureJoinerCondition={futureJoinerCondition}
                onSelectPathway={(next) => {
                  setCancellationPathway(next);
                  if (next !== "future_joiner") {
                    setFutureJoinerCondition("");
                  }
                }}
                onChangeCondition={setFutureJoinerCondition}
              />
            </div>
          )}

          {/* Optional Remarks Field */}
          <div>
            <label
              htmlFor="new-query-remarks"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Remarks (Optional)
            </label>
            <textarea
              id="new-query-remarks"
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
