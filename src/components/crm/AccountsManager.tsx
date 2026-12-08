"use client";

import { useState, type FormEvent } from "react";
import { Building2, Globe, Plus } from "lucide-react";
import type { Account, AppRole } from "@/types/database";
import { RoleGate } from "./RoleGate";

interface AccountsManagerProps {
  initialAccounts: Account[];
  role: AppRole;
  currentUserId: string;
  supabaseConfigured: boolean;
}

function formatRevenue(val: number | null) {
  if (val === null || Number.isNaN(val)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(val);
}

export function AccountsManager({
  initialAccounts,
  role,
  currentUserId,
  supabaseConfigured,
}: AccountsManagerProps) {
  const [accounts, setAccounts] = useState<Account[]>(initialAccounts);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [website, setWebsite] = useState("");
  const [annualRevenue, setAnnualRevenue] = useState("");

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (!supabaseConfigured) {
        const previewAcc: Account = {
          id: `acc-preview-${Date.now()}`,
          name: name.trim(),
          industry: industry.trim() || null,
          website: website.trim() || null,
          phone: null,
          annual_revenue: annualRevenue ? Number(annualRevenue) : null,
          owner_id: currentUserId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setAccounts((prev) => [previewAcc, ...prev]);
      } else {
        const res = await fetch("/api/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            industry: industry || null,
            website: website || null,
            annual_revenue: annualRevenue ? Number(annualRevenue) : null,
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          setError(payload.error || "Failed to create account");
          return;
        }
        setAccounts((prev) => [payload.account, ...prev]);
      }

      setName("");
      setIndustry("");
      setWebsite("");
      setAnnualRevenue("");
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Accounts
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Organizations and enterprise customers linked to contacts and deals.
          </p>
        </div>

        <RoleGate role={role} permission="accounts:create">
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            {showForm ? "Close" : "New Account"}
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
          className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Company Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Industry
            </label>
            <input
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Website
            </label>
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Annual Revenue (USD)
            </label>
            <input
              type="number"
              min="0"
              value={annualRevenue}
              onChange={(e) => setAnnualRevenue(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {submitting ? "Saving..." : "Save Account"}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {accounts.map((account) => (
          <div
            key={account.id}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-semibold text-slate-900">{account.name}</h2>
                  <p className="text-xs text-slate-500">
                    {account.industry || "General"}
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-slate-700">
                {formatRevenue(account.annual_revenue)}
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
              {account.website ? (
                <a
                  href={account.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                >
                  <Globe className="h-3.5 w-3.5" />
                  Website
                </a>
              ) : (
                <span>No website</span>
              )}
              <span>Added {new Date(account.created_at).toLocaleDateString()}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
