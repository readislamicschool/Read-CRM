export type AppRole =
  | "admin"
  | "enquiry_officer"
  | "demo_coordinator"
  | "assessment_coordinator"
  | "viewer";

export type ApplicationStatus = "not_applied" | "applied";

export type CommunicationStatus = "pending" | "in_progress" | "completed";

export type CommunicationNote = {
  id: string;
  text: string;
  author_name: string;
  created_at: string;
};

export type AssessmentStatus = "none" | "pending" | "scheduled" | "completed";

export type DemoStatus = "none" | "requested" | "scheduled" | "finished";

export type FinalOutcome = "pending" | "enrolled" | "not_enrolled" | "cancelled";

export type CancellationReason =
  | "high_fees"
  | "scheduling_conflict"
  | "prefers_1on1"
  | "not_interested"
  | "curriculum_mismatch"
  | "demo_dissatisfaction"
  | "other";

export type CancellationPathway =
  | "future_joiner"
  | "dirasa_stream"
  | "bridge_program";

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

export type UserRoleMapping = {
  id: string;
  email: string | null;
  full_name: string;
  role: AppRole;
  user_id: string | null;
  created_at: string;
  updated_at: string;
};

export type QueryRecord = {
  id: string;
  contact_number: string;
  student_count: number;
  remarks: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type StudentRecord = {
  id: string;
  query_id: string;
  contact_number: string;
  student_index: number;
  student_name: string;
  student_age: string;
  remarks: string | null;
  application_status: ApplicationStatus;
  communication_status: CommunicationStatus;
  communication_notes: CommunicationNote[];
  assessment_status: AssessmentStatus;
  assessment_teacher_name: string | null;
  assessment_scheduled_at: string | null;
  assessment_enrolled_level: string | null;
  assessment_feedback: string | null;
  assessment_submitted_at: string | null;
  demo_status: DemoStatus;
  demo_requested_at: string | null;
  demo_teacher_name: string | null;
  demo_scheduled_at: string | null;
  demo_finished_at: string | null;
  post_demo_feedback: string | null;
  is_confirmed: boolean;
  final_outcome: FinalOutcome;
  cancellation_reason: CancellationReason | null;
  cancellation_custom_reason: string | null;
  cancellation_pathway: CancellationPathway | null;
  future_joiner_condition: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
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

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Partial<Profile> & { id: string; email: string };
        Update: Partial<Profile>;
        Relationships: [];
      };
      user_roles: {
        Row: UserRoleMapping;
        Insert: Partial<UserRoleMapping> & { full_name: string; role: AppRole };
        Update: Partial<UserRoleMapping>;
        Relationships: [];
      };
      queries: {
        Row: QueryRecord;
        Insert: Partial<QueryRecord> & { contact_number: string };
        Update: Partial<QueryRecord>;
        Relationships: [];
      };
      students: {
        Row: StudentRecord;
        Insert: Partial<StudentRecord> & {
          query_id: string;
          contact_number: string;
        };
        Update: Partial<StudentRecord>;
        Relationships: [];
      };
      audit_logs: {
        Row: AuditLog;
        Insert: Partial<AuditLog> & { action: string; resource_type: string };
        Update: Partial<AuditLog>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      current_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: string | null;
      };
      has_any_role: {
        Args: { required_roles: string[] };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
