"use client";

import { useState } from "react";
import { Shield } from "lucide-react";
import type { AppRole, AuditLog, Profile } from "@/types/database";
import { ALL_ROLES, ROLE_METADATA } from "@/lib/rbac";
import { RoleBadge } from "./RoleBadge";

interface AdminRoleManagerProps {
  initialUsers: Profile[];
  initialAuditLogs: AuditLog[];
  currentUserId: string;
  supabaseConfigured: boolean;
}

export function AdminRoleManager({
  initialUsers,
  initialAuditLogs,
  currentUserId,
  supabaseConfigured,
}: AdminRoleManagerProps) {
  const [users, setUsers] = useState<Profile[]>(initialUsers);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(initialAuditLogs);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function updateUserAccess(
    targetUser: Profile,
    updates: { role?: AppRole; is_active?: boolean }
  ) {
    setError(null);
    setSavingId(targetUser.id);

    try {
      if (!supabaseConfigured) {
        setUsers((prev) =>
          prev.map((u) => (u.id === targetUser.id ? { ...u, ...updates } : u))
        );
        setAuditLogs((prev) => [
          {
            id: `aud-${Date.now()}`,
            actor_id: currentUserId,
            action: "profile.rbac_updated",
            resource_type: "profile",
            resource_id: targetUser.id,
            metadata: updates,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
        return;
      }

      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: targetUser.id,
          ...updates,
        }),
      });
      const payload = await res.json();

      if (!res.ok) {
        setError(payload.error || "Failed to update user RBAC settings");
        return;
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? payload.user : u))
      );
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Shield className="h-6 w-6 text-indigo-600" />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin & Role-Based Access Control
          </h1>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Assign roles and manage account activation. Enforced at middleware, API, and PostgreSQL RLS layers.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* User Role Cards (Mobile) & Table (Desktop) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 px-4 py-3.5 sm:px-5 sm:py-4">
          <h2 className="text-base font-semibold text-slate-900">Team Members</h2>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="divide-y divide-slate-100 md:hidden">
          {users.map((user) => {
            const isSelf = user.id === currentUserId;
            const isSaving = savingId === user.id;

            return (
              <div key={user.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">
                      {user.full_name || "Unnamed User"}{" "}
                      {isSelf && (
                        <span className="ml-1 text-xs text-indigo-600">(You)</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                  </div>
                  <RoleBadge role={user.role} />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label={`Mobile role for ${user.email}`}
                    value={user.role}
                    disabled={isSelf || isSaving}
                    onChange={(e) =>
                      updateUserAccess(user, { role: e.target.value as AppRole })
                    }
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 disabled:bg-slate-100"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_METADATA[r].label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={isSelf || isSaving}
                    onClick={() =>
                      updateUserAccess(user, { is_active: !user.is_active })
                    }
                    className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                      user.is_active
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                        : "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20"
                    }`}
                  >
                    {user.is_active ? "Active" : "Suspended"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Current Role</th>
                <th className="px-4 py-3">Assign Role</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((user) => {
                const isSelf = user.id === currentUserId;
                const isSaving = savingId === user.id;

                return (
                  <tr key={user.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {user.full_name || "Unnamed User"}{" "}
                        {isSelf && (
                          <span className="ml-1 text-xs text-indigo-600">(You)</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <RoleBadge role={user.role} />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Role for ${user.email}`}
                        value={user.role}
                        disabled={isSelf || isSaving}
                        onChange={(e) =>
                          updateUserAccess(user, { role: e.target.value as AppRole })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100"
                      >
                        {ALL_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_METADATA[r].label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={isSelf || isSaving}
                        onClick={() =>
                          updateUserAccess(user, { is_active: !user.is_active })
                        }
                        className={`rounded-full px-3 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                          user.is_active
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 hover:bg-emerald-100"
                            : "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20 hover:bg-slate-200"
                        }`}
                      >
                        {user.is_active ? "Active" : "Suspended"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Log */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h2 className="text-base font-semibold text-slate-900">
          Recent RBAC & Audit Logs
        </h2>
        {auditLogs.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No audit events recorded yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 text-sm">
            {auditLogs.map((log) => (
              <li
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <div>
                  <span className="font-mono text-xs font-medium text-indigo-700">
                    {log.action}
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    on {log.resource_type} ({log.resource_id ?? "n/a"})
                  </span>
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
