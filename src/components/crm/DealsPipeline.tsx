"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Account, AppRole, Deal, DealStage } from "@/types/database";
import { canModifyRecord } from "@/lib/rbac";
import { RoleGate } from "./RoleGate";

interface DealsPipelineProps {
  initialDeals: Deal[];
  accounts: Account[];
  role: AppRole;
  currentUserId: string;
  supabaseConfigured: boolean;
}

const STAGES: Array<{ key: DealStage; label: string; accent: string }> = [
  { key: "lead", label: "Lead", accent: "border-t-slate-400" },
  { key: "qualified", label: "Qualified", accent: "border-t-sky-500" },
  { key: "proposal", label: "Proposal", accent: "border-t-indigo-500" },
  { key: "negotiation", label: "Negotiation", accent: "border-t-amber-500" },
  { key: "closed_won", label: "Closed Won", accent: "border-t-emerald-500" },
  { key: "closed_lost", label: "Closed Lost", accent: "border-t-rose-500" },
];

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function DealsPipeline({
  initialDeals,
  accounts,
  role,
  currentUserId,
  supabaseConfigured,
}: DealsPipelineProps) {
  const [deals, setDeals] = useState<Deal[]>(initialDeals);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState("");
  const [value, setValue] = useState("25000");
  const [stage, setStage] = useState<DealStage>("qualified");
  const [accountId, setAccountId] = useState("");

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (!supabaseConfigured) {
        const newDeal: Deal = {
          id: `deal-preview-${Date.now()}`,
          title: title.trim(),
          value: Number(value) || 0,
          currency: "USD",
          stage,
          account_id: accountId || null,
          contact_id: null,
          expected_close_date: null,
          owner_id: currentUserId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setDeals((prev) => [newDeal, ...prev]);
      } else {
        const res = await fetch("/api/deals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            value: Number(value) || 0,
            stage,
            account_id: accountId || null,
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          setError(payload.error || "Failed to create deal");
          return;
        }
        setDeals((prev) => [payload.deal, ...prev]);
      }

      setTitle("");
      setValue("25000");
      setStage("qualified");
      setAccountId("");
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStageChange(deal: Deal, nextStage: DealStage) {
    setError(null);
    if (!supabaseConfigured) {
      setDeals((prev) =>
        prev.map((d) => (d.id === deal.id ? { ...d, stage: nextStage } : d))
      );
      return;
    }

    const res = await fetch(`/api/deals/${deal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: nextStage }),
    });
    const payload = await res.json();
    if (!res.ok) {
      setError(payload.error || "Failed to update deal stage");
      return;
    }
    setDeals((prev) =>
      prev.map((d) => (d.id === deal.id ? payload.deal : d))
    );
  }

  async function handleDelete(deal: Deal) {
    setError(null);
    if (!supabaseConfigured) {
      setDeals((prev) => prev.filter((d) => d.id !== deal.id));
      return;
    }

    const res = await fetch(`/api/deals/${deal.id}`, { method: "DELETE" });
    const payload = await res.json();
    if (!res.ok) {
      setError(payload.error || "Failed to delete deal");
      return;
    }
    setDeals((prev) => prev.filter((d) => d.id !== deal.id));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Deals Pipeline
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Track opportunities across sales stages. Only deal owners, managers, and admins can move or delete deals.
          </p>
        </div>

        <RoleGate role={role} permission="deals:create">
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            {showForm ? "Close" : "New Deal"}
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
              Deal Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Acme Annual Renewal"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Value (USD)
            </label>
            <input
              type="number"
              min="0"
              step="100"
              value={value}
              onChange={(e) => setValue(e.target.value)}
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
              Stage
            </label>
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value as DealStage)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {STAGES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {submitting ? "Creating..." : "Create Deal"}
            </button>
          </div>
        </form>
      )}

      {/* Kanban Board */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {STAGES.map((col) => {
          const columnDeals = deals.filter((d) => d.stage === col.key);
          const colTotal = columnDeals.reduce((sum, d) => sum + Number(d.value || 0), 0);

          return (
            <div
              key={col.key}
              className={`rounded-xl border border-slate-200 border-t-4 bg-white p-4 shadow-2xs ${col.accent}`}
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    {col.label}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {columnDeals.length} deals · {formatMoney(colTotal)}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {columnDeals.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                    No deals in {col.label}
                  </p>
                ) : (
                  columnDeals.map((deal) => {
                    const canUpdate = canModifyRecord({
                      role,
                      userId: currentUserId,
                      ownerId: deal.owner_id,
                      resource: "deals",
                      action: "update",
                    });
                    const canDelete = canModifyRecord({
                      role,
                      userId: currentUserId,
                      ownerId: deal.owner_id,
                      resource: "deals",
                      action: "delete",
                    });

                    return (
                      <div
                        key={deal.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/60 p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium text-slate-900">
                              {deal.title}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {deal.account_id
                                ? accountMap.get(deal.account_id) ?? "Unassigned"
                                : "No account"}
                            </p>
                          </div>
                          <span className="text-sm font-semibold text-slate-900">
                            {formatMoney(Number(deal.value || 0))}
                          </span>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <select
                            aria-label={`Change stage for ${deal.title}`}
                            value={deal.stage}
                            disabled={!canUpdate}
                            onChange={(e) =>
                              handleStageChange(deal, e.target.value as DealStage)
                            }
                            className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100 sm:min-h-[32px] sm:flex-none"
                          >
                            {STAGES.map((s) => (
                              <option key={s.key} value={s.key}>
                                {s.label}
                              </option>
                            ))}
                          </select>

                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(deal)}
                              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:h-8 sm:w-8"
                              title="Delete deal"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
