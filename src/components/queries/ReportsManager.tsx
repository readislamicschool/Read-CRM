"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Download,
  FileDown,
  FileSpreadsheet,
  Filter,
  GraduationCap,
  Phone,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import type { QueryRecord, StudentRecord } from "@/types/database";
import {
  APPLICATION_META,
  ASSESSMENT_META,
  buildLevelBreakdown,
  CANCELLATION_PATHWAYS,
  CANCELLATION_PATHWAY_LABELS,
  CANCELLATION_PATHWAY_META,
  CANCELLATION_REASON_LABELS,
  COMMUNICATION_META,
  CONFIRM_META,
  DEMO_META,
  formatCancellationPathwayDetail,
  OUTCOME_META,
} from "@/lib/query-constants";
import { ROLE_METADATA } from "@/lib/rbac";
import { useQueryData } from "./QueryDataProvider";
import { WhatsAppButton } from "@/components/crm/WhatsAppButton";

export type ReportStatusFilter =
  | "all"
  | "confirm"
  | "applied"
  | "not_applied"
  | "comm_in_progress"
  | "assessment_pending"
  | "assessment_scheduled"
  | "assessment_completed"
  | "requested_demo"
  | "demo_scheduled"
  | "demo_finished"
  | "enrolled"
  | "not_enrolled"
  | "cancelled"
  | "future_joiner"
  | "dirasa_stream"
  | "bridge_program";

const REPORT_STATUS_OPTIONS: Array<{ value: ReportStatusFilter; label: string }> = [
  { value: "all", label: "All Statuses" },
  { value: "confirm", label: "Confirm" },
  { value: "applied", label: "Applied" },
  { value: "not_applied", label: "Not Applied" },
  { value: "comm_in_progress", label: "Communication In Progress" },
  { value: "assessment_pending", label: "Assessment Pending" },
  { value: "assessment_scheduled", label: "Assessment Scheduled" },
  { value: "assessment_completed", label: "Assessed (Completed)" },
  { value: "requested_demo", label: "Requested Demo" },
  { value: "demo_scheduled", label: "Demo Scheduled" },
  { value: "demo_finished", label: "Demo Finished" },
  { value: "enrolled", label: "Enrolled" },
  { value: "not_enrolled", label: "Not Enrolled" },
  { value: "cancelled", label: "Cancelled (All)" },
  { value: "future_joiner", label: "Cancelled — Future Joiner" },
  { value: "dirasa_stream", label: "Cancelled — Dirasa Stream" },
  { value: "bridge_program", label: "Cancelled — Bridge Program" },
];

const QUICK_STATUS_CHIPS: Array<{ value: ReportStatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "confirm", label: "Confirm" },
  { value: "applied", label: "Applied" },
  { value: "not_applied", label: "Not Applied" },
  { value: "comm_in_progress", label: "Comm. In Progress" },
  { value: "assessment_scheduled", label: "Assessment Sched." },
  { value: "requested_demo", label: "Requested Demo" },
  { value: "enrolled", label: "Enrolled" },
  { value: "cancelled", label: "Cancelled" },
  { value: "future_joiner", label: "Future Joiner" },
  { value: "dirasa_stream", label: "Dirasa Stream" },
  { value: "bridge_program", label: "Bridge Program" },
];

function matchesStatusFilter(student: StudentRecord, filter: ReportStatusFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "confirm":
      return student.is_confirmed === true;
    case "applied":
      return student.application_status === "applied";
    case "not_applied":
      return student.application_status === "not_applied";
    case "comm_in_progress":
      return student.communication_status === "in_progress";
    case "assessment_pending":
      return student.assessment_status === "pending";
    case "assessment_scheduled":
      return student.assessment_status === "scheduled";
    case "assessment_completed":
      return student.assessment_status === "completed";
    case "requested_demo":
      return student.demo_status === "requested";
    case "demo_scheduled":
      return student.demo_status === "scheduled";
    case "demo_finished":
      return student.demo_status === "finished";
    case "enrolled":
      return student.final_outcome === "enrolled";
    case "not_enrolled":
      return student.final_outcome === "not_enrolled";
    case "cancelled":
      return student.final_outcome === "cancelled";
    case "future_joiner":
      return (
        student.final_outcome === "cancelled" &&
        student.cancellation_pathway === "future_joiner"
      );
    case "dirasa_stream":
      return (
        student.final_outcome === "cancelled" &&
        student.cancellation_pathway === "dirasa_stream"
      );
    case "bridge_program":
      return (
        student.final_outcome === "cancelled" &&
        student.cancellation_pathway === "bridge_program"
      );
  }
}

