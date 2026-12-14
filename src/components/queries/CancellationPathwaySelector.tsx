"use client";

import { Check, Lock, RotateCcw } from "lucide-react";
import type { CancellationPathway } from "@/types/database";
import { CANCELLATION_PATHWAYS } from "@/lib/query-constants";

interface CancellationPathwaySelectorProps {
  selectedPathway: CancellationPathway | null;
  futureJoinerCondition: string;
  onSelectPathway: (next: CancellationPathway | null) => void;
  onChangeCondition: (next: string) => void;
  disabled?: boolean;
  idPrefix?: string;
}

/**
 * Shared mutually exclusive Re-engagement Pathway selector for Cancelled students.
 * Selecting one pathway automatically deselects and disables the remaining two.
 */
export function CancellationPathwaySelector({
  selectedPathway,
  futureJoinerCondition,
  onSelectPathway,
  onChangeCondition,
  disabled = false,
  idPrefix = "pathway",
}: CancellationPathwaySelectorProps) {
  function handleToggle(pathway: CancellationPathway) {
    if (disabled) return;
    if (selectedPathway === pathway) {
      onSelectPathway(null);
      return;
    }
    if (selectedPathway === null) {
      onSelectPathway(pathway);
    }
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-rose-200/80 bg-rose-50/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-800">
            Re-engagement Pathway
          </p>
          <p className="text-[11px] text-slate-500">
            {selectedPathway
              ? "Active selection locks the other two options. Tap Clear to switch."
              : "Assign one mutually exclusive follow-up pathway (optional)."}
          </p>
        </div>
        {selectedPathway && !disabled && (
          <button
            type="button"
            onClick={() => onSelectPathway(null)}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 active:scale-95"
          >
            <RotateCcw className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      <div
        role="group"
        aria-label="Cancelled re-engagement pathway"
        className="space-y-2"
      >
        {CANCELLATION_PATHWAYS.map((item) => {
          const isSelected = selectedPathway === item.value;
          const isLockedOut =
            disabled || (selectedPathway !== null && !isSelected);

          return (
            <button
              key={item.value}
              type="button"
              disabled={isLockedOut}
              aria-pressed={isSelected}
              onClick={() => handleToggle(item.value)}
              className={`flex min-h-[52px] w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                isSelected
                  ? item.activeButtonClass
                  : isLockedOut
                  ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-55"
                  : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99]"
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold leading-tight">{item.label}</p>
                <p
                  className={`mt-0.5 whitespace-normal break-words text-[11px] leading-snug ${
                    isLockedOut ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  {item.subtitle}
                </p>
              </div>
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                  isSelected
                    ? "border-slate-800 bg-slate-800 text-white"
                    : isLockedOut
                    ? "border-slate-200 bg-slate-200 text-slate-400"
                    : "border-slate-300 bg-white"
                }`}
              >
                {isSelected ? (
                  <Check className="h-3.5 w-3.5" />
                ) : isLockedOut && selectedPathway !== null ? (
                  <Lock className="h-3 w-3" />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {selectedPathway === "future_joiner" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5">
          <label
            htmlFor={`${idPrefix}-future-condition`}
            className="block text-xs font-semibold text-amber-950"
          >
            Condition Required for Enrollment *
          </label>
          <p className="mt-0.5 text-[11px] text-amber-800/90">
            Specify the condition needed before the student can join (e.g., fee discount, timing adjustment).
          </p>
          <textarea
            id={`${idPrefix}-future-condition`}
            rows={2}
            required
            disabled={disabled}
            value={futureJoinerCondition}
            onChange={(e) => onChangeCondition(e.target.value)}
            placeholder="e.g., Needs 20% fee discount or UAE evening 7 PM batch availability..."
            className="mt-1.5 w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none disabled:bg-slate-100 sm:text-sm"
          />
        </div>
      )}
    </div>
  );
}
