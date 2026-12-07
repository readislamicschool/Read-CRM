import type {
  ApplicationStatus,
  BatchSizePreference,
  LeadPipelineStage,
  LeadSource,
  PostDemoOutcome,
  ProgramType,
  RejectionReason,
  SessionType,
} from "@/types/database";

export const ENROLLMENT_BLOCKED_MESSAGE =
  "Cannot enroll student: Application has not been submitted yet. Please mark as Applied first.";

export const APPLICATION_STATUS_META: Record<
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

export const PROGRAM_OPTIONS: Array<{ value: ProgramType; label: string }> = [
  { value: "online_madrasa", label: "Online Madrasa" },
];

export const PROGRAM_LABELS: Record<ProgramType, string> = {
  online_madrasa: "Online Madrasa",
};

export const BATCH_SIZE_OPTIONS: Array<{
  value: BatchSizePreference;
  label: string;
  routesTodirasa?: boolean;
}> = [
  {
    value: "one_on_one",
    label: "One-on-One Private Tutoring",
    routesTodirasa: true,
  },
  { value: "micro_batch_1_5", label: "Micro Batch (1-5 students)" },
  { value: "regular_batch_10", label: "Regular Batch (10 students)" },
];

export const BATCH_SIZE_LABELS: Record<BatchSizePreference, string> = {
  one_on_one: "One-on-One Private Tutoring",
  micro_batch_1_5: "Micro Batch (1-5 students)",
  regular_batch_10: "Regular Batch (10 students)",
};

export const LEAD_SOURCE_OPTIONS: Array<{ value: LeadSource; label: string }> = [
  { value: "website", label: "Website Form" },
  { value: "whatsapp", label: "WhatsApp Inquiry" },
  { value: "referral", label: "Parent Referral" },
  { value: "social_media", label: "Social Media" },
  { value: "walk_in", label: "Direct / Phone" },
  { value: "other", label: "Other" },
];

export const REJECTION_REASONS: Array<{
  value: RejectionReason;
  label: string;
  triggersdirasa?: boolean;
}> = [
  { value: "high_fees", label: "High Fees" },
  { value: "scheduling_conflicts", label: "Scheduling Conflicts" },
  { value: "batch_size_preferences", label: "Batch Size Preferences" },
  {
    value: "explicit_1on1_request",
    label: "Explicit 1-on-1 Request (Auto-routes to Dirasa)",
    triggersdirasa: true,
  },
  { value: "demo_dissatisfaction", label: "Demo Dissatisfaction" },
  { value: "curriculum_mismatch", label: "Curriculum Mismatch" },
];

export const REJECTION_REASON_LABELS: Record<RejectionReason, string> = Object.fromEntries(
  REJECTION_REASONS.map((r) => [r.value, r.label])
) as Record<RejectionReason, string>;

export const PIPELINE_STAGES: Array<{
  key: LeadPipelineStage;
  label: string;
  badgeClass: string;
  accentClass: string;
}> = [
  {
    key: "new_inquiry",
    label: "New Inquiry",
    badgeClass: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20",
    accentClass: "border-t-sky-500",
  },
  {
    key: "assessment_scheduled",
    label: "Assessment Scheduled",
    badgeClass: "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20",
    accentClass: "border-t-indigo-500",
  },
  {
    key: "demo_scheduled",
    label: "Demo Scheduled",
    badgeClass: "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-600/20",
    accentClass: "border-t-violet-500",
  },
  {
    key: "post_demo_review",
    label: "Post-Demo Review",
    badgeClass: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20",
    accentClass: "border-t-amber-500",
  },
  {
    key: "follow_up",
    label: "Follow-Up",
    badgeClass: "bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-600/20",
    accentClass: "border-t-orange-500",
  },
  {
    key: "enrolled",
    label: "Enrolled",
    badgeClass: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
    accentClass: "border-t-emerald-500",
  },
  {
    key: "transferred_dirasa",
    label: "Transferred to Dirasa",
    badgeClass: "bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-600/30",
    accentClass: "border-t-teal-600",
  },
  {
    key: "rejected",
    label: "Rejected",
    badgeClass: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20",
    accentClass: "border-t-rose-500",
  },
];

export const PIPELINE_STAGE_MAP: Record<
  LeadPipelineStage,
  (typeof PIPELINE_STAGES)[number]
> = Object.fromEntries(PIPELINE_STAGES.map((s) => [s.key, s])) as Record<
  LeadPipelineStage,
  (typeof PIPELINE_STAGES)[number]
>;

export const SESSION_TYPE_LABELS: Record<SessionType, string> = {
  assessment: "Placement Assessment",
  demo: "Live Trial Demo",
};

export const POST_DEMO_OUTCOME_OPTIONS: Array<{
  value: PostDemoOutcome;
  label: string;
}> = [
  { value: "ready_to_enroll", label: "Ready to Enroll (Read Online Islamic School)" },
  { value: "needs_follow_up", label: "Needs Follow-Up Call" },
  {
    value: "transfer_dirasa",
    label: "Requires 1-on-1 — Transfer to Dirasa",
  },
  { value: "rejected", label: "Rejected (Record Reason)" },
];