function formatCancellationDetail(student: StudentRecord): string {
  if (student.final_outcome !== "cancelled") return "—";
  const reasonText = student.cancellation_reason
    ? student.cancellation_reason === "other" &&
      student.cancellation_custom_reason?.trim()
      ? `${CANCELLATION_REASON_LABELS[student.cancellation_reason]}: ${student.cancellation_custom_reason.trim()}`
      : CANCELLATION_REASON_LABELS[student.cancellation_reason]
    : "No reason recorded";

  if (!student.cancellation_pathway) return reasonText;
  return `${reasonText} | Pathway: ${formatCancellationPathwayDetail(student)}`;
}

function formatAssessmentDetail(student: StudentRecord): string {
  const statusLabel = ASSESSMENT_META[student.assessment_status].label;
  const parts: string[] = [statusLabel];
  if (student.assessment_teacher_name) {
    parts.push(`Teacher: ${student.assessment_teacher_name}`);
  }
  if (student.assessment_enrolled_level) {
    parts.push(`Level: ${student.assessment_enrolled_level}`);
  }
  return parts.join(" | ");
}

function formatDemoDetail(student: StudentRecord): string {
  const statusLabel = DEMO_META[student.demo_status].label;
  const parts: string[] = [statusLabel];
  if (student.demo_teacher_name) {
    parts.push(`Teacher: ${student.demo_teacher_name}`);
  }
  if (student.demo_scheduled_at) {
    parts.push(`Sched: ${formatShortDate(student.demo_scheduled_at)}`);
  } else if (student.demo_requested_at) {
    parts.push(`Req: ${formatShortDate(student.demo_requested_at)}`);
  }
  return parts.join(" | ");
}

function formatCommunicationNotes(student: StudentRecord): string {
  if (!Array.isArray(student.communication_notes) || student.communication_notes.length === 0) {
    return "";
  }
  return student.communication_notes
    .map((note) =>
      note.author_name ? `${note.author_name}: ${note.text}` : note.text
    )
    .filter((entry) => entry.trim().length > 0)
    .join("; ");
}

