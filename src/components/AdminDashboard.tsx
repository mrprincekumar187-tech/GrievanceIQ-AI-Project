import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from 'recharts';
import { RefreshCw, Search } from 'lucide-react';
import { api } from '../api';
import type { ComplaintRecord, ComplaintStatus, DashboardAnalytics } from '../types';
import { PriorityLabel, StatusLabel } from './StatusText';

const STATUS_OPTIONS: ComplaintStatus[] = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Reopened'];

export function AdminDashboard() {
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const [aRes, cRes] = await Promise.all([
        api.getAnalytics(),
        api.getComplaints({ status: statusFilter, category: categoryFilter, search }),
      ]);
      setAnalytics(aRes.analytics);
      setComplaints(cRes.complaints);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, [statusFilter, categoryFilter]);

  async function handleStatusChange(id: string, nextStatus: ComplaintStatus) {
    setUpdatingId(id);
    try {
      const res = await api.updateComplaintStatus(id, nextStatus);
      setComplaints((prev) => prev.map((c) => (c.id === id ? res.complaint : c)));
      const aRes = await api.getAnalytics();
      setAnalytics(aRes.analytics);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update complaint status.');
    } finally {
      setUpdatingId(null);
    }
  }

  if (loading && !analytics) {
    return <div className="p-8 text-sm text-slate-500">Loading authority analytics dashboard...</div>;
  }

  if (error && !analytics) {
    return (
      <div className="p-6 bg-white border border-red-200 rounded-xl text-sm text-red-700">
        {error}
      </div>
    );
  }

  const s = analytics!.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A] tracking-tight">
            Authority Operations Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Real-time grievance volume, repeat-complaint concentration, location hotspots, and resolution velocity.
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#0B1F3A] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {/* 6 KPI Stat Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          { label: 'Total Complaints', value: s.totalComplaints, sub: 'All logged records' },
          { label: 'Resolved', value: s.resolvedComplaints, sub: `${Math.round((s.resolvedComplaints / Math.max(1, s.totalComplaints)) * 100)}% closure rate` },
          { label: 'Pending', value: s.pendingComplaints, sub: 'Active backlog' },
          { label: 'Repeated / Clustered', value: s.repeatedComplaints, sub: `${s.activeClusters} detected clusters`, accent: true },
          { label: 'High-Priority', value: s.highPriorityComplaints, sub: 'Urgent safety/utility' },
          { label: 'Avg Resolution', value: `${s.avgResolutionHours}h`, sub: `${s.verifiedActions} verified fixes` },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">{kpi.label}</p>
            <p
              className={`font-mono text-2xl font-semibold mt-1 tabular-nums ${
                kpi.accent ? 'text-[#0E7490]' : 'text-[#0B1F3A]'
              }`}
            >
              {kpi.value}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Interactive Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">
              Complaint Categories & Repeat Concentration
            </h2>
            <p className="text-xs text-slate-500">Total vs. repeated (clustered) vs. resolved filings per domain</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics!.categoryBreakdown} margin={{ top: 8, right: 12, left: -16, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#475569' }} interval={0} angle={-15} textAnchor="end" />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="total" name="Total" fill="#0B1F3A" radius={[3, 3, 0, 0]} />
                <Bar dataKey="repeated" name="Repeated" fill="#0891B2" radius={[3, 3, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#16A34A" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">
              Location-Based Complaint Hotspots
            </h2>
            <p className="text-xs text-slate-500">Geographic concentration across municipal sectors and wards</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics!.locationTrends} layout="vertical" margin={{ top: 8, right: 16, left: 20, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} allowDecimals={false} />
                <YAxis dataKey="location" type="category" tick={{ fontSize: 11, fill: '#475569' }} width={110} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="total" name="Total" fill="#0B1F3A" radius={[0, 3, 3, 0]} />
                <Bar dataKey="repeated" name="Clustered Repeat" fill="#0891B2" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">
              Complaint Recurrence & Resolution Trend
            </h2>
            <p className="text-xs text-slate-500">Weekly trajectory of new grievances vs. clustered repeat filings</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics!.recurrenceTrends} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="newComplaints" name="New Complaints" stroke="#0B1F3A" fill="#0B1F3A" fillOpacity={0.12} />
                <Area type="monotone" dataKey="repeatClustered" name="Repeat Clustered" stroke="#0891B2" fill="#0891B2" fillOpacity={0.22} />
                <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#16A34A" fill="#16A34A" fillOpacity={0.12} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">
              Root-Cause Cluster Distribution & AI Confidence
            </h2>
            <p className="text-xs text-slate-500">Active root-cause clusters and mean AI confidence score by domain</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics!.rootCauseDistribution} margin={{ top: 8, right: 12, left: -16, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="avgConfidence" name="Avg Confidence (%)" fill="#0E7490" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* All Complaints Operational Directory */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
              All Registered Grievances (PII Masked)
            </h2>
            <p className="text-xs text-slate-500">
              Update resolution status and monitor demo vs. live citizen records
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') loadDashboard();
                }}
                placeholder="Filter ID, title, sector..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">All Categories</option>
              <option value="Water supply">Water supply</option>
              <option value="Electricity">Electricity</option>
              <option value="Road maintenance">Road maintenance</option>
              <option value="Waste management">Waste management</option>
              <option value="Public transport">Public transport</option>
              <option value="Educational facilities">Educational facilities</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">All Statuses</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Complaint ID</th>
                <th className="py-3 px-4">Grievance & Origin</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Cluster Linkage</th>
                <th className="py-3 px-4">Status Control</th>
                <th className="py-3 px-4 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {complaints.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs font-medium text-[#0B1F3A] whitespace-nowrap">
                    <div>{c.id}</div>
                    {c.isDemo && <div className="text-[10px] font-sans text-slate-400 mt-0.5">DEMO DATA</div>}
                  </td>
                  <td className="py-3 px-4 max-w-sm">
                    <p className="font-medium text-[#0B1F3A] truncate">{c.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      <span>{c.aiCategory || c.userCategory}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{c.reporterEmailMasked || 'Protected'}</span>
                    </p>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{c.location}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <PriorityLabel priority={c.aiPriority} />
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {c.clusterTitle ? (
                      <span className="text-[#0E7490] font-medium line-clamp-1">{c.clusterTitle}</span>
                    ) : (
                      <span className="text-slate-400">Unclustered</span>
                    )}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <select
                        disabled={updatingId === c.id}
                        value={c.status}
                        onChange={(e) => handleStatusChange(c.id, e.target.value as ComplaintStatus)}
                        className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white text-[#0B1F3A]"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <StatusLabel status={c.status} />
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {new Date(c.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
