"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Briefcase,
  Building2,
  CalendarClock,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  Users,
  X,
} from "lucide-react";
import type { AppRole } from "@/types/database";
import { hasPermission, type Permission } from "@/lib/rbac";
import { createClient } from "@/lib/supabase/client";
import { RoleBadge } from "./RoleBadge";

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  requiredPermission?: Permission;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Leads Pipeline", href: "/leads", icon: GraduationCap, requiredPermission: "leads:read" },
  { label: "Sessions", href: "/sessions", icon: CalendarClock, requiredPermission: "sessions:read" },
  { label: "Post-Demo", href: "/post-demo", icon: ClipboardCheck, requiredPermission: "sessions:read" },
  { label: "Contacts", href: "/contacts", icon: Users, requiredPermission: "contacts:read" },
  { label: "Deals", href: "/deals", icon: Briefcase, requiredPermission: "deals:read" },
  { label: "Accounts", href: "/accounts", icon: Building2, requiredPermission: "accounts:read" },
  {
    label: "Admin & RBAC",
    href: "/admin",
    icon: Shield,
    requiredPermission: "users:manage_roles",
  },
];

interface AppShellProps {
  children: ReactNode;
  userEmail: string;
  userName: string | null;
  role: AppRole;
  supabaseConfigured: boolean;
}

export function AppShell({
  children,
  userEmail,
  userName,
  role,
  supabaseConfigured,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.requiredPermission || hasPermission(role, item.requiredPermission)
  );

  async function handleSignOut() {
    if (!supabaseConfigured) {
      router.push("/login");
      return;
    }
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900 text-slate-100">
      <div>
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-800 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 font-bold text-white">
            R
          </div>
          <div>
            <span className="text-sm font-semibold tracking-tight text-white">
              Read CRM
            </span>
            <p className="text-[11px] text-slate-400">Supabase + RBAC</p>
          </div>
        </div>

        <nav className="space-y-1 px-3 py-4">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-indigo-600 text-white"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 rounded-lg bg-slate-800/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-medium text-white">
              {userName || userEmail}
            </p>
            <RoleBadge role={role} />
          </div>
          <p className="mt-1 truncate text-xs text-slate-400">{userEmail}</p>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          {signingOut ? "Signing out..." : supabaseConfigured ? "Sign out" : "Go to Sign In"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="relative z-10 m-3 h-9 w-9 rounded-full bg-white/90 p-2 text-slate-800 shadow"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-500">
              Workspace /{" "}
              <span className="font-semibold text-slate-900 capitalize">
                {pathname.split("/").filter(Boolean)[0] ?? "dashboard"}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            {!supabaseConfigured && (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
                Preview Mode
              </span>
            )}
            <RoleBadge role={role} />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
