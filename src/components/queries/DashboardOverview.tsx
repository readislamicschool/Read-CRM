"use client";

import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck2,
  ClipboardCheck,
  FileCheck2,
  FileDown,
  ListChecks,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { ALL_ROLES, ROLE_METADATA } from "@/lib/rbac";
import { RoleBadge } from "@/components/crm/RoleBadge";
import { useQueryData } from "@/components/queries/QueryDataProvider";

export function DashboardOverview() {
  const { queries, students, role, supabaseConfigured, isRefreshing, refreshData } =
    useQueryData();

  const confirmedCount = students.filter((s) => s.is_confirmed).length;
  const appliedCount = students.filter(
    (s) => s.application_status === "applied"
  ).length;
  const assessmentQueueCount = students.filter(
    (s) => s.assessment_status === "pending" || s.assessment_status === "scheduled"
  ).length;
  const demoQueueCount = students.filter(
    (s) => s.demo_status === "requested" || s.demo_status === "scheduled"
  ).length;
  const enrolledCount = students.filter(
    (s) => s.final_outcome === "enrolled"
  ).length;
  const cancelledCount = students.filter(
    (s) => s.final_outcome === "cancelled"
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Query Operations Summary
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            READ Online Islamic School — live student query counts and quick queues.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {supabaseConfigured && (
            <button
              type="button"
              onClick={() => void refreshData(true)}
              disabled={isRefreshing}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-slate-500 ${
                  isRefreshing ? "animate-spin" : ""
                }`}
              />
              Sync
            </button>
          )}
          <RoleBadge role={role} />
        </div>
      </div>

      {/* Mobile-friendly summary grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
        <Link
          href="/queries"
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition active:scale-[0.98]"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Total Students</span>
            <ListChecks className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{students.length}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {queries.length} parent queries
          </p>
        </Link>

        <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-blue-800">
            <span className="text-xs font-medium">Confirmed</span>
            <BadgeCheck className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-blue-700">{confirmedCount}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Applied</span>
            <FileCheck2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{appliedCount}</p>
        </div>

        <Link
          href="/assessments"
          className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 shadow-2xs transition active:scale-[0.98]"
        >
          <div className="flex items-center justify-between text-indigo-800">
            <span className="text-xs font-medium">Assessments</span>
            <ClipboardCheck className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-indigo-700">
            {assessmentQueueCount}
          </p>
          <p className="mt-0.5 text-[11px] text-indigo-600">Open queue →</p>
        </Link>

        <Link
          href="/demos"
          className="rounded-2xl border border-violet-200 bg-violet-50/40 p-4 shadow-2xs transition active:scale-[0.98]"
        >
          <div className="flex items-center justify-between text-violet-800">
            <span className="text-xs font-medium">Demos</span>
            <CalendarCheck2 className="h-4 w-4 text-violet-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-violet-700">
            {demoQueueCount}
          </p>
          <p className="mt-0.5 text-[11px] text-violet-600">Open queue →</p>
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Enrolled</span>
            <Sparkles className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-600">
            {enrolledCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Cancelled</span>
            <XCircle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-600">
            {cancelledCount}
          </p>
        </div>
      </div>

      {/* Quick Jump Action Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/queries"
          className="flex min-h-[60px] items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-600 p-4 text-white shadow-sm hover:bg-emerald-500"
        >
          <div>
            <p className="text-sm font-bold">Open All Queries</p>
            <p className="text-xs text-emerald-100">Add &amp; update student progress</p>
          </div>
          <ArrowRight className="h-5 w-5" />
        </Link>

        <Link
          href="/assessments"
          className="flex min-h-[60px] items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xs hover:bg-slate-50"
        >
          <div>
            <p className="text-sm font-bold">Assessment Queue</p>
            <p className="text-xs text-slate-500">Teacher assignment &amp; reports</p>
          </div>
          <ArrowRight className="h-5 w-5 text-indigo-600" />
        </Link>

        <Link
          href="/demos"
          className="flex min-h-[60px] items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xs hover:bg-slate-50"
        >
          <div>
            <p className="text-sm font-bold">Demo Queue</p>
            <p className="text-xs text-slate-500">Schedule &amp; post-demo feedback</p>
          </div>
          <ArrowRight className="h-5 w-5 text-violet-600" />
        </Link>

        <Link
          href="/reports"
          className="flex min-h-[60px] items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xs hover:bg-slate-50"
        >
          <div>
            <p className="text-sm font-bold flex items-center gap-1.5">
              <FileDown className="h-4 w-4 text-emerald-600" />
              Reports &amp; Export
            </p>
            <p className="text-xs text-slate-500">Filter statuses &amp; download PDF</p>
          </div>
          <ArrowRight className="h-5 w-5 text-emerald-600" />
        </Link>
      </div>

      {/* Role Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Your Role Access
          </h2>
        </div>
        <p className="mt-1.5 text-sm text-slate-600">
          {ROLE_METADATA[role].description}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {ALL_ROLES.map((r) => (
            <RoleBadge key={r} role={r} />
          ))}
        </div>
      </div>
    </div>
  );
}
