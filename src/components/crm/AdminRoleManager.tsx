"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Eye, EyeOff, Plus, Shield, UserCheck, UserPlus } from "lucide-react";
import type {
  AppRole,
  AuditLog,
  Profile,
  UserRoleMapping,
} from "@/types/database";
import { ALL_ROLES, ROLE_METADATA } from "@/lib/rbac";
import { RoleBadge } from "./RoleBadge";

interface AdminRoleManagerProps {
  initialUsers: Profile[];
  initialMappings: UserRoleMapping[];
  initialAuditLogs: AuditLog[];
  currentUserId: string;
  supabaseConfigured: boolean;
}

export function AdminRoleManager({
  initialUsers,
  initialMappings,
  initialAuditLogs,
  currentUserId,
  supabaseConfigured,
}: AdminRoleManagerProps) {
  const [users, setUsers] = useState<Profile[]>(initialUsers);
  const [mappings, setMappings] = useState<UserRoleMapping[]>(initialMappings);
  const [auditLogs] = useState<AuditLog[]>(initialAuditLogs);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Create User (Admin) state
  const [createName, setCreateName] = useState("");
  const [createEmail, setCreateEmail] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [createRole, setCreateRole] = useState<AppRole>("enquiry_officer");

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<AppRole>("enquiry_officer");
  const [emailEdits, setEmailEdits] = useState<Record<string, string>>({});

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (createPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setSavingId("create-user");
    try {
      if (!supabaseConfigured) {
        const now = new Date().toISOString();
        const newId = `preview-user-${Date.now()}`;
        const cleanEmail = createEmail.trim().toLowerCase();
        const cleanName = createName.trim();
        setUsers((prev) => [
          ...prev,
          {
            id: newId,
            email: cleanEmail,
            full_name: cleanName,
            avatar_url: null,
            role: createRole,
            is_active: true,
            created_at: now,
            updated_at: now,
          },
        ]);
        setMappings((prev) => [
          ...prev,
          {
            id: `ur-preview-${Date.now()}`,
            email: cleanEmail,
            full_name: cleanName,
            role: createRole,
            user_id: newId,
            created_at: now,
            updated_at: now,
          },
        ]);
        setSuccess(
          `Created account for ${cleanName} (${cleanEmail}) as ${ROLE_METADATA[createRole].label}.`
        );
      } else {
        const res = await fetch("/api/admin/create-user", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: createName.trim(),
            email: createEmail.trim(),
            password: createPassword,
            role: createRole,
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          setError(payload.error || "Failed to create user account");
          return;
        }
        setUsers((prev) => [...prev, payload.user]);
        if (payload.mapping) {
          setMappings((prev) => {
            const exists = prev.some((m) => m.id === payload.mapping.id);
            return exists
              ? prev.map((m) => (m.id === payload.mapping.id ? payload.mapping : m))
              : [...prev, payload.mapping];
          });
        }
        setSuccess(
          `Created account for ${payload.user.full_name} (${payload.user.email}) as ${ROLE_METADATA[createRole].label}. They can sign in immediately.`
        );
      }

      setCreateName("");
      setCreateEmail("");
      setCreatePassword("");
      setCreateRole("enquiry_officer");
    } finally {
      setSavingId(null);
    }
  }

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

  async function handleSaveMapping(
    mapping: UserRoleMapping,
    updates: { email?: string | null; role?: AppRole }
  ) {
    setError(null);
    setSavingId(mapping.id);

    try {
      if (!supabaseConfigured) {
        setMappings((prev) =>
          prev.map((m) => (m.id === mapping.id ? { ...m, ...updates } : m))
        );
        return;
      }

      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mappingId: mapping.id,
          ...updates,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error || "Failed to update role mapping");
        return;
      }
      setMappings((prev) =>
        prev.map((m) => (m.id === mapping.id ? payload.mapping : m))
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleAddMapping(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newName.trim()) return;
    setError(null);
    setSavingId("new-mapping");

    try {
      if (!supabaseConfigured) {
        setMappings((prev) => [
          ...prev,
          {
            id: `ur-preview-${Date.now()}`,
            full_name: newName.trim(),
            email: newEmail.trim().toLowerCase() || null,
            role: newRole,
            user_id: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ]);
      } else {
        const res = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: newName.trim(),
            email: newEmail.trim() || null,
            role: newRole,
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          setError(payload.error || "Failed to add role mapping");
          return;
        }
        setMappings((prev) => [...prev, payload.mapping]);
      }

      setNewName("");
      setNewEmail("");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Shield className="h-6 w-6 text-emerald-600" />
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Users &amp; Role-Based Access Control
          </h1>
        </div>
        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
          Pre-map coordinator emails/names and manage active staff roles. Permissions are enforced in the UI and PostgreSQL RLS.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}

      {/* Admin: Create New User Account */}
      <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <UserPlus className="h-5 w-5 text-emerald-600" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Create Staff or Coordinator Account
            </h2>
            <p className="text-xs text-slate-500">
              Directly provision an active login with email, temporary password, and assigned role.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCreateUser}
          className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <input
            type="text"
            required
            value={createName}
            onChange={(e) => setCreateName(e.target.value)}
            placeholder="Full Name *"
            className="min-h-[48px] rounded-xl border border-slate-300 px-3 text-base sm:text-sm"
          />
          <input
            type="email"
            required
            value={createEmail}
            onChange={(e) => setCreateEmail(e.target.value)}
            placeholder="Work Email *"
            className="min-h-[48px] rounded-xl border border-slate-300 px-3 text-base sm:text-sm"
          />
          <div className="relative">
            <input
              type={showCreatePassword ? "text" : "password"}
              required
              minLength={8}
              value={createPassword}
              onChange={(e) => setCreatePassword(e.target.value)}
              placeholder="Password (8+ chars) *"
              className="min-h-[48px] w-full rounded-xl border border-slate-300 pr-10 pl-3 text-base sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowCreatePassword((v) => !v)}
              aria-label={showCreatePassword ? "Hide password" : "Show password"}
              className="absolute top-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
            >
              {showCreatePassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          <select
            value={createRole}
            onChange={(e) => setCreateRole(e.target.value as AppRole)}
            className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700"
          >
            {ALL_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_METADATA[r].label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={savingId === "create-user"}
            className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            {savingId === "create-user" ? "Creating..." : "Create User"}
          </button>
        </form>
      </div>

      {/* Pre-Mapped Staff & Coordinators (user_roles) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <UserCheck className="h-5 w-5 text-emerald-600" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Pre-Mapped Team Roles
            </h2>
            <p className="text-xs text-slate-500">
              Matching users automatically receive their assigned role upon sign-up.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {mappings.map((m) => {
            const draftEmail =
              emailEdits[m.id] !== undefined ? emailEdits[m.id] : m.email ?? "";
            const isSaving = savingId === m.id;
            return (
              <div
                key={m.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">{m.full_name}</p>
                    <RoleBadge role={m.role} />
                    {m.user_id && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        Linked
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="email"
                      value={draftEmail}
                      onChange={(e) =>
                        setEmailEdits((prev) => ({
                          ...prev,
                          [m.id]: e.target.value,
                        }))
                      }
                      placeholder="Attach Gmail / email address..."
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base sm:max-w-xs sm:text-sm"
                    />
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() =>
                        handleSaveMapping(m, { email: draftEmail || null })
                      }
                      className="min-h-[44px] rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
                    >
                      Save Email
                    </button>
                  </div>
                </div>

                <select
                  aria-label={`Pre-mapped role for ${m.full_name}`}
                  value={m.role}
                  disabled={isSaving}
                  onChange={(e) =>
                    handleSaveMapping(m, { role: e.target.value as AppRole })
                  }
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_METADATA[r].label}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>

        {/* Add Pre-Mapped Staff Form */}
        <form
          onSubmit={handleAddMapping}
          className="mt-4 grid gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-4"
        >
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Staff Full Name"
            className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base sm:text-sm"
          />
          <input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="Email (optional)"
            className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base sm:text-sm"
          />
          <select
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as AppRole)}
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
          >
            {ALL_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_METADATA[r].label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={savingId === "new-mapping"}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add Mapping
          </button>
        </form>
      </div>

      {/* Active Signed-Up User Accounts */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 px-4 py-3.5 sm:px-5 sm:py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Active User Accounts
          </h2>
        </div>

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
                        <span className="ml-1 text-xs text-emerald-600">(You)</span>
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
                          <span className="ml-1 text-xs text-emerald-600">(You)</span>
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
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h2 className="text-base font-semibold text-slate-900">
          Recent Audit Logs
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
                  <span className="font-mono text-xs font-medium text-emerald-700">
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
