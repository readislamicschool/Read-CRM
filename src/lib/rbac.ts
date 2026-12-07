import type { AppRole } from "@/types/database";

export type Permission =
  | "contacts:read"
  | "contacts:create"
  | "contacts:update_own"
  | "contacts:update_any"
  | "contacts:delete_own"
  | "contacts:delete_any"
  | "deals:read"
  | "deals:create"
  | "deals:update_own"
  | "deals:update_any"
  | "deals:delete_own"
  | "deals:delete_any"
  | "accounts:read"
  | "accounts:create"
  | "accounts:update_own"
  | "accounts:update_any"
  | "accounts:delete"
  | "leads:read"
  | "leads:create"
  | "leads:update_own"
  | "leads:update_any"
  | "leads:delete_own"
  | "leads:delete_any"
  | "sessions:read"
  | "sessions:schedule"
  | "sessions:submit_feedback"
  | "dirasa:route"
  | "activities:read"
  | "activities:create"
  | "activities:delete_own"
  | "activities:delete_any"
  | "users:read"
  | "users:manage_roles"
  | "audit:read"
  | "reports:read";

export interface RoleMetadata {
  label: string;
  description: string;
  badgeClass: string;
}

export const ROLE_METADATA: Record<AppRole, RoleMetadata> = {
  admin: {
    label: "Admin",
    description: "Full system access including user role management, audit logs, and all CRM records.",
    badgeClass: "bg-rose-500/10 text-rose-700 ring-1 ring-inset ring-rose-600/20",
  },
  manager: {
    label: "Manager",
    description: "Manage all team leads, sessions, contacts, accounts, deals, and view audit logs.",
    badgeClass: "bg-amber-500/10 text-amber-700 ring-1 ring-inset ring-amber-600/20",
  },
  sales_rep: {
    label: "Admissions / Rep",
    description: "Capture inquiries, schedule assessments/demos, submit feedback, and manage owned leads.",
    badgeClass: "bg-indigo-500/10 text-indigo-700 ring-1 ring-inset ring-indigo-600/20",
  },
  viewer: {
    label: "Viewer",
    description: "Read-only access to CRM records, leads pipeline, and dashboards.",
    badgeClass: "bg-slate-500/10 text-slate-700 ring-1 ring-inset ring-slate-600/20",
  },
};

export const ALL_ROLES: AppRole[] = ["admin", "manager", "sales_rep", "viewer"];

const VIEWER_PERMISSIONS: Permission[] = [
  "contacts:read",
  "deals:read",
  "accounts:read",
  "leads:read",
  "sessions:read",
  "activities:read",
  "users:read",
  "reports:read",
];

const SALES_REP_PERMISSIONS: Permission[] = [
  ...VIEWER_PERMISSIONS,
  "contacts:create",
  "contacts:update_own",
  "contacts:delete_own",
  "deals:create",
  "deals:update_own",
  "deals:delete_own",
  "accounts:create",
  "accounts:update_own",
  "leads:create",
  "leads:update_own",
  "leads:delete_own",
  "sessions:schedule",
  "sessions:submit_feedback",
  "dirasa:route",
  "activities:create",
  "activities:delete_own",
];

const MANAGER_PERMISSIONS: Permission[] = [
  ...SALES_REP_PERMISSIONS,
  "contacts:update_any",
  "contacts:delete_any",
  "deals:update_any",
  "deals:delete_any",
  "accounts:update_any",
  "accounts:delete",
  "leads:update_any",
  "leads:delete_any",
  "activities:delete_any",
  "audit:read",
];

const ADMIN_PERMISSIONS: Permission[] = [
  ...MANAGER_PERMISSIONS,
  "users:manage_roles",
];

export const ROLE_PERMISSIONS: Record<AppRole, ReadonlySet<Permission>> = {
  viewer: new Set(VIEWER_PERMISSIONS),
  sales_rep: new Set(SALES_REP_PERMISSIONS),
  manager: new Set(MANAGER_PERMISSIONS),
  admin: new Set(ADMIN_PERMISSIONS),
};

export function hasPermission(role: AppRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function hasAnyPermission(role: AppRole | null | undefined, permissions: Permission[]): boolean {
  if (!role) return false;
  return permissions.some((permission) => hasPermission(role, permission));
}

export function hasRole(role: AppRole | null | undefined, allowedRoles: AppRole[]): boolean {
  if (!role) return false;
  return allowedRoles.includes(role);
}

/**
 * Checks whether a user with `role` and `userId` can update or delete a specific CRM record.
 */
export function canModifyRecord(params: {
  role: AppRole | null | undefined;
  userId: string | null | undefined;
  ownerId: string | null | undefined;
  resource: "contacts" | "deals" | "accounts" | "activities" | "leads";
  action: "update" | "delete";
}): boolean {
  const { role, userId, ownerId, resource, action } = params;
  if (!role || !userId) return false;

  if (resource === "accounts" && action === "delete") {
    return hasPermission(role, "accounts:delete");
  }

  if (resource === "activities" && action === "update") {
    return hasPermission(role, "activities:create") && ownerId === userId;
  }

  const anyPerm = `${resource}:${action}_any` as Permission;
  if (hasPermission(role, anyPerm)) {
    return true;
  }

  const ownPerm = `${resource}:${action}_own` as Permission;
  return hasPermission(role, ownPerm) && ownerId === userId;
}

const ROUTE_ROLE_RULES: Array<{ prefix: string; allowedRoles: AppRole[] }> = [
  { prefix: "/admin", allowedRoles: ["admin"] },
  { prefix: "/api/admin", allowedRoles: ["admin"] },
];

export function canAccessRoute(role: AppRole | null | undefined, pathname: string): boolean {
  if (!role) return false;
  const matched = ROUTE_ROLE_RULES.find((rule) => pathname.startsWith(rule.prefix));
  if (!matched) return true;
  return matched.allowedRoles.includes(role);
}
