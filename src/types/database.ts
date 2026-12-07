export type AppRole = "admin" | "manager" | "sales_rep" | "viewer";

export type ContactStatus = "lead" | "active" | "inactive";

export type DealStage =
  | "lead"
  | "qualified"
  | "proposal"
  | "negotiation"
  | "closed_won"
  | "closed_lost";

export type ActivityType = "note" | "call" | "email" | "meeting";

export type ProgramType = "online_madrasa";

export type BatchSizePreference =
  | "one_on_one"
  | "micro_batch_1_5"
  | "regular_batch_10";

export type LeadSource =
  | "website"
  | "whatsapp"
  | "referral"
  | "social_media"
  | "walk_in"
  | "other";

export type ApplicationStatus = "not_applied" | "applied";

export type LeadPipelineStage =
  | "new_inquiry"
  | "assessment_scheduled"
  | "demo_scheduled"
  | "post_demo_review"
  | "follow_up"
  | "enrolled"
  | "rejected"
  | "transferred_dirasa";

export type RejectionReason =
  | "high_fees"
  | "scheduling_conflicts"
  | "batch_size_preferences"
  | "explicit_1on1_request"
  | "demo_dissatisfaction"
  | "curriculum_mismatch";

export type RoutingTarget = "read_school" | "dirasa";

export type RoutingStatus =
  | "none"
  | "transferred"
  | "webhook_delivered"
  | "webhook_failed";

export type SessionType = "assessment" | "demo";

export type SessionStatus =
  | "scheduled"
  | "completed"
  | "no_show"
  | "cancelled"
  | "rescheduled";

export type PostDemoOutcome =
  | "ready_to_enroll"
  | "needs_follow_up"
  | "transfer_dirasa"
  | "rejected";

export type dirasaTriggerReason =
  | "inquiry_1on1_batch"
  | "explicit_1on1_rejection"
  | "post_demo_1on1_recommendation"
  | "manual_transfer";

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: AppRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Account = {
  id: string;
  name: string;
  industry: string | null;
  website: string | null;
  phone: string | null;
  annual_revenue: number | null;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
};

export type Contact = {
  id: string;
  account_id: string | null;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  status: ContactStatus;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
};

export type Deal = {
  id: string;
  title: string;
  account_id: string | null;
  contact_id: string | null;
  value: number;
  currency: string;
  stage: DealStage;
  expected_close_date: string | null;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
};

export type Activity = {
  id: string;
  type: ActivityType;
  subject: string;
  description: string | null;
  contact_id: string | null;
  deal_id: string | null;
  owner_id: string | null;
  occurred_at: string;
  created_at: string;
};

export type AuditLog = {
  id: string;
  actor_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type Teacher = {
  id: string;
  profile_id: string | null;
  full_name: string;
  email: string | null;
  specialties: string[];
  timezone: string;
  is_active: boolean;
  created_at: string;
};

export type Lead = {
  id: string;
  student_name: string;
  student_age: number;
  guardian_name: string;
  email: string | null;
  phone: string;
  timezone: string;
  program: ProgramType;
  batch_size: BatchSizePreference;
  source: LeadSource;
  pipeline_stage: LeadPipelineStage;
  application_status: ApplicationStatus;
  application_date: string | null;
  rejection_reason: RejectionReason | null;
  rejection_notes: string | null;
  rejected_at: string | null;
  routed_to: RoutingTarget;
  routing_status: RoutingStatus;
  routing_reason: string | null;
  routed_at: string | null;
  notes: string | null;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
};

export type LeadSession = {
  id: string;
  lead_id: string;
  session_type: SessionType;
  teacher_id: string | null;
  teacher_name: string;
  scheduled_at: string;
  duration_minutes: number;
  meeting_link: string | null;
  status: SessionStatus;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type PostDemoFeedback = {
  id: string;
  lead_id: string;
  session_id: string;
  submitted_by: string | null;
  student_engagement: number;
  level_assessment: string;
  recommended_program: ProgramType;
  recommended_batch_size: BatchSizePreference;
  outcome: PostDemoOutcome;
  rejection_reason: RejectionReason | null;
  teacher_notes: string | null;
  parent_feedback: string | null;
  created_at: string;
};

export type dirasaTransfer = {
  id: string;
  lead_id: string;
  trigger_reason: dirasaTriggerReason;
  payload: Record<string, unknown>;
  delivery_status: Exclude<RoutingStatus, "none">;
  external_reference: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Partial<Profile> & { id: string; email: string };
        Update: Partial<Profile>;
        Relationships: [];
      };
      accounts: {
        Row: Account;
        Insert: Partial<Account> & { name: string };
        Update: Partial<Account>;
        Relationships: [];
      };
      contacts: {
        Row: Contact;
        Insert: Partial<Contact> & { first_name: string; last_name: string };
        Update: Partial<Contact>;
        Relationships: [];
      };
      deals: {
        Row: Deal;
        Insert: Partial<Deal> & { title: string };
        Update: Partial<Deal>;
        Relationships: [];
      };
      activities: {
        Row: Activity;
        Insert: Partial<Activity> & { type: ActivityType; subject: string };
        Update: Partial<Activity>;
        Relationships: [];
      };
      audit_logs: {
        Row: AuditLog;
        Insert: Partial<AuditLog> & { action: string; resource_type: string };
        Update: Partial<AuditLog>;
        Relationships: [];
      };
      teachers: {
        Row: Teacher;
        Insert: Partial<Teacher> & { full_name: string };
        Update: Partial<Teacher>;
        Relationships: [];
      };
      leads: {
        Row: Lead;
        Insert: Partial<Lead> & {
          student_name: string;
          student_age: number;
          guardian_name: string;
          phone: string;
          program: ProgramType;
          batch_size: BatchSizePreference;
        };
        Update: Partial<Lead>;
        Relationships: [];
      };
      lead_sessions: {
        Row: LeadSession;
        Insert: Partial<LeadSession> & {
          lead_id: string;
          session_type: SessionType;
          teacher_name: string;
          scheduled_at: string;
        };
        Update: Partial<LeadSession>;
        Relationships: [];
      };
      post_demo_feedback: {
        Row: PostDemoFeedback;
        Insert: Partial<PostDemoFeedback> & {
          lead_id: string;
          session_id: string;
          student_engagement: number;
          level_assessment: string;
          recommended_program: ProgramType;
          recommended_batch_size: BatchSizePreference;
          outcome: PostDemoOutcome;
        };
        Update: Partial<PostDemoFeedback>;
        Relationships: [];
      };
      dirasa_transfers: {
        Row: dirasaTransfer;
        Insert: Partial<dirasaTransfer> & {
          lead_id: string;
          trigger_reason: dirasaTriggerReason;
        };
        Update: Partial<dirasaTransfer>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      current_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: AppRole | null;
      };
      has_any_role: {
        Args: { required_roles: AppRole[] };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: AppRole;
    };
    CompositeTypes: Record<string, never>;
  };
};
