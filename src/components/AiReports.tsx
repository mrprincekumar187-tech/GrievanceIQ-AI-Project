import { useEffect, useState } from 'react';
import { AlertCircle, Download, FileText, RefreshCw, Sparkles } from 'lucide-react';
import { api } from '../api';
import { exportExecutiveReportPdf } from '../pdfExport';
import type { AiExecutiveReport } from '../types';

export function AiReports() {
  const [reports, setReports] = useState<AiExecutiveReport[]>([]);
  const [activeReport, setActiveReport] = useState<AiExecutiveReport | null>(null);
  const [periodLabel, setPeriodLabel] = useState('Q4 2026 Municipal Governance Audit');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getReports()
      .then((res) => {
        setReports(res.reports);
        if (res.reports.length > 0) setActiveReport(res.reports[0]);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load report archive.');
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    try {
      const res = await api.generateReport(periodLabel);
      setReports((prev) => [res.report, ...prev]);
      setActiveReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI report generation failed.');
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A] tracking-tight">
            AI Executive Reports & PDF Export
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Synthesize complaint statistics, recurring patterns, root-cause hypotheses, and department accountability
            into downloadable PDF briefings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={periodLabel}
            onChange={(e) => setPeriodLabel(e.target.value)}
            placeholder="Reporting period..."
            className="px-3.5 py-2 text-xs border border-slate-300 rounded-lg bg-white min-w-[230px]"
          />
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Synthesizing Report...' : 'Generate AI Report'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-red-200 bg-red-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">AI Report Generation Error</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-red-300 text-red-800 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry Generation
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-8 bg-white border border-slate-200 rounded-xl text-sm text-slate-500">
          Loading executive reports...
        </div>
      ) : reports.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <FileText className="w-8 h-8 text-[#0E7490] mx-auto" />
          <h2 className="font-display text-base font-semibold text-[#0B1F3A]">No Reports Generated Yet</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Click Generate AI Report above to compile live database statistics, Gemini root-cause insights, and
            departmental performance into an exportable PDF document.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Archive Sidebar */}
          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
            {reports.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setActiveReport(r)}
                className={`w-full text-left p-4 transition-colors cursor-pointer ${
                  activeReport?.id === r.id ? 'bg-cyan-50/60' : 'hover:bg-slate-50'
                }`}
              >
                <p className="font-mono text-xs font-semibold text-[#0E7490]">{r.id}</p>
                <p className="text-xs font-semibold text-[#0B1F3A] mt-1 line-clamp-2">{r.periodLabel}</p>
                <p className="font-mono text-[11px] text-slate-400 mt-1 tabular-nums">
                  {new Date(r.createdAt).toLocaleString()}
                </p>
              </button>
            ))}
          </div>

          {/* Active Report Document */}
          {activeReport && (
            <div className="lg:col-span-9 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <p className="font-mono text-xs text-[#0E7490] font-semibold">
                    {activeReport.id} · {activeReport.periodLabel}
                  </p>
                  <h2 className="font-display text-xl font-bold text-[#0B1F3A] mt-1">{activeReport.title}</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Prepared by {activeReport.generatedBy} · {new Date(activeReport.createdAt).toLocaleString()}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => exportExecutiveReportPdf(activeReport)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0E7490] hover:bg-[#0B5F75] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export PDF
                </button>
              </div>

              <div>
                <h3 className="font-display text-sm font-semibold text-[#0B1F3A] mb-2">1. Executive Summary</h3>
                <p className="text-sm text-slate-700 leading-relaxed">{activeReport.executiveSummary}</p>
              </div>

              <div>
                <h3 className="font-display text-sm font-semibold text-[#0B1F3A] mb-3">
                  2. Complaint Statistics Snapshot
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    { k: 'Total', v: activeReport.complaintStatisticsSummary.totalComplaints },
                    { k: 'Resolved', v: activeReport.complaintStatisticsSummary.resolvedComplaints },
                    { k: 'Pending', v: activeReport.complaintStatisticsSummary.pendingComplaints },
                    { k: 'Repeated', v: activeReport.complaintStatisticsSummary.repeatedComplaints },
                    { k: 'High Priority', v: activeReport.complaintStatisticsSummary.highPriorityComplaints },
                    { k: 'Avg Resolution', v: `${activeReport.complaintStatisticsSummary.avgResolutionHours}h` },
                  ].map((item) => (
                    <div key={item.k} className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                      <p className="text-[11px] text-slate-500">{item.k}</p>
                      <p className="font-mono text-base font-semibold text-[#0B1F3A] tabular-nums mt-0.5">{item.v}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm font-semibold text-[#0B1F3A] mb-2">
                  3. Recurring Patterns & Root-Cause Hypotheses
                </h3>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <th className="py-2.5 px-3">Cluster</th>
                        <th className="py-2.5 px-3">Root-Cause Hypothesis (Unconfirmed)</th>
                        <th className="py-2.5 px-3 text-right">Confidence</th>
                        <th className="py-2.5 px-3">Review</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeReport.rootCauseHypotheses.map((h, idx) => (
                        <tr key={idx}>
                          <td className="py-2.5 px-3 font-medium text-[#0B1F3A]">{h.clusterTitle}</td>
                          <td className="py-2.5 px-3 text-slate-600">{h.hypothesis}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">{h.confidenceScore}%</td>
                          <td className="py-2.5 px-3">{h.reviewStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm font-semibold text-[#0B1F3A] mb-2">
                  4. Preventive Recommendations
                </h3>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {activeReport.preventiveRecommendations.map((rec, idx) => (
                    <div key={idx} className="p-3.5 text-xs space-y-1">
                      <div className="flex items-center gap-2 text-slate-500">
                        <span className="font-semibold text-[#0E7490]">{rec.priority} Priority</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#0B1F3A]">{rec.department}</span>
                      </div>
                      <p className="text-slate-800 font-medium">{rec.recommendation}</p>
                      <p className="text-slate-500">Expected Impact: {rec.expectedImpact}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm font-semibold text-[#0B1F3A] mb-2">
                  5. Department-Wise Performance
                </h3>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <th className="py-2.5 px-3">Department</th>
                        <th className="py-2.5 px-3">Completion</th>
                        <th className="py-2.5 px-3">Recurrence Check</th>
                        <th className="py-2.5 px-3">Assessment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeReport.departmentPerformance.map((d, idx) => (
                        <tr key={idx}>
                          <td className="py-2.5 px-3 font-medium text-[#0B1F3A]">{d.department}</td>
                          <td className="py-2.5 px-3 font-mono tabular-nums">{d.completionRate}</td>
                          <td className="py-2.5 px-3">{d.recurrenceCheck}</td>
                          <td className="py-2.5 px-3 text-slate-600">{d.assessment}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200">
                <h3 className="font-display text-sm font-semibold text-[#0B1F3A] mb-1.5">
                  6. Historical Comparison
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">{activeReport.historicalComparison}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
