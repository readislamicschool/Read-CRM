import type {
  ApplicationStatus,
  AssessmentStatus,
  CancellationReason,
  CommunicationStatus,
  DemoStatus,
  FinalOutcome,
} from "@/types/database";

export const APPLICATION_META: Record<
  ApplicationStatus,
  { label: string; badgeClass: string }
> = {
  applied: {
    label: "Applied",
    badgeClass: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
  },
  not_applied: {
    label: "Not Applied",
    badgeClass: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20",
  },
};

export const COMMUNICATION_META: Record<
  CommunicationStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "Not Contacted",
    badgeClass: "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20",
  },
  in_progress: {
    label: "Communication In Progress",
    badgeClass: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20",
  },
  completed: {
    label: "Comm. Done",
    badgeClass: "bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-600/20",
  },
};

export const ASSESSMENT_META: Record<
  AssessmentStatus,
  { label: string; badgeClass: string }
> = {
  none: {
    label: "No Assessment",
    badgeClass: "bg-slate-100 text-slate-500",
  },
  pending: {
    label: "Assessment Pending",
    badgeClass: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20",
  },
  scheduled: {
    label: "Assessment Scheduled",
    badgeClass: "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20",
  },
  completed: {
    label: "Assessed",
    badgeClass: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
  },
};

export const DEMO_META: Record<
  DemoStatus,
  { label: string; badgeClass: string }
> = {
  none: {
    label: "No Demo",
    badgeClass: "bg-slate-100 text-slate-500",
  },
  requested: {
    label: "Requested Demo",
    badgeClass: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20",
  },
  scheduled: {
    label: "Demo Scheduled",
    badgeClass: "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-600/20",
  },
  finished: {
    label: "Demo Finished",
    badgeClass: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
  },
};

export const OUTCOME_META: Record<
  FinalOutcome,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "In Pipeline",
    badgeClass: "bg-slate-100 text-slate-700",
  },
  enrolled: {
    label: "Enrolled",
    badgeClass: "bg-emerald-600 text-white",
  },
  not_enrolled: {
    label: "Not Enrolled",
    badgeClass: "bg-orange-50 text-orange-800 ring-1 ring-inset ring-orange-600/20",
  },
  cancelled: {
    label: "Cancelled",
    badgeClass: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20",
  },
};

export const CANCELLATION_REASONS: Array<{
  value: CancellationReason;
  label: string;
}> = [
  { value: "high_fees", label: "High Fees" },
  { value: "scheduling_conflict", label: "Scheduling Conflict" },
  { value: "prefers_1on1", label: "Prefers 1-on-1 Tutoring" },
  { value: "not_interested", label: "Not Interested / Unresponsive" },
  { value: "curriculum_mismatch", label: "Curriculum Mismatch" },
  { value: "demo_dissatisfaction", label: "Demo Dissatisfaction" },
  { value: "other", label: "Other (Custom Reason)" },
];

export const CANCELLATION_REASON_LABELS: Record<CancellationReason, string> =
  Object.fromEntries(CANCELLATION_REASONS.map((r) => [r.value, r.label])) as Record<
    CancellationReason,
    string
  >;
