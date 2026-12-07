import type { AppRole } from "@/types/database";
import { ROLE_METADATA } from "@/lib/rbac";

export function RoleBadge({ role }: { role: AppRole }) {
  const meta = ROLE_METADATA[role];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}
