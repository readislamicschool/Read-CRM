"use client";

import type { ReactNode } from "react";
import type { AppRole } from "@/types/database";
import { hasAnyPermission, hasPermission, hasRole, type Permission } from "@/lib/rbac";

interface RoleGateProps {
  role: AppRole | null | undefined;
  permission?: Permission;
  anyPermission?: Permission[];
  roles?: AppRole[];
  fallback?: ReactNode;
  children: ReactNode;
}

export function RoleGate({
  role,
  permission,
  anyPermission,
  roles,
  fallback = null,
  children,
}: RoleGateProps) {
  if (!role) return <>{fallback}</>;

  if (permission && !hasPermission(role, permission)) {
    return <>{fallback}</>;
  }

  if (anyPermission && !hasAnyPermission(role, anyPermission)) {
    return <>{fallback}</>;
  }

  if (roles && !hasRole(role, roles)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
