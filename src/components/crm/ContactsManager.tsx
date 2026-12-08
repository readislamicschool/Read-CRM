"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import type { Account, AppRole, Contact, ContactStatus } from "@/types/database";
import { canModifyRecord } from "@/lib/rbac";
import { RoleGate } from "./RoleGate";

interface ContactsManagerProps {
  initialContacts: Contact[];
  accounts: Account[];
  role: AppRole;
  currentUserId: string;
  supabaseConfigured: boolean;
}

const STATUS_BADGE: Record<ContactStatus, string> = {
  lead: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20",
  active: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
  inactive: "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20",
};

export function ContactsManager({
  initialContacts,
  accounts,
  role,
  currentUserId,
  supabaseConfigured,
}: ContactsManagerProps) {
  const [contacts, setContacts] = useState<Contact[]>(initialContacts);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [accountId, setAccountId] = useState("");
  const [status, setStatus] = useState<ContactStatus>("lead");

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );

  const filteredContacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!q) return true;
      const fullName = `${c.first_name} ${c.last_name}`.toLowerCase();
      return (
        fullName.includes(q) ||
        (c.email ?? "").toLowerCase().includes(q) ||
        (c.job_title ?? "").toLowerCase().includes(q)
      );
    });
  }, [contacts, query, statusFilter]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (!supabaseConfigured) {
        const previewContact: Contact = {
          id: `preview-${Date.now()}`,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim() || null,
          phone: phone.trim() || null,
          job_title: jobTitle.trim() || null,
          account_id: accountId || null,
          status,
          owner_id: currentUserId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setContacts((prev) => [previewContact, ...prev]);
      } else {
        const res = await fetch("/api/contacts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            first_name: firstName,
            last_name: lastName,
            email: email || null,
            phone: phone || null,
            job_title: jobTitle || null,
            account_id: accountId || null,
            status,
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          setError(payload.error || "Failed to create contact");
          return;
        }
        setContacts((prev) => [payload.contact, ...prev]);
      }

      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setJobTitle("");
      setAccountId("");
      setStatus("lead");
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(contact: Contact) {
    setError(null);
    if (!supabaseConfigured) {
      setContacts((prev) => prev.filter((c) => c.id !== contact.id));
      return;
    }

    const res = await fetch(`/api/contacts/${contact.id}`, { method: "DELETE" });
    const payload = await res.json();
    if (!res.ok) {
      setError(payload.error || "Failed to delete contact");
      return;
    }
    setContacts((prev) => prev.filter((c) => c.id !== contact.id));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Contacts
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Manage leads and customer stakeholders. Edit/delete permissions follow your RBAC role.
          </p>
        </div>

        <RoleGate role={role} permission="contacts:create">
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            {showForm ? "Close" : "New Contact"}
          </button>
        </RoleGate>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs sm:grid-cols-2 lg:grid-cols-3"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600">
              First Name *
            </label>
            <input
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Last Name *
            </label>
            <input
              type="text"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Job Title
            </label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Account
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Unassigned</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ContactStatus)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="lead">Lead</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="flex items-end sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {submitting ? "Saving..." : "Save Contact"}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search contacts by name, email, or title..."
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-10 text-base focus:border-indigo-500 focus:outline-none sm:text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-base focus:border-indigo-500 focus:outline-none sm:text-sm"
        >
          <option value="all">All statuses</option>
          <option value="lead">Lead</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Mobile Stacked Cards */}
      <div className="space-y-3 md:hidden">
        {filteredContacts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No contacts match your search.
          </div>
        ) : (
          filteredContacts.map((contact) => {
            const canDelete = canModifyRecord({
              role,
              userId: currentUserId,
              ownerId: contact.owner_id,
              resource: "contacts",
              action: "delete",
            });

            return (
              <div
                key={contact.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-semibold text-slate-900">
                      {contact.first_name} {contact.last_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {contact.job_title || "No title"}
                      {contact.account_id
                        ? ` · ${accountMap.get(contact.account_id) ?? "Unassigned"}`
                        : ""}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_BADGE[contact.status]}`}
                  >
                    {contact.status}
                  </span>
                </div>

                {contact.email && (
                  <p className="mt-2 truncate text-xs text-indigo-600">
                    <a href={`mailto:${contact.email}`} className="hover:underline">
                      {contact.email}
                    </a>
                  </p>
                )}

                {canDelete && (
                  <div className="mt-3 border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      onClick={() => handleDelete(contact)}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Contact
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredContacts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No contacts match your search.
                  </td>
                </tr>
              ) : (
                filteredContacts.map((contact) => {
                  const canDelete = canModifyRecord({
                    role,
                    userId: currentUserId,
                    ownerId: contact.owner_id,
                    resource: "contacts",
                    action: "delete",
                  });

                  return (
                    <tr key={contact.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {contact.first_name} {contact.last_name}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {contact.account_id
                          ? accountMap.get(contact.account_id) ?? "—"
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {contact.job_title || "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {contact.email || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_BADGE[contact.status]}`}
                        >
                          {contact.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canDelete ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(contact)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                            title="Delete contact"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Read-only</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