function formatNotesSummary(student: StudentRecord): string {
  const notes: string[] = [];
  if (student.remarks?.trim()) {
    notes.push(`Remarks: ${student.remarks.trim()}`);
  }
  const commNotes = formatCommunicationNotes(student);
  if (commNotes) {
    notes.push(`Comm: ${commNotes}`);
  }
  if (student.assessment_feedback?.trim()) {
    notes.push(`Assess: ${student.assessment_feedback.trim()}`);
  }
  if (student.post_demo_feedback?.trim()) {
    notes.push(`Demo: ${student.post_demo_feedback.trim()}`);
  }
  return notes.length > 0 ? notes.join(" | ") : "—";
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function csvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function ReportsManager() {
  const { students, queries, role, userEmail } = useQueryData();
  const [statusFilter, setStatusFilter] = useState<ReportStatusFilter>("all");
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [exportStatusMsg, setExportStatusMsg] = useState<string | null>(null);

  const queryMap = useMemo(() => {
    const map = new Map<string, QueryRecord>();
    for (const q of queries) {
      map.set(q.id, q);
    }
    return map;
  }, [queries]);

  const filteredStudents = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    const fromTime = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
    const toTime = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : null;

    return students.filter((student) => {
      if (!matchesStatusFilter(student, statusFilter)) return false;

      if (fromTime !== null || toTime !== null) {
        const createdTime = new Date(student.created_at).getTime();
        if (fromTime !== null && createdTime < fromTime) return false;
        if (toTime !== null && createdTime > toTime) return false;
      }

      if (qLower) {
        const haystack = [
          student.student_name,
          student.student_age ?? "",
          student.contact_number,
          student.remarks ?? "",
          student.assessment_teacher_name ?? "",
          student.assessment_enrolled_level ?? "",
          student.demo_teacher_name ?? "",
          formatCommunicationNotes(student),
          student.assessment_feedback ?? "",
          student.post_demo_feedback ?? "",
          student.cancellation_reason
            ? CANCELLATION_REASON_LABELS[student.cancellation_reason]
            : "",
          student.cancellation_custom_reason ?? "",
          student.cancellation_pathway
            ? CANCELLATION_PATHWAY_LABELS[student.cancellation_pathway]
            : "",
          student.future_joiner_condition ?? "",
          student.is_confirmed ? "confirmed confirm" : "",
        ]
          .join(" ")
          .toLowerCase();

        if (!haystack.includes(qLower)) return false;
      }

      return true;
    });
  }, [students, statusFilter, search, fromDate, toDate]);

  const summary = useMemo(() => {
    const total = filteredStudents.length;
    const confirmed = filteredStudents.filter((s) => s.is_confirmed).length;
    const applied = filteredStudents.filter((s) => s.application_status === "applied").length;
    const notApplied = filteredStudents.filter(
      (s) => s.application_status === "not_applied"
    ).length;
    const commInProgress = filteredStudents.filter(
      (s) => s.communication_status === "in_progress"
    ).length;
    const assessmentsActive = filteredStudents.filter(
      (s) => s.assessment_status === "pending" || s.assessment_status === "scheduled"
    ).length;
    const assessmentsDone = filteredStudents.filter(
      (s) => s.assessment_status === "completed"
    ).length;
    const demosActive = filteredStudents.filter(
      (s) => s.demo_status === "requested" || s.demo_status === "scheduled"
    ).length;
    const demosDone = filteredStudents.filter((s) => s.demo_status === "finished").length;
    const enrolled = filteredStudents.filter((s) => s.final_outcome === "enrolled").length;
    const notEnrolled = filteredStudents.filter(
      (s) => s.final_outcome === "not_enrolled"
    ).length;
    const cancelled = filteredStudents.filter((s) => s.final_outcome === "cancelled").length;

    const reasonCounts = new Map<string, number>();
    for (const student of filteredStudents) {
      if (student.final_outcome !== "cancelled") continue;
      const reasonLabel = student.cancellation_reason
        ? CANCELLATION_REASON_LABELS[student.cancellation_reason]
        : "No reason recorded";
      reasonCounts.set(reasonLabel, (reasonCounts.get(reasonLabel) ?? 0) + 1);
    }

    const cancellationBreakdown = Array.from(reasonCounts.entries())
      .map(([reason, count]) => ({
        reason,
        count,
        percent: cancelled > 0 ? Math.round((count / cancelled) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const pathwayCounts = new Map<string, number>();
    for (const p of CANCELLATION_PATHWAYS) {
      pathwayCounts.set(p.value, 0);
    }
    let unassignedPathways = 0;
    for (const student of filteredStudents) {
      if (student.final_outcome !== "cancelled") continue;
      if (student.cancellation_pathway) {
        pathwayCounts.set(
          student.cancellation_pathway,
          (pathwayCounts.get(student.cancellation_pathway) ?? 0) + 1
        );
      } else {
        unassignedPathways += 1;
      }
    }

    const pathwayBreakdown = CANCELLATION_PATHWAYS.map((p) => {
      const count = pathwayCounts.get(p.value) ?? 0;
      return {
        ...p,
        count,
        percent: cancelled > 0 ? Math.round((count / cancelled) * 100) : 0,
      };
    });

    return {
      total,
      confirmed,
      applied,
      notApplied,
      commInProgress,
      assessmentsActive,
      assessmentsDone,
      demosActive,
      demosDone,
      enrolled,
      notEnrolled,
      cancelled,
      cancellationBreakdown,
      pathwayBreakdown,
      unassignedPathways,
      levelBreakdown: buildLevelBreakdown(filteredStudents),
    };
  }, [filteredStudents]);

  const activeFilterLabel =
    REPORT_STATUS_OPTIONS.find((opt) => opt.value === statusFilter)?.label ?? "All Statuses";

  const handleResetFilters = () => {
    setStatusFilter("all");
    setSearch("");
    setFromDate("");
    setToDate("");
    setExportStatusMsg(null);
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    const generatedAt = new Date().toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    });

    // Header Banner
    doc.setFillColor(15, 23, 42); // Slate-900
    doc.rect(0, 0, 297, 26, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("READ Online Islamic School", 14, 11);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(167, 243, 208); // Emerald-200
    doc.text("Student Query Status & Cancellation Summary Report", 14, 18);

    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    doc.text(`Generated: ${generatedAt}`, 283, 11, { align: "right" });
    doc.text(
      `Prepared by: ${userEmail ?? ROLE_METADATA[role].label} (${ROLE_METADATA[role].label})`,
      283,
      18,
      { align: "right" }
    );

    // Filter Context Line
    const filterParts = [`Status Filter: ${activeFilterLabel}`];
    if (fromDate || toDate) {
      filterParts.push(`Date Range: ${fromDate || "Start"} to ${toDate || "Today"}`);
    }
    if (search.trim()) {
      filterParts.push(`Search: "${search.trim()}"`);
    }

    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text(filterParts.join("   |   "), 14, 34);

    // Summary Metrics Table
    autoTable(doc, {
      startY: 38,
      theme: "grid",
      headStyles: {
        fillColor: [5, 150, 105],
        textColor: 255,
        fontSize: 8,
        fontStyle: "bold",
      },
      bodyStyles: {
        fontSize: 8.5,
        textColor: [15, 23, 42],
        halign: "center",
      },
      head: [
        [
          "Matching Students",
          "Confirmed",
          "Applied / Not Applied",
          "Comm. In Progress",
          "Assessments (Active / Done)",
          "Demos (Active / Done)",
          "Enrolled",
          "Not Enrolled",
          "Cancelled",
        ],
      ],
      body: [
        [
          String(summary.total),
          String(summary.confirmed),
          `${summary.applied} / ${summary.notApplied}`,
          String(summary.commInProgress),
          `${summary.assessmentsActive} / ${summary.assessmentsDone}`,
          `${summary.demosActive} / ${summary.demosDone}`,
          String(summary.enrolled),
          String(summary.notEnrolled),
          String(summary.cancelled),
        ],
      ],
      margin: { left: 14, right: 14 },
    });

    const docWithAutoTable = doc as unknown as {
      lastAutoTable?: { finalY: number };
    };
    let nextY = (docWithAutoTable.lastAutoTable?.finalY ?? 56) + 6;

    // Cancellation Reasons Breakdown Table (if any cancelled records exist)
    if (summary.cancellationBreakdown.length > 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(190, 18, 60); // Rose-700
      doc.text("Cancellation Reasons Breakdown", 14, nextY);

      autoTable(doc, {
        startY: nextY + 3,
        theme: "striped",
        headStyles: {
          fillColor: [190, 18, 60],
          textColor: 255,
          fontSize: 8,
        },
        bodyStyles: {
          fontSize: 8,
          textColor: [15, 23, 42],
        },
        head: [["Cancellation Reason", "Student Count", "Share of Cancellations"]],
        body: summary.cancellationBreakdown.map((item) => [
          item.reason,
          String(item.count),
          `${item.percent}%`,
        ]),
        tableWidth: 160,
        margin: { left: 14, right: 14 },
      });

      nextY = (docWithAutoTable.lastAutoTable?.finalY ?? nextY + 20) + 7;

      // Cancelled Re-engagement Pathways Breakdown
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text("Cancelled Re-engagement Pathways", 14, nextY);

      autoTable(doc, {
        startY: nextY + 3,
        theme: "striped",
        headStyles: {
          fillColor: [51, 65, 85],
          textColor: 255,
          fontSize: 8,
        },
        bodyStyles: {
          fontSize: 8,
          textColor: [15, 23, 42],
        },
        head: [["Pathway", "Student Count", "Share of Cancellations"]],
        body: [
          ...summary.pathwayBreakdown.map((item) => [
            item.label,
            String(item.count),
            `${item.percent}%`,
          ]),
          ...(summary.unassignedPathways > 0
            ? [
                [
                  "Unassigned",
                  String(summary.unassignedPathways),
                  `${
                    summary.cancelled > 0
                      ? Math.round(
                          (summary.unassignedPathways / summary.cancelled) * 100
                        )
                      : 0
                  }%`,
                ],
              ]
            : []),
        ],
        tableWidth: 160,
        margin: { left: 14, right: 14 },
      });

      nextY = (docWithAutoTable.lastAutoTable?.finalY ?? nextY + 20) + 7;
    }

    // Confirmed Students Level-Wise Breakdown (Levels 1 to 14)
    if (summary.levelBreakdown.assignedTotal > 0) {
      const populatedLevels = summary.levelBreakdown.levels.filter(
        (item) => item.count > 0
      );
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(29, 78, 216); // Blue-700
      doc.text(
        `Confirmed Students by Level (${summary.levelBreakdown.assignedTotal} / ${summary.levelBreakdown.confirmedTotal} placed across Levels 1–14)`,
        14,
        nextY
      );

      autoTable(doc, {
        startY: nextY + 3,
        theme: "grid",
        headStyles: {
          fillColor: [37, 99, 235],
          textColor: 255,
          fontSize: 8,
        },
        bodyStyles: {
          fontSize: 8,
          textColor: [15, 23, 42],
          halign: "center",
        },
        head: [populatedLevels.map((item) => item.label)],
        body: [populatedLevels.map((item) => `${item.count} (${item.percent}%)`)],
        margin: { left: 14, right: 14 },
      });

      nextY = (docWithAutoTable.lastAutoTable?.finalY ?? nextY + 20) + 7;
    }

    // Student Detail Table
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(`Student Details (${filteredStudents.length} records)`, 14, nextY);

    autoTable(doc, {
      startY: nextY + 3,
      theme: "striped",
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: 255,
        fontSize: 7.5,
      },
      bodyStyles: {
        fontSize: 7.2,
        textColor: [30, 41, 59],
        cellPadding: 2,
        valign: "top",
      },
      columnStyles: {
        0: { cellWidth: 9 },
        1: { cellWidth: 28 },
        2: { cellWidth: 26 },
        3: { cellWidth: 20 },
        4: { cellWidth: 24 },
        5: { cellWidth: 34 },
        6: { cellWidth: 34 },
        7: { cellWidth: 22 },
        8: { cellWidth: 36 },
        9: { cellWidth: 36 },
      },
      head: [
        [
          "#",
          "Student & Age",
          "Contact",
          "Application",
          "Comm. Status",
          "Assessment",
          "Demo",
          "Outcome",
          "Cancellation & Re-Engagement",
          "Notes / Feedback",
        ],
      ],
      body:
        filteredStudents.length > 0
          ? filteredStudents.map((student, idx) => [
              String(idx + 1),
              `${student.student_name || "NA"} (Age: ${student.student_age || "NA"})`,
              student.contact_number,
              APPLICATION_META[student.application_status].label,
              COMMUNICATION_META[student.communication_status].label,
              formatAssessmentDetail(student),
              formatDemoDetail(student),
              student.is_confirmed
                ? `Confirm | ${OUTCOME_META[student.final_outcome].label}`
                : OUTCOME_META[student.final_outcome].label,
              formatCancellationDetail(student),
              formatNotesSummary(student),
            ])
          : [["-", "No students match the selected filters", "", "", "", "", "", "", "", ""]],
      margin: { left: 14, right: 14 },
    });

    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `read-crm-report-${statusFilter}-${dateStamp}.pdf`;
    doc.save(filename);
    setExportStatusMsg(`Downloaded PDF: ${filename}`);
  };

  const handleDownloadCsv = () => {
    const headers = [
      "Student Name",
      "Age",
      "Contact Number",
      "Query Group Size",
      "Application Status",
      "Confirm Status",
      "Remarks",
      "Communication Status",
      "Communication Notes",
      "Assessment Status",
      "Assessment Teacher",
      "Assessed Level",
      "Assessment Feedback",
      "Demo Status",
      "Demo Teacher",
      "Demo Requested At",
      "Demo Scheduled At",
      "Post-Demo Feedback",
      "Final Outcome",
      "Cancellation Reason",
      "Custom Cancellation Reason",
      "Re-Engagement Pathway",
      "Future Joiner Condition",
      "Cancelled At",
      "Query Created At",
    ];

    const rows = filteredStudents.map((s) => {
      const parentQuery = queryMap.get(s.query_id);
      return [
        s.student_name || "NA",
        s.student_age || "NA",
        s.contact_number,
        parentQuery?.student_count ?? "",
        APPLICATION_META[s.application_status].label,
        s.is_confirmed ? "Confirmed" : "No",
        s.remarks ?? "",
        COMMUNICATION_META[s.communication_status].label,
        formatCommunicationNotes(s),
        ASSESSMENT_META[s.assessment_status].label,
        s.assessment_teacher_name ?? "",
        s.assessment_enrolled_level ?? "",
        s.assessment_feedback ?? "",
        DEMO_META[s.demo_status].label,
        s.demo_teacher_name ?? "",
        s.demo_requested_at ?? "",
        s.demo_scheduled_at ?? "",
        s.post_demo_feedback ?? "",
        OUTCOME_META[s.final_outcome].label,
        s.cancellation_reason ? CANCELLATION_REASON_LABELS[s.cancellation_reason] : "",
        s.cancellation_custom_reason ?? "",
        s.cancellation_pathway ? CANCELLATION_PATHWAY_LABELS[s.cancellation_pathway] : "",
        s.cancellation_pathway === "future_joiner"
          ? s.future_joiner_condition ?? ""
          : "",
        s.cancelled_at ?? "",
        s.created_at,
      ]
        .map(csvCell)
        .join(",");
    });

    const csvContent = `\uFEFF${[headers.map(csvCell).join(","), ...rows].join("\r\n")}`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `read-crm-report-${statusFilter}-${dateStamp}.csv`;
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportStatusMsg(`Downloaded CSV: ${filename}`);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Link
              href="/queries"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Queries
            </Link>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Reports &amp; Export
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            Filter students by status, review cancellation reasons, and download formatted PDF or CSV reports.
          </p>
        </div>

        {/* Desktop & Mobile Prominent Export Controls */}
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 active:scale-[0.99]"
          >
            <FileDown className="h-4 w-4" />
            Download PDF Report
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 active:scale-[0.99]"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Export CSV
          </button>
        </div>
      </div>

      {exportStatusMsg && (
        <div
          role="status"
          className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 sm:text-sm"
        >
          <span className="flex items-center gap-2">
            <Download className="h-4 w-4 shrink-0" />
            {exportStatusMsg}
          </span>
          <button
            type="button"
            onClick={() => setExportStatusMsg(null)}
            className="text-xs font-semibold text-emerald-700 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Panel */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-slate-900">Report Filters</h2>
          </div>
          {(statusFilter !== "all" || search || fromDate || toDate) && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>

        {/* Quick Status Filter Chips (horizontally scrollable on mobile) */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {QUICK_STATUS_CHIPS.map((chip) => {
            const active = statusFilter === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => setStatusFilter(chip.value)}
                className={`min-h-[40px] shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? chip.value === "confirm"
                      ? "bg-blue-600 text-white shadow-xs"
                      : "bg-slate-900 text-white shadow-xs"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Complete Status Dropdown */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Filter by Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ReportStatusFilter)}
              className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base font-medium text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none sm:text-sm"
            >
              {REPORT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Search */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Search Name, Phone, Teacher or Reason
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="e.g. +971, High Fees, Ali..."
                className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none sm:text-sm"
              />
            </div>
          </div>

          {/* Date From */}
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-600">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Created From
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>

          {/* Date To */}
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-600">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Created To
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>
        </div>
      </section>

      {/* Live Summary Report Cards */}
      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium text-slate-500">Matching Students</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{summary.total}</p>
          <p className="text-[11px] text-blue-700 font-medium">
            {summary.confirmed} confirmed
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium text-emerald-800">Applied / Not Applied</p>
          <p className="mt-1 text-xl font-bold text-emerald-700">
            {summary.applied}{" "}
            <span className="text-sm font-semibold text-amber-700">
              / {summary.notApplied}
            </span>
          </p>
          <p className="text-[11px] text-emerald-700/80">Application split</p>
        </div>

        <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium text-sky-800">Comm. In Progress</p>
          <p className="mt-1 text-2xl font-bold text-sky-700">{summary.commInProgress}</p>
          <p className="text-[11px] text-sky-700/80">Active follow-up</p>
        </div>

        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium text-indigo-800">Assessments</p>
          <p className="mt-1 text-xl font-bold text-indigo-700">
            {summary.assessmentsActive}{" "}
            <span className="text-sm font-semibold text-emerald-700">
              / {summary.assessmentsDone} done
            </span>
          </p>
          <p className="text-[11px] text-indigo-700/80">Pending &amp; Scheduled</p>
        </div>

        <div className="rounded-2xl border border-violet-200 bg-violet-50/50 p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium text-violet-800">Demos</p>
          <p className="mt-1 text-xl font-bold text-violet-700">
            {summary.demosActive}{" "}
            <span className="text-sm font-semibold text-emerald-700">
              / {summary.demosDone} done
            </span>
          </p>
          <p className="text-[11px] text-violet-700/80">Requested &amp; Scheduled</p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium text-slate-700">Enrolled / Cancelled</p>
          <p className="mt-1 text-xl font-bold text-emerald-700">
            {summary.enrolled}{" "}
            <span className="text-sm font-semibold text-rose-600">
              / {summary.cancelled} canc.
            </span>
          </p>
          <p className="text-[11px] text-slate-500">
            {summary.notEnrolled} not enrolled
          </p>
        </div>
      </section>

      {/* Cancellation Reasons Breakdown */}
      {summary.cancellationBreakdown.length > 0 && (
        <section className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-rose-600" />
              <h2 className="text-sm font-semibold text-rose-900">
                Cancellation Reasons Breakdown ({summary.cancelled} cancelled)
              </h2>
            </div>
            <span className="text-xs font-medium text-rose-700">
              Included in PDF &amp; CSV exports
            </span>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {summary.cancellationBreakdown.map((item) => (
              <div
                key={item.reason}
                className="flex items-center justify-between rounded-xl border border-rose-200/80 bg-white px-3.5 py-2.5"
              >
                <span className="text-xs font-semibold text-slate-800">
                  {item.reason}
                </span>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800">
                  {item.count} ({item.percent}%)
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 border-t border-rose-200/70 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-rose-900">
                Re-engagement Pathways
              </p>
              {summary.unassignedPathways > 0 && (
                <span className="text-[11px] font-medium text-rose-700">
                  {summary.unassignedPathways} unassigned
                </span>
              )}
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {summary.pathwayBreakdown.map((item) => (
                <div
                  key={item.value}
                  className="flex items-center justify-between rounded-xl border border-rose-200/80 bg-white px-3.5 py-2.5"
                >
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${item.badgeClass}`}
                  >
                    {item.label}
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    {item.count} ({item.percent}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Level-Wise Confirmed Breakdown (Levels 1 to 14) */}
      {summary.levelBreakdown.confirmedTotal > 0 && (
        <section className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-blue-950">
                Level-Wise Confirmed Enrollment (Levels 1–14)
              </h2>
            </div>
            <span className="text-xs font-medium text-blue-700">
              {summary.levelBreakdown.assignedTotal} placed ·{" "}
              {summary.levelBreakdown.unassignedConfirmedCount} awaiting level
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
            {summary.levelBreakdown.levels.map((item) => {
              const hasStudents = item.count > 0;
              return (
                <div
                  key={item.level}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
                    hasStudents
                      ? "border-blue-200 bg-white text-blue-950"
                      : "border-blue-100/80 bg-white/60 text-slate-400"
                  }`}
                >
                  <span className="text-xs font-semibold">{item.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      hasStudents
                        ? "bg-blue-100 text-blue-800"
                        : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    {item.count}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Report Preview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Report Preview ({filteredStudents.length} students)
          </h2>
          <span className="text-xs text-slate-500">
            Showing details included in export
          </span>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
            <p className="text-sm font-semibold text-slate-700">
              No student records match your current report filter
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try changing the status filter or clearing the date/search filters.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards */}
            <div className="space-y-3.5 md:hidden">
              {filteredStudents.map((student) => (
                <article
                  key={student.id}
                  className="rounded-2xl border-2 border-slate-300/85 bg-white p-4 shadow-sm ring-1 ring-slate-900/[0.03] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-base font-bold text-slate-900">
                          {student.student_name || "NA"}
                        </h3>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          Age: {student.student_age || "NA"}
                        </span>
                      </div>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <Phone className="h-3.5 w-3.5" />
                        {student.contact_number}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${OUTCOME_META[student.final_outcome].badgeClass}`}
                    >
                      {OUTCOME_META[student.final_outcome].label}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${APPLICATION_META[student.application_status].badgeClass}`}
                    >
                      {APPLICATION_META[student.application_status].label}
                    </span>
                    {student.is_confirmed && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${CONFIRM_META.badgeClass}`}
                      >
                        <BadgeCheck className="h-3 w-3" />
                        {CONFIRM_META.confirmedLabel}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${COMMUNICATION_META[student.communication_status].badgeClass}`}
                    >
                      {COMMUNICATION_META[student.communication_status].label}
                    </span>
                    {student.assessment_status !== "none" && (
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${ASSESSMENT_META[student.assessment_status].badgeClass}`}
                      >
                        {ASSESSMENT_META[student.assessment_status].label}
                      </span>
                    )}
                    {student.demo_status !== "none" && (
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${DEMO_META[student.demo_status].badgeClass}`}
                      >
                        {DEMO_META[student.demo_status].label}
                      </span>
                    )}
                    {student.final_outcome === "cancelled" &&
                      student.cancellation_pathway && (
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            CANCELLATION_PATHWAY_META[
                              student.cancellation_pathway
                            ].badgeClass
                          }`}
                        >
                          {
                            CANCELLATION_PATHWAY_META[
                              student.cancellation_pathway
                            ].label
                          }
                        </span>
                      )}
                  </div>

                  <div className="space-y-1 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600">
                    {student.assessment_status !== "none" && (
                      <p>
                        <strong className="text-slate-700">Assessment:</strong>{" "}
                        {formatAssessmentDetail(student)}
                      </p>
                    )}
                    {student.demo_status !== "none" && (
                      <p>
                        <strong className="text-slate-700">Demo:</strong>{" "}
                        {formatDemoDetail(student)}
                      </p>
                    )}
                    {student.final_outcome === "cancelled" && (
                      <p className="whitespace-normal break-words text-rose-700">
                        <strong>Cancellation &amp; Pathway:</strong>{" "}
                        {formatCancellationDetail(student)}
                      </p>
                    )}
                    {formatNotesSummary(student) !== "—" && (
                      <p>
                        <strong className="text-slate-700">Notes:</strong>{" "}
                        {formatNotesSummary(student)}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-400">
                      Logged: {formatShortDate(student.created_at)}
                    </p>
                  </div>

                  <WhatsAppButton
                    phoneNumber={student.contact_number}
                    studentName={student.student_name}
                    className="w-full"
                    label="Chat on WhatsApp"
                  />
                </article>
              ))}
            </div>

            {/* Desktop Report Table */}
            <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs md:block">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <th className="px-3.5 py-3">Student &amp; Contact</th>
                      <th className="px-3.5 py-3">Application</th>
                      <th className="px-3.5 py-3">Communication</th>
                      <th className="px-3.5 py-3">Assessment</th>
                      <th className="px-3.5 py-3">Demo</th>
                      <th className="px-3.5 py-3">Outcome</th>
                      <th className="px-3.5 py-3">Cancellation &amp; Pathway</th>
                      <th className="px-3.5 py-3">Notes &amp; Feedback</th>
                      <th className="px-3.5 py-3">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((student) => (
                      <tr key={student.id} className="align-top hover:bg-slate-50/70">
                        <td className="px-3.5 py-3 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-semibold text-slate-900">
                              {student.student_name || "NA"}
                            </p>
                            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              Age: {student.student_age || "NA"}
                            </span>
                          </div>
                          <p className="font-medium text-emerald-700">
                            {student.contact_number}
                          </p>
                          <WhatsAppButton
                            phoneNumber={student.contact_number}
                            studentName={student.student_name}
                            compact
                          />
                        </td>
                        <td className="px-3.5 py-3">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${APPLICATION_META[student.application_status].badgeClass}`}
                          >
                            {APPLICATION_META[student.application_status].label}
                          </span>
                        </td>
                        <td className="px-3.5 py-3">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${COMMUNICATION_META[student.communication_status].badgeClass}`}
                          >
                            {COMMUNICATION_META[student.communication_status].label}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-slate-700">
                          {formatAssessmentDetail(student)}
                        </td>
                        <td className="px-3.5 py-3 text-slate-700">
                          {formatDemoDetail(student)}
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="flex flex-wrap gap-1">
                            {student.is_confirmed && (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${CONFIRM_META.badgeClass}`}
                              >
                                <BadgeCheck className="h-3 w-3" />
                                {CONFIRM_META.label}
                              </span>
                            )}
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${OUTCOME_META[student.final_outcome].badgeClass}`}
                            >
                              {OUTCOME_META[student.final_outcome].label}
                            </span>
                          </div>
                        </td>
                        <td className="max-w-[240px] px-3.5 py-3">
                          {student.final_outcome === "cancelled" ? (
                            <span className="whitespace-normal break-words font-medium text-rose-700">
                              {formatCancellationDetail(student)}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="max-w-[220px] px-3.5 py-3 text-slate-600">
                          {formatNotesSummary(student)}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3 text-slate-500">
                          {formatShortDate(student.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
