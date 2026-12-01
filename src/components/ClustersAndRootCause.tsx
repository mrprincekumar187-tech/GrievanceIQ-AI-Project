import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  GitMerge,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { api } from '../api';
import type { ClusterRecord, ReviewStatus } from '../types';
import { PriorityLabel, StatusLabel } from './StatusText';

interface ClustersAndRootCauseProps {
  mode: 'clusters' | 'root-cause';
  onCreateActionFromCluster: (cluster: ClusterRecord) => void;
}

export function ClustersAndRootCause({ mode, onCreateActionFromCluster }: ClustersAndRootCauseProps) {
  const [clusters, setClusters] = useState<ClusterRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [reanalyzingId, setReanalyzingId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [expandedClusterId, setExpandedClusterId] = useState<string | null>('CLU-2026-01');
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);

  async function loadClusters() {
    setLoading(true);
    try {
      const res = await api.getClusters();
      setClusters(res.clusters);
      if (res.clusters.length > 0 && !selectedClusterId) {
        setSelectedClusterId(res.clusters[0].id);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to load complaint clusters.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadClusters();
  }, []);

  async function handleRunScan() {
    setScanning(true);
    setAiError(null);
    setScanNotice(null);
    try {
      const res = await api.scanClusters();
      setClusters(res.clusters);
      setScanNotice(
        res.clustersCreated > 0
          ? `AI Clustering Scan detected ${res.clustersCreated} new recurring complaint cluster(s).`
          : 'AI Clustering Scan complete. All unclustered complaints were checked; no new recurring groups exceeded similarity threshold.'
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI clustering scan failed.');
    } finally {
      setScanning(false);
    }
  }

  async function handleReanalyze(clusterId: string) {
    setReanalyzingId(clusterId);
    setAiError(null);
    try {
      const res = await api.reanalyzeCluster(clusterId);
      setClusters((prev) => prev.map((c) => (c.id === clusterId ? res.cluster : c)));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI root-cause analysis failed.');
    } finally {
      setReanalyzingId(null);
    }
  }

  async function handleReview(clusterId: string, reviewStatus: ReviewStatus) {
    setReviewingId(clusterId);
    setAiError(null);
    try {
      const res = await api.reviewCluster(clusterId, reviewStatus);
      setClusters((prev) => prev.map((c) => (c.id === clusterId ? res.cluster : c)));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to update review status.');
    } finally {
      setReviewingId(null);
    }
  }

  const activeCluster = clusters.find((c) => c.id === selectedClusterId) || clusters[0] || null;

  if (mode === 'clusters') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0B1F3A] tracking-tight">
              Repeat-Complaint Detection
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Semantically grouped citizen grievances sharing underlying operational or geographic causes.
            </p>
          </div>
          <button
            type="button"
            disabled={scanning}
            onClick={handleRunScan}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GitMerge className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
            {scanning ? 'Scanning Embeddings...' : 'Run AI Clustering Scan'}
          </button>
        </div>

        {aiError && (
          <div className="p-4 rounded-xl border border-red-200 bg-red-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">AI Service Error</p>
                <p className="mt-0.5">{aiError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRunScan}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-red-300 text-red-800 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry AI Scan
            </button>
          </div>
        )}

        {scanNotice && (
          <div className="p-3.5 rounded-xl border border-cyan-200 bg-cyan-50 text-xs text-cyan-900">
            {scanNotice}
          </div>
        )}

        {loading ? (
          <div className="p-8 bg-white border border-slate-200 rounded-xl text-sm text-slate-500">
            Loading detected clusters...
          </div>
        ) : (
          <div className="space-y-4">
            {clusters.map((cluster) => {
              const isExpanded = expandedClusterId === cluster.id;
              return (
                <div key={cluster.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div
                    onClick={() => setExpandedClusterId(isExpanded ? null : cluster.id)}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors cursor-pointer"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-[#0E7490]">{cluster.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{cluster.commonCategory}</span>
                        <span aria-hidden="true">·</span>
                        <span>{cluster.affectedLocation}</span>
                        {cluster.isDemo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-slate-600">DEMO DATA</span>
                          </>
                        )}
                      </div>
                      <h2 className="font-display text-base font-semibold text-[#0B1F3A]">{cluster.title}</h2>
                      <p className="text-xs text-slate-600">{cluster.identifiedProblem}</p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 lg:gap-6 shrink-0 text-xs border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                      <div>
                        <p className="text-slate-400">Related</p>
                        <p className="font-mono font-semibold text-[#0B1F3A] tabular-nums mt-0.5">
                          {cluster.complaintCount} complaints
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">First Reported</p>
                        <p className="font-mono text-slate-700 tabular-nums mt-0.5">
                          {new Date(cluster.firstReportedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Most Recent</p>
                        <p className="font-mono text-slate-700 tabular-nums mt-0.5">
                          {new Date(cluster.mostRecentReportedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-slate-400">Trend</p>
                          <p
                            className={`inline-flex items-center gap-1 font-medium mt-0.5 ${
                              cluster.recurrenceTrend === 'Rising'
                                ? 'text-red-700'
                                : cluster.recurrenceTrend === 'Declining'
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                            }`}
                          >
                            <TrendingUp className="w-3 h-3" />
                            {cluster.recurrenceTrend}
                          </p>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </div>
                  </div>

                  {isExpanded && cluster.linkedComplaints && (
                    <div className="border-t border-slate-200 bg-slate-50/50 p-5 space-y-4">
                      <div className="text-xs text-slate-600">
                        <span className="font-semibold text-[#0B1F3A]">Why Complaints Are Connected: </span>
                        {cluster.connectionExplanation}
                      </div>

                      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                              <th className="py-2.5 px-3">ID</th>
                              <th className="py-2.5 px-3">Complaint Summary</th>
                              <th className="py-2.5 px-3">Priority</th>
                              <th className="py-2.5 px-3">Status</th>
                              <th className="py-2.5 px-3 text-right">Similarity</th>
                              <th className="py-2.5 px-3 text-right">Reported</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-xs">
                            {cluster.linkedComplaints.map((lc) => (
                              <tr key={lc.id}>
                                <td className="py-2.5 px-3 font-mono font-medium text-[#0B1F3A] whitespace-nowrap">
                                  {lc.id}
                                </td>
                                <td className="py-2.5 px-3">
                                  <p className="font-medium text-[#0B1F3A]">{lc.title}</p>
                                  <p className="text-slate-500 mt-0.5 line-clamp-1">{lc.description}</p>
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <PriorityLabel priority={lc.aiPriority} />
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <StatusLabel status={lc.status} />
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-[#0E7490] font-semibold tabular-nums whitespace-nowrap">
                                  {lc.similarityScore ? `${Math.round(lc.similarityScore * 100)}%` : 'Core'}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-slate-500 tabular-nums whitespace-nowrap">
                                  {new Date(lc.createdAt).toLocaleDateString()}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Dedicated AI Root-Cause Analysis Dashboard
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A] tracking-tight">
            AI Root-Cause Analysis Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Inspect explainable AI hypotheses, supporting complaint evidence, and approve investigation plans.
          </p>
        </div>
      </div>

      {aiError && (
        <div className="p-4 rounded-xl border border-red-200 bg-red-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">AI Service Unavailable</p>
              <p className="mt-0.5">{aiError}</p>
            </div>
          </div>
          {activeCluster && (
            <button
              type="button"
              onClick={() => handleReanalyze(activeCluster.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-red-300 text-red-800 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry Analysis
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="p-8 bg-white border border-slate-200 rounded-xl text-sm text-slate-500">
          Loading root-cause hypotheses...
        </div>
      ) : clusters.length === 0 ? (
        <div className="p-8 bg-white border border-slate-200 rounded-xl text-sm text-slate-500">
          No clusters available yet. Run an AI clustering scan first.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Cluster Selector List */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
            {clusters.map((cl) => (
              <button
                key={cl.id}
                type="button"
                onClick={() => setSelectedClusterId(cl.id)}
                className={`w-full text-left p-4 transition-colors cursor-pointer ${
                  activeCluster?.id === cl.id ? 'bg-cyan-50/60' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                  <span className="font-mono font-semibold text-[#0E7490]">{cl.id}</span>
                  <span className="font-mono tabular-nums">{cl.confidenceScore}% conf.</span>
                </div>
                <p className="text-sm font-semibold text-[#0B1F3A] line-clamp-1">{cl.title}</p>
                <div className="flex items-center justify-between gap-2 mt-2 text-xs">
                  <span className="text-slate-500">
                    {cl.affectedLocation} · {cl.complaintCount} cases
                  </span>
                  <StatusLabel status={cl.reviewStatus} />
                </div>
              </button>
            ))}
          </div>

          {/* Active Root-Cause Workspace */}
          {activeCluster && (
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                    <span className="font-mono font-semibold text-[#0E7490]">{activeCluster.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeCluster.commonCategory}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeCluster.affectedLocation}</span>
                    {activeCluster.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>DEMO DATA</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#0B1F3A]">{activeCluster.title}</h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={reanalyzingId === activeCluster.id}
                    onClick={() => handleReanalyze(activeCluster.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0B1F3A] border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Cpu className={`w-3.5 h-3.5 text-[#0E7490] ${reanalyzingId === activeCluster.id ? 'animate-spin' : ''}`} />
                    {reanalyzingId === activeCluster.id ? 'Re-Analyzing...' : 'Re-Analyze with Gemini'}
                  </button>
                </div>
              </div>

              {/* Epistemic Guardrail Notice */}
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-700">
                <AlertCircle className="w-4 h-4 text-[#0E7490] shrink-0 mt-0.5" />
                <span>
                  <strong>Explainable AI Policy:</strong> The root cause below is an AI-generated hypothesis derived
                  from complaint correlations. Treat it as an investigative lead until field inspection confirms it.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs border-b border-slate-100 pb-5">
                <div>
                  <p className="text-slate-500 mb-1">AI Confidence Level</p>
                  <div className="flex items-center gap-2.5">
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0E7490]"
                        style={{ width: `${activeCluster.confidenceScore}%` }}
                      />
                    </div>
                    <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                      {activeCluster.confidenceScore}%
                    </span>
                  </div>
                </div>
                <div>
                  <p className="text-slate-500 mb-1">Affected Users / Areas</p>
                  <p className="font-medium text-[#0B1F3A]">{activeCluster.affectedUsersEstimate}</p>
                </div>
                <div>
                  <p className="text-slate-500 mb-1">Authority Review Status</p>
                  <StatusLabel status={activeCluster.reviewStatus} />
                </div>
              </div>

              <div className="space-y-4 text-sm">
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Identified Problem
                  </h3>
                  <p className="text-[#0B1F3A] leading-relaxed">{activeCluster.identifiedProblem}</p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Possible Root Cause (Hypothesis)
                  </h3>
                  <p className="text-[#0B1F3A] leading-relaxed font-medium">{activeCluster.rootCauseHypothesis}</p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                    Supporting Complaint Evidence
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-5">
                    {activeCluster.supportingEvidence.map((ev, i) => (
                      <li key={i}>{ev}</li>
                    ))}
                  </ul>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                    <h3 className="text-xs font-semibold text-[#0B1F3A] mb-1">Recommended Field Investigation</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {activeCluster.recommendedInvestigation}
                    </p>
                  </div>
                  <div className="p-4 rounded-lg bg-cyan-50/50 border border-cyan-200">
                    <h3 className="text-xs font-semibold text-[#0B1F3A] mb-1">Suggested Preventive Action</h3>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {activeCluster.suggestedPreventiveAction}
                    </p>
                  </div>
                </div>
              </div>

              {/* Admin Approval & Preventive Action Dispatch */}
              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={reviewingId === activeCluster.id}
                    onClick={() => handleReview(activeCluster.id, 'Approved')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve Finding
                  </button>
                  <button
                    type="button"
                    disabled={reviewingId === activeCluster.id}
                    onClick={() => handleReview(activeCluster.id, 'Needs Revision')}
                    className="px-3.5 py-2 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Needs Revision
                  </button>
                  <button
                    type="button"
                    disabled={reviewingId === activeCluster.id}
                    onClick={() => handleReview(activeCluster.id, 'Rejected')}
                    className="px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Reject
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onCreateActionFromCluster(activeCluster)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Assign Preventive Action
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
