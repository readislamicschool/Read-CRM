import type { AppRole } from "@/types/database";

export type Permission =
  | "queries:read"
  | "queries:create"
  | "queries:delete"
  | "students:update_application"
  | "students:update_communication"
  | "students:update_assessment"
  | "students:request_demo"
  | "students:manage_demo"
  | "students:update_outcome"
  | "students:cancel"
  | "users:read"
  | "users:manage_roles"
  | "reports:read"
  | "audit:read";

export interface RoleMetadata {
  label: string;
  description: string;
  badgeClass: string;
}

export const ROLE_METADATA: Record<AppRole, RoleMetadata> = {
  admin: {
    label: "Admin",
    description:
      "Full access to manage all queries, students, users, roles, and settings.",
    badgeClass: "bg-rose-500/10 text-rose-700 ring-1 ring-inset ring-rose-600/20",
  },
  enquiry_officer: {
    label: "Enquiry Officer",
    description:
      "Create new queries, update all pipeline statuses, request demos, and record cancellations.",
    badgeClass:
      "bg-emerald-500/10 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
  },
  demo_coordinator: {
    label: "Demo Coordinator",
    description:
      "View demo-requested/scheduled students, assign demo teachers, mark demos finished, and submit feedback.",
    badgeClass:
      "bg-violet-500/10 text-violet-700 ring-1 ring-inset ring-violet-600/20",
  },
  assessment_coordinator: {
    label: "Assessment Coordinator",
    description:
      "View students needing assessment, schedule assessments, assign teachers, and submit assessment reports.",
    badgeClass:
      "bg-indigo-500/10 text-indigo-700 ring-1 ring-inset ring-indigo-600/20",
  },
  viewer: {
    label: "Viewer",
    description: "Read-only access until assigned an operational role by Admin.",
    badgeClass:
      "bg-slate-500/10 text-slate-700 ring-1 ring-inset ring-slate-600/20",
  },
};

export const ALL_ROLES: AppRole[] = [
  "admin",
  "enquiry_officer",
  "demo_coordinator",
  "assessment_coordinator",
  "viewer",
];

const VIEWER_PERMISSIONS: Permission[] = ["queries:read", "users:read", "reports:read"];

const DEMO_COORDINATOR_PERMISSIONS: Permission[] = [
  ...VIEWER_PERMISSIONS,
  "students:manage_demo",
];

const ASSESSMENT_COORDINATOR_PERMISSIONS: Permission[] = [
  ...VIEWER_PERMISSIONS,
  "students:update_assessment",
];

const ENQUIRY_OFFICER_PERMISSIONS: Permission[] = [
  ...VIEWER_PERMISSIONS,
  "queries:create",
  "queries:delete",
  "students:update_application",
  "students:update_communication",
  "students:update_assessment",
  "students:request_demo",
  "students:manage_demo",
  "students:update_outcome",
  "students:cancel",
];

const ADMIN_PERMISSIONS: Permission[] = [
  ...ENQUIRY_OFFICER_PERMISSIONS,
  "users:manage_roles",
  "audit:read",
];

export const ROLE_PERMISSIONS: Record<AppRole, ReadonlySet<Permission>> = {
  viewer: new Set(VIEWER_PERMISSIONS),
  demo_coordinator: new Set(DEMO_COORDINATOR_PERMISSIONS),
  assessment_coordinator: new Set(ASSESSMENT_COORDINATOR_PERMISSIONS),
  enquiry_officer: new Set(ENQUIRY_OFFICER_PERMISSIONS),
  admin: new Set(ADMIN_PERMISSIONS),
};

export function hasPermission(
  role: AppRole | null | undefined,
  permission: Permission
): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function hasAnyPermission(
  role: AppRole | null | undefined,
  permissions: Permission[]
): boolean {
  if (!role) return false;
  return permissions.some((permission) => hasPermission(role, permission));
}

export function hasRole(
  role: AppRole | null | undefined,
  allowedRoles: AppRole[]
): boolean {
  if (!role) return false;
  return allowedRoles.includes(role);
}

const ROUTE_ROLE_RULES: Array<{ prefix: string; allowedRoles: AppRole[] }> = [
  { prefix: "/admin", allowedRoles: ["admin"] },
  { prefix: "/api/admin", allowedRoles: ["admin"] },
];

export function canAccessRoute(
  role: AppRole | null | undefined,
  pathname: string
): boolean {
  if (!role) return false;
  const matched = ROUTE_ROLE_RULES.find((rule) =>
    pathname.startsWith(rule.prefix)
  );
  if (!matched) return true;
  return matched.allowedRoles.includes(role);
}
