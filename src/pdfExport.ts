import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AiExecutiveReport } from './types';

export function exportExecutiveReportPdf(report: AiExecutiveReport) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  let y = 44;

  // Header Banner
  doc.setFillColor(11, 31, 58); // #0B1F3A Deep Civic Navy
  doc.rect(0, 0, pageWidth, 88, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('GrievanceIQ Executive Intelligence Report', margin, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(186, 230, 253); // subtle cyan tint
  doc.text(
    `Report ID: ${report.id}   |   Period: ${report.periodLabel}   |   Generated: ${new Date(
      report.createdAt
    ).toLocaleDateString()}`,
    margin,
    56
  );
  doc.text(`Prepared for Authority Review by ${report.generatedBy}`, margin, 72);

  y = 112;

  // Executive Summary
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Executive Summary', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(report.executiveSummary, pageWidth - margin * 2);
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 14 + 16;

  // Statistics Table
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('2. Operational Complaint Statistics', margin, y);
  y += 8;

  const s = report.complaintStatisticsSummary;
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    headStyles: { fillColor: [11, 31, 58], textColor: [255, 255, 255], fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
    head: [['Total Complaints', 'Resolved', 'Pending', 'Repeated / Clustered', 'High Priority', 'Avg Resolution']],
    body: [
      [
        String(s.totalComplaints),
        String(s.resolvedComplaints),
        String(s.pendingComplaints),
        String(s.repeatedComplaints),
        String(s.highPriorityComplaints),
        `${s.avgResolutionHours} hrs`,
      ],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 22;

  // Recurring Patterns & Root-Cause Hypotheses
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('3. Recurring Patterns & AI Root-Cause Hypotheses', margin, y);
  y += 6;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Note: AI-generated root causes are framed as testable hypotheses requiring field verification.', margin, y + 10);
  y += 18;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    headStyles: { fillColor: [14, 116, 144], textColor: [255, 255, 255], fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    head: [['Cluster', 'Root-Cause Hypothesis (Unconfirmed)', 'Confidence', 'Review Status']],
    body: report.rootCauseHypotheses.map((h) => [
      h.clusterTitle,
      h.hypothesis,
      `${h.confidenceScore}%`,
      h.reviewStatus,
    ]),
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 22;

  // Preventive Recommendations
  if (y > 680) {
    doc.addPage();
    y = 48;
  }
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('4. Preventive Action Recommendations', margin, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    headStyles: { fillColor: [11, 31, 58], textColor: [255, 255, 255], fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    head: [['Priority', 'Department', 'Recommended Preventive Action', 'Expected Impact']],
    body: report.preventiveRecommendations.map((r) => [
      r.priority,
      r.department,
      r.recommendation,
      r.expectedImpact,
    ]),
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 22;

  // Department Performance
  if (y > 680) {
    doc.addPage();
    y = 48;
  }
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('5. Department-Wise Performance & Recurrence Verification', margin, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    headStyles: { fillColor: [11, 31, 58], textColor: [255, 255, 255], fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    head: [['Department', 'Completion', 'Post-Action Recurrence', 'Assessment']],
    body: report.departmentPerformance.map((d) => [
      d.department,
      d.completionRate,
      d.recurrenceCheck,
      d.assessment,
    ]),
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 22;

  if (y > 720) {
    doc.addPage();
    y = 48;
  }
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('6. Historical Comparison', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  const histLines = doc.splitTextToSize(report.historicalComparison, pageWidth - margin * 2);
  doc.text(histLines, margin, y);

  doc.save(`GrievanceIQ_${report.id}.pdf`);
}
