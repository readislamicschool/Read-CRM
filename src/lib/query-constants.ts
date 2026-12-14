import type {
  ApplicationStatus,
  AssessmentStatus,
  CancellationPathway,
  CancellationReason,
  CommunicationStatus,
  DemoStatus,
  FinalOutcome,
  StudentRecord,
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

export const CONFIRM_META = {
  label: "Confirm",
  confirmedLabel: "Confirmed",
  badgeClass: "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/25",
  activeButtonClass: "border-blue-600 bg-blue-600 text-white",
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

export const CANCELLATION_PATHWAYS: Array<{
  value: CancellationPathway;
  label: string;
  subtitle: string;
  badgeClass: string;
  activeButtonClass: string;
}> = [
  {
    value: "future_joiner",
    label: "Future Joiner",
    subtitle: "May join later once specific condition is resolved (e.g., fee discount, timing)",
    badgeClass: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/25",
    activeButtonClass: "border-amber-600 bg-amber-50 text-amber-900 ring-1 ring-amber-500/30",
  },
  {
    value: "dirasa_stream",
    label: "Dirasa Stream",
    subtitle: "Transitioning to the 1-on-1 stream",
    badgeClass: "bg-indigo-50 text-indigo-800 ring-1 ring-inset ring-indigo-600/25",
    activeButtonClass: "border-indigo-600 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-500/30",
  },
  {
    value: "bridge_program",
    label: "Bridge Program",
    subtitle: "Moving to the parallel bridge course",
    badgeClass: "bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-600/25",
    activeButtonClass: "border-teal-600 bg-teal-50 text-teal-900 ring-1 ring-teal-500/30",
  },
];

export const CANCELLATION_PATHWAY_META: Record<
  CancellationPathway,
  (typeof CANCELLATION_PATHWAYS)[number]
> = Object.fromEntries(
  CANCELLATION_PATHWAYS.map((item) => [item.value, item])
) as Record<CancellationPathway, (typeof CANCELLATION_PATHWAYS)[number]>;

export const CANCELLATION_PATHWAY_LABELS: Record<CancellationPathway, string> =
  Object.fromEntries(
    CANCELLATION_PATHWAYS.map((item) => [item.value, item.label])
  ) as Record<CancellationPathway, string>;

export type InitialQueryStatus =
  | "not_applied"
  | "applied"
  | "communication_in_progress"
  | "assessment_pending"
  | "requested_demo"
  | "confirm"
  | "enrolled"
  | "not_enrolled"
  | "cancelled";

export const INITIAL_STATUS_OPTIONS: Array<{
  value: InitialQueryStatus;
  label: string;
}> = [
  { value: "applied", label: "Applied" },
  { value: "not_applied", label: "Not Applied" },
  { value: "communication_in_progress", label: "Communication in Progress" },
  { value: "assessment_pending", label: "Assessment Scheduled/Pending" },
  { value: "requested_demo", label: "Requested Demo" },
  { value: "confirm", label: "Confirm" },
  { value: "enrolled", label: "Enrolled" },
  { value: "not_enrolled", label: "Not Enrolled" },
  { value: "cancelled", label: "Cancelled" },
];

const MUTUALLY_EXCLUSIVE_GROUPS: InitialQueryStatus[][] = [
  ["applied", "not_applied"],
  ["enrolled", "not_enrolled", "cancelled"],
  ["confirm", "cancelled"],
];

export function getConflictingInitialStatuses(
  selected: InitialQueryStatus[],
  candidate: InitialQueryStatus
): InitialQueryStatus[] {
  const conflicts: InitialQueryStatus[] = [];
  for (const group of MUTUALLY_EXCLUSIVE_GROUPS) {
    if (group.includes(candidate)) {
      for (const peer of group) {
        if (peer !== candidate && selected.includes(peer)) {
          conflicts.push(peer);
        }
      }
    }
  }
  return conflicts;
}

export function validateInitialStatuses(
  statuses: InitialQueryStatus[]
): string | null {
  for (const group of MUTUALLY_EXCLUSIVE_GROUPS) {
    const activeInGroup = group.filter((s) => statuses.includes(s));
    if (activeInGroup.length > 1) {
      return `Mutually exclusive statuses cannot be combined: ${activeInGroup.join(
        ", "
      )}`;
    }
  }
  return null;
}

export function resolveInitialStatusFields(params: {
  initialStatuses?: InitialQueryStatus[];
  cancellationReason?: CancellationReason | null;
  cancellationCustomReason?: string | null;
  cancellationPathway?: CancellationPathway | null;
  futureJoinerCondition?: string | null;
  nowIso?: string;
}): {
  application_status: ApplicationStatus;
  communication_status: CommunicationStatus;
  assessment_status: AssessmentStatus;
  demo_status: DemoStatus;
  demo_requested_at: string | null;
  is_confirmed: boolean;
  final_outcome: FinalOutcome;
  cancellation_reason: CancellationReason | null;
  cancellation_custom_reason: string | null;
  cancellation_pathway: CancellationPathway | null;
  future_joiner_condition: string | null;
  cancelled_at: string | null;
} {
  const statuses = params.initialStatuses ?? [];
  const now = params.nowIso ?? new Date().toISOString();
  const isCancelled = statuses.includes("cancelled");
  const pathway = isCancelled ? params.cancellationPathway ?? null : null;

  return {
    application_status: statuses.includes("applied") ? "applied" : "not_applied",
    communication_status: statuses.includes("communication_in_progress")
      ? "in_progress"
      : "pending",
    assessment_status: statuses.includes("assessment_pending")
      ? "pending"
      : "none",
    demo_status: statuses.includes("requested_demo") ? "requested" : "none",
    demo_requested_at: statuses.includes("requested_demo") ? now : null,
    is_confirmed: statuses.includes("confirm") && !isCancelled,
    final_outcome: statuses.includes("enrolled")
      ? "enrolled"
      : statuses.includes("not_enrolled")
      ? "not_enrolled"
      : isCancelled
      ? "cancelled"
      : "pending",
    cancellation_reason: isCancelled
      ? params.cancellationReason ?? null
      : null,
    cancellation_custom_reason:
      isCancelled && params.cancellationReason === "other"
        ? params.cancellationCustomReason?.trim() || null
        : null,
    cancellation_pathway: pathway,
    future_joiner_condition:
      isCancelled && pathway === "future_joiner"
        ? params.futureJoinerCondition?.trim() || null
        : null,
    cancelled_at: isCancelled ? now : null,
  };
}

export function formatCancellationPathwayDetail(
  student: Pick<
    StudentRecord,
    "final_outcome" | "cancellation_pathway" | "future_joiner_condition"
  >
): string {
  if (student.final_outcome !== "cancelled" || !student.cancellation_pathway) {
    return "—";
  }
  const label = CANCELLATION_PATHWAY_LABELS[student.cancellation_pathway];
  if (
    student.cancellation_pathway === "future_joiner" &&
    student.future_joiner_condition?.trim()
  ) {
    return `${label}: ${student.future_joiner_condition.trim()}`;
  }
  return label;
}

export const ENROLLMENT_LEVELS: readonly number[] = Array.from(
  { length: 14 },
  (_, index) => index + 1
);

export function formatEnrollmentLevelLabel(level: number): string {
  return `Level ${level}`;
}

export function parseEnrollmentLevelNumber(
  raw: string | null | undefined
): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const levelWordMatch = trimmed.match(/\blevel\s*[-:#]?\s*0*(\d{1,2})\b/i);
  if (levelWordMatch) {
    const parsed = Number.parseInt(levelWordMatch[1], 10);
    if (parsed >= 1 && parsed <= 14) return parsed;
  }

  const shortPrefixMatch = trimmed.match(/^(?:l\s*)?0*(\d{1,2})(?:\b|$)/i);
  if (shortPrefixMatch) {
    const parsed = Number.parseInt(shortPrefixMatch[1], 10);
    if (parsed >= 1 && parsed <= 14) return parsed;
  }

  return null;
}

export interface LevelBreakdownItem {
  level: number;
  label: string;
  count: number;
  percent: number;
}

export interface LevelBreakdownSummary {
  confirmedTotal: number;
  assignedTotal: number;
  unassignedConfirmedCount: number;
  maxLevelCount: number;
  levels: LevelBreakdownItem[];
}

export function buildLevelBreakdown(
  students: StudentRecord[]
): LevelBreakdownSummary {
  const counts = new Map<number, number>();
  for (const level of ENROLLMENT_LEVELS) {
    counts.set(level, 0);
  }

  let confirmedTotal = 0;
  let assignedTotal = 0;
  let unassignedConfirmedCount = 0;

  for (const student of students) {
    if (!student.is_confirmed) continue;
    confirmedTotal += 1;

    const levelNum = parseEnrollmentLevelNumber(
      student.assessment_enrolled_level
    );
    if (levelNum !== null) {
      counts.set(levelNum, (counts.get(levelNum) ?? 0) + 1);
      assignedTotal += 1;
    } else {
      unassignedConfirmedCount += 1;
    }
  }

  let maxLevelCount = 0;
  for (const count of counts.values()) {
    if (count > maxLevelCount) maxLevelCount = count;
  }

  const levels: LevelBreakdownItem[] = ENROLLMENT_LEVELS.map((level) => {
    const count = counts.get(level) ?? 0;
    return {
      level,
      label: formatEnrollmentLevelLabel(level),
      count,
      percent:
        confirmedTotal > 0 ? Math.round((count / confirmedTotal) * 100) : 0,
    };
  });

  return {
    confirmedTotal,
    assignedTotal,
    unassignedConfirmedCount,
    maxLevelCount,
    levels,
  };
}
