import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Globe2,
  GraduationCap,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";

const ACCESS_LEVELS = [
  {
    title: "Admin",
    badge: "System Administration",
    badgeClass: "bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/30",
    description:
      "Full system administration, staff and teacher account management, academic settings, and complete operational oversight.",
  },
  {
    title: "Academic Manager",
    badge: "Academic Oversight",
    badgeClass: "bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/30",
    description:
      "Oversee student inquiry pipelines, batch allocations, assessment schedules, and faculty coordination.",
  },
  {
    title: "Admissions & Inquiry Coordinator",
    badge: "Inquiry Operations",
    badgeClass: "bg-teal-400/15 text-teal-300 ring-1 ring-teal-400/30",
    description:
      "Capture parent inquiries, book placement assessments and trial demos, verify website application statuses, and manage follow-ups.",
  },
  {
    title: "Teacher / Faculty",
    badge: "Instruction & Evaluation",
    badgeClass: "bg-sky-400/15 text-sky-300 ring-1 ring-sky-400/30",
    description:
      "Access assigned student inquiries, conduct placement assessments and live trial demos, and update evaluation notes and session outcomes.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex items-center justify-center rounded-xl bg-white px-2.5 py-1.5 shadow-xs ring-1 ring-white/20">
              <Image
                src="/Logo.png"
                alt="READ Online Islamic School"
                width={108}
                height={42}
                priority
                className="h-8 w-auto object-contain"
              />
            </div>
            <div className="hidden sm:block">
              <div className="text-sm font-semibold tracking-tight text-white">
                READ Online Islamic School
              </div>
              <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300 ring-1 ring-inset ring-emerald-400/25">
                Inquiry &amp; Operations Portal
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800/80 hover:text-white"
            >
              Staff Sign In
            </Link>
            <Link
              href="/queries"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500"
            >
              Launch Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        {/* Hero Section */}
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1.5 text-xs font-medium text-amber-200">
              <GraduationCap className="h-3.5 w-3.5 text-amber-300" />
              READ Online Islamic School • Staff &amp; Faculty Portal
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
              Streamlining Student Inquiries &amp; Online Madrasa Operations.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Centralize prospective student inquiries, schedule placement
              assessments and live trial demos, record website application
              statuses, and coordinate group classes across global time zones.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/queries"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500"
              >
                Launch Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-slate-800"
              >
                Staff Sign In
              </Link>
              <Link
                href="/signup"
                className="rounded-lg px-3 py-2 text-xs font-medium text-slate-400 underline-offset-4 transition hover:text-amber-300 hover:underline"
              >
                Staff Registration
              </Link>
              <span className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                System Online
              </span>
            </div>
          </div>

          {/* Institutional Emblem & Operations Snapshot Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-800 bg-linear-to-b from-slate-900 to-slate-900/70 p-6 shadow-xl">
              <div className="flex flex-col items-center rounded-xl bg-white px-6 py-5 text-center shadow-sm">
                <Image
                  src="/Logo.png"
                  alt="READ Online Islamic School Logo"
                  width={240}
                  height={96}
                  priority
                  className="h-20 w-auto object-contain"
                />
                <p className="mt-2 text-xs font-medium tracking-wide text-slate-600 uppercase">
                  Internal Academic &amp; Admissions Operations
                </p>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                    <BookOpen className="h-3.5 w-3.5" />
                    Program Focus
                  </div>
                  <p className="mt-1 text-slate-300">Online Madrasa</p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                    <Globe2 className="h-3.5 w-3.5" />
                    Scheduling
                  </div>
                  <p className="mt-1 text-slate-300">Global Time Zones</p>
                </div>

                <div className="col-span-2 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-3">
                  <div className="flex items-center gap-2 text-slate-300">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span>Website Application Verification</span>
                  </div>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                    Active
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Cards */}
        <section className="mt-16 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 transition hover:border-emerald-500/40">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/25">
              <ClipboardList className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-white">
              Student Inquiry &amp; Status Tracking
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Capture prospective student inquiries, log whether families have
              submitted their application on our main website, and guide them
              smoothly toward enrollment.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 transition hover:border-amber-400/40">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/25">
              <CalendarClock className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-white">
              Assessments &amp; Live Trial Demos
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Schedule placement assessments and live trial demos independently
              across international time zones, allowing teachers and staff to
              coordinate sessions effortlessly.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 transition hover:border-teal-400/40">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-400/15 text-teal-300 ring-1 ring-teal-400/25">
              <Users className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-white">
              Group Class &amp; Batch Coordination
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Organize students into One-on-One Private Tutoring, Micro Batches
              (1–5 students), or Regular Group Classes (10 students) tailored to
              their learning level.
            </p>
          </div>
        </section>

        {/* Staff & Teacher Access Levels */}
        <section className="mt-16 rounded-2xl border border-slate-800 bg-slate-900/50 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-amber-300" />
                <h2 className="text-lg font-semibold text-white">
                  Staff &amp; Teacher Access Levels
                </h2>
              </div>
              <p className="mt-1 text-sm text-slate-400">
                Dedicated workspace permissions tailored for READ Online Islamic
                School administrators, coordinators, and faculty.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs font-medium text-slate-300">
              <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
              Authorized Personnel Only
            </span>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ACCESS_LEVELS.map((level) => (
              <div
                key={level.title}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/75 p-4"
              >
                <div>
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${level.badgeClass}`}
                  >
                    {level.badge}
                  </span>
                  <h3 className="mt-3 text-sm font-semibold text-white">
                    {level.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    {level.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
