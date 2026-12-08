"use client";

import Image from "next/image";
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
  MoreHorizontal,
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
  shortLabel?: string;
  href: string;
  icon: typeof LayoutDashboard;
  requiredPermission?: Permission;
  primaryMobile?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    shortLabel: "Home",
    href: "/dashboard",
    icon: LayoutDashboard,
    primaryMobile: true,
  },
  {
    label: "Leads Pipeline",
    shortLabel: "Leads",
    href: "/leads",
    icon: GraduationCap,
    requiredPermission: "leads:read",
    primaryMobile: true,
  },
  {
    label: "Sessions",
    shortLabel: "Sessions",
    href: "/sessions",
    icon: CalendarClock,
    requiredPermission: "sessions:read",
    primaryMobile: true,
  },
  {
    label: "Post-Demo",
    shortLabel: "Feedback",
    href: "/post-demo",
    icon: ClipboardCheck,
    requiredPermission: "sessions:read",
    primaryMobile: true,
  },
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

  const mobileBottomItems = visibleNavItems.filter((item) => item.primaryMobile).slice(0, 4);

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
      <div className="overflow-y-auto">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-800 px-4">
          <div className="flex shrink-0 items-center justify-center rounded-lg bg-white px-2 py-1 shadow-xs">
            <Image
              src="/Logo.png"
              alt="READ Online Islamic School"
              width={78}
              height={30}
              className="h-6 w-auto object-contain"
            />
          </div>
          <div className="min-w-0">
            <span className="block truncate text-sm font-semibold tracking-tight text-white">
              READ Portal
            </span>
            <p className="truncate text-[11px] text-emerald-300">
              Inquiry &amp; Operations
            </p>
          </div>
        </div>

        <nav className="space-y-1.5 px-3 py-4">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white active:bg-slate-800"
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 rounded-xl bg-slate-800/70 p-3">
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
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-700 active:bg-slate-700 disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" />
          {signingOut ? "Signing out..." : supabaseConfigured ? "Sign out" : "Go to Sign In"}
        </button>
      </div>
    </div>
  );

  const pageTitle = pathname.split("/").filter(Boolean)[0] ?? "dashboard";

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[82vw] shadow-2xl">
            {sidebarContent}
          </div>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="relative z-10 m-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-800 shadow-lg active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-3 backdrop-blur sm:h-16 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 active:bg-slate-200 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <span className="hidden text-xs text-slate-400 sm:inline">
                READ Portal /{" "}
              </span>
              <span className="truncate text-sm font-semibold text-slate-900 capitalize sm:text-base">
                {pageTitle.replace("-", " ")}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!supabaseConfigured && (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-medium text-amber-800">
                Preview
              </span>
            )}
            <RoleBadge role={role} />
          </div>
        </header>

        <main className="flex-1 p-3.5 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Native-App Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="grid grid-cols-5">
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium transition active:bg-slate-100 ${
                  active ? "text-emerald-700" : "text-slate-500"
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                    active ? "bg-emerald-50 text-emerald-700" : ""
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <span className="truncate">{item.shortLabel ?? item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium text-slate-500 transition active:bg-slate-100"
          >
            <span className="flex h-7 w-11 items-center justify-center rounded-full">
              <MoreHorizontal className="h-4.5 w-4.5" />
            </span>
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
