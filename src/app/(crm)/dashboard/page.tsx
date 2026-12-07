import Link from "next/link";
import {
  ArrowRightLeft,
  ArrowUpRight,
  Briefcase,
  CalendarClock,
  DollarSign,
  GraduationCap,
  ShieldCheck,
  Users,
} from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ALL_ROLES, ROLE_METADATA, ROLE_PERMISSIONS } from "@/lib/rbac";
import {
  SAMPLE_ACTIVITIES,
  SAMPLE_CONTACTS,
  SAMPLE_DEALS,
  SAMPLE_LEAD_SESSIONS,
  SAMPLE_LEADS,
} from "@/lib/sample-data";
import { PROGRAM_LABELS, SESSION_TYPE_LABELS } from "@/lib/leads-constants";
import { RoleBadge } from "@/components/crm/RoleBadge";
import type { DealStage } from "@/types/database";

const STAGE_LABELS: Record<DealStage, string> = {
  lead: "Lead",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  closed_won: "Closed Won",
  closed_lost: "Closed Lost",
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default async function DashboardPage() {
  const auth = await getAuthContext();
  const role = auth.configured ? auth.role ?? "viewer" : "admin";

  let contacts = SAMPLE_CONTACTS;
  let deals = SAMPLE_DEALS;
  let leads = SAMPLE_LEADS;
  let sessions = SAMPLE_LEAD_SESSIONS;
  let activities = SAMPLE_ACTIVITIES;

  if (auth.configured && auth.user) {
    const supabase = await createClient();
    const [contactsRes, dealsRes, leadsRes, sessionsRes, activitiesRes] =
      await Promise.all([
        supabase.from("contacts").select("*"),
        supabase.from("deals").select("*"),
        supabase.from("leads").select("*"),
        supabase
          .from("lead_sessions")
          .select("*")
          .eq("status", "scheduled")
          .order("scheduled_at", { ascending: true })
          .limit(5),
        supabase
          .from("activities")
          .select("*")
          .order("occurred_at", { ascending: false })
          .limit(5),
      ]);

    contacts = contactsRes.data ?? [];
    deals = dealsRes.data ?? [];
    leads = leadsRes.data ?? [];
    sessions = sessionsRes.data ?? [];
    activities = activitiesRes.data ?? [];
  }

  const openDeals = deals.filter(
    (d) => d.stage !== "closed_won" && d.stage !== "closed_lost"
  );
  const totalPipelineValue = openDeals.reduce((sum, d) => sum + Number(d.value || 0), 0);

  const dirasaRoutedCount = leads.filter((l) => l.routed_to === "dirasa").length;
  const scheduledLeadSessions = sessions.filter((s) => s.status === "scheduled");
  const leadMap = new Map(leads.map((l) => [l.id, l]));

  const stageCounts = (Object.keys(STAGE_LABELS) as DealStage[]).map((stage) => {
    const stageDeals = deals.filter((d) => d.stage === stage);
    return {
      stage,
      label: STAGE_LABELS[stage],
      count: stageDeals.length,
      value: stageDeals.reduce((sum, d) => sum + Number(d.value || 0), 0),
    };
  });

  const permissionsList = Array.from(ROLE_PERMISSIONS[role]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Read Online Islamic School — CRM Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Admissions lead pipeline, scheduled demos, Dirasa 1-on-1 routing, and RBAC overview.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm shadow-2xs">
          <span className="text-slate-500">Signed in role:</span>
          <RoleBadge role={role} />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Student Leads</span>
            <GraduationCap className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{leads.length}</p>
          <Link
            href="/leads"
            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500"
          >
            Open pipeline <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Upcoming Sessions</span>
            <CalendarClock className="h-4 w-4 text-violet-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {scheduledLeadSessions.length}
          </p>
          <Link
            href="/sessions"
            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500"
          >
            View schedule <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-teal-800">Dirasa Transfers</span>
            <ArrowRightLeft className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-3 text-2xl font-bold text-teal-800">{dirasaRoutedCount}</p>
          <p className="mt-1 text-xs text-teal-700">1-on-1 auto-routed</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Open Deals</span>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {formatCurrency(totalPipelineValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {openDeals.length} active {openDeals.length === 1 ? "deal" : "deals"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Contacts</span>
            <Users className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{contacts.length}</p>
          <Link
            href="/contacts"
            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500"
          >
            Manage contacts <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Upcoming Assessments & Demos */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Upcoming Assessments &amp; Live Demos
            </h2>
            <Link
              href="/post-demo"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-500"
            >
              Submit Post-Demo Feedback →
            </Link>
          </div>

          {scheduledLeadSessions.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No upcoming sessions scheduled.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {scheduledLeadSessions.map((session) => {
                const lead = leadMap.get(session.lead_id);
                return (
                  <li
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {lead ? `${lead.student_name} (${lead.student_age}y)` : "Student"} ·{" "}
                        <span className="font-normal text-indigo-700">
                          {SESSION_TYPE_LABELS[session.session_type]}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {lead ? PROGRAM_LABELS[lead.program] : ""} · Teacher:{" "}
                        {session.teacher_name}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-500">
                        {new Date(session.scheduled_at).toLocaleString()}
                      </span>
                      <Link
                        href={`/post-demo?sessionId=${session.id}`}
                        className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                      >
                        Evaluate
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* RBAC Capabilities Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Your RBAC Permissions
            </h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            {ROLE_METADATA[role].description}
          </p>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {permissionsList.slice(0, 12).map((perm) => (
              <span
                key={perm}
                className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-700"
              >
                {perm}
              </span>
            ))}
            {permissionsList.length > 12 && (
              <span className="rounded-md bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-700">
                +{permissionsList.length - 12} more
              </span>
            )}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-xs font-medium text-slate-500">System Roles</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ALL_ROLES.map((r) => (
                <RoleBadge key={r} role={r} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Deals & Recent Activities */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Deals by Stage
              </h2>
            </div>
            <Link
              href="/deals"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-500"
            >
              Deals Board →
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {stageCounts.map((item) => {
              const maxValue = Math.max(...stageCounts.map((s) => s.value), 1);
              const pct = Math.round((item.value / maxValue) * 100);
              return (
                <div key={item.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {item.label} ({item.count})
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(item.value)}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
          <h2 className="text-base font-semibold text-slate-900">Recent Activities</h2>
          {activities.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No activities logged yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {activities.map((activity) => (
                <li
                  key={activity.id}
                  className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <span className="mr-2 inline-flex rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium uppercase text-slate-600">
                      {activity.type}
                    </span>
                    <span className="text-sm font-medium text-slate-900">
                      {activity.subject}
                    </span>
                    {activity.description && (
                      <p className="mt-1 text-xs text-slate-500">
                        {activity.description}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(activity.occurred_at).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
