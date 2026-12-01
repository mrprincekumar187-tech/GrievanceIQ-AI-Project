import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileUp,
  RefreshCw,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import type { AuthUser, ComplaintCategory, ComplaintRecord } from '../types';
import { PriorityLabel, StatusLabel } from './StatusText';

const CATEGORIES: ComplaintCategory[] = [
  'Water supply',
  'Electricity',
  'Road maintenance',
  'Waste management',
  'Public transport',
  'Educational facilities',
];

const LOCATIONS = [
  'Sector A',
  'Sector B',
  'Sector C',
  'Sector D',
  'Market Ward 4',
  'Central Transit Hub',
  'Other Location',
];

interface CitizenPortalProps {
  user: AuthUser;
  activeTab: 'submit' | 'my-complaints';
  onTabChange: (tab: 'submit' | 'my-complaints') => void;
}

export function CitizenPortal({ user, activeTab, onTabChange }: CitizenPortalProps) {
  const [category, setCategory] = useState<ComplaintCategory>('Water supply');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationChoice, setLocationChoice] = useState(user.sector || 'Sector A');
  const [customLocation, setCustomLocation] = useState('');
  const [files, setFiles] = useState<File[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    complaint: ComplaintRecord;
    aiWarning: string | null;
  } | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedComplaint, setSelectedComplaint] = useState<ComplaintRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  async function loadMyComplaints() {
    setLoadingList(true);
    setListError(null);
    try {
      const res = await api.getComplaints({
        status: statusFilter,
        search: searchQuery,
      });
      setComplaints(res.complaints);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Unable to load complaints.');
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    if (activeTab === 'my-complaints') {
      loadMyComplaints();
    }
  }, [activeTab, statusFilter]);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (!e.target.files) return;
    const incoming = Array.from(e.target.files);
    setFiles((prev) => [...prev, ...incoming].slice(0, 3));
    e.target.value = '';
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    const resolvedLocation = locationChoice === 'Other Location' ? customLocation.trim() : locationChoice;
    if (!resolvedLocation) {
      setSubmitError('Please specify the affected location.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('description', description.trim());
      fd.append('userCategory', category);
      fd.append('location', resolvedLocation);
      for (const f of files) {
        fd.append('documents', f);
      }

      const res = await api.submitComplaint(fd);
      setReceipt({ complaint: res.complaint, aiWarning: res.aiWarning });
      setTitle('');
      setDescription('');
      setFiles([]);
      setCustomLocation('');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetryAi(complaintId: string) {
    setRetryingId(complaintId);
    try {
      const res = await api.retryComplaintAnalysis(complaintId);
      if (receipt && receipt.complaint.id === complaintId) {
        setReceipt({ complaint: res.complaint, aiWarning: null });
      }
      if (selectedComplaint && selectedComplaint.id === complaintId) {
        setSelectedComplaint(res.complaint);
      }
      setComplaints((prev) => prev.map((c) => (c.id === complaintId ? res.complaint : c)));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI analysis retry failed.';
      if (receipt && receipt.complaint.id === complaintId) {
        setReceipt({ ...receipt, aiWarning: msg });
      }
      if (selectedComplaint && selectedComplaint.id === complaintId) {
        setSelectedComplaint({ ...selectedComplaint, aiErrorMessage: msg });
      }
    } finally {
      setRetryingId(null);
    }
  }

  async function openDetail(id: string) {
    setDetailLoading(true);
    try {
      const res = await api.getComplaintDetail(id);
      setSelectedComplaint(res.complaint);
    } catch {
      const fallback = complaints.find((c) => c.id === id) || null;
      setSelectedComplaint(fallback);
    } finally {
      setDetailLoading(false);
    }
  }

  if (activeTab === 'submit') {
    return (
      <div className="max-w-4xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0B1F3A] tracking-tight">
              Register Civic Grievance
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Submit your complaint with location and evidence. GrievanceIQ checks for related patterns and assigns a
              unique tracking ID.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onTabChange('my-complaints')}
            className="px-4 py-2 text-xs font-medium text-[#0B1F3A] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            View My Previous Complaints
          </button>
        </div>

        {receipt && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-2.5 text-emerald-700">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-[#0B1F3A]">Complaint Registered Successfully</p>
                  <p className="text-xs text-slate-500">
                    Unique Tracking ID:{' '}
                    <span className="font-mono font-semibold text-[#0B1F3A]">{receipt.complaint.id}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onTabChange('my-complaints')}
                className="text-xs font-medium text-[#0E7490] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Track in My Complaints
              </button>
            </div>

            {receipt.aiWarning ? (
              <div className="p-4 rounded-lg border border-red-200 bg-red-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">AI Analysis Unavailable</p>
                    <p className="mt-0.5">{receipt.aiWarning}</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={retryingId === receipt.complaint.id}
                  onClick={() => handleRetryAi(receipt.complaint.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-red-300 text-red-800 hover:bg-red-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${retryingId === receipt.complaint.id ? 'animate-spin' : ''}`} />
                  {retryingId === receipt.complaint.id ? 'Retrying...' : 'Retry AI Analysis'}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <p className="text-slate-500 mb-1">AI Classified Category</p>
                    <p className="font-medium text-[#0B1F3A]">
                      {receipt.complaint.aiCategory || receipt.complaint.userCategory}
                      {receipt.complaint.aiConfidence ? ` (${receipt.complaint.aiConfidence}% confidence)` : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 mb-1">Assigned Priority</p>
                    <PriorityLabel priority={receipt.complaint.aiPriority} />
                  </div>
                  <div>
                    <p className="text-slate-500 mb-1">Pattern Linkage</p>
                    <p className="font-medium text-[#0E7490]">
                      {receipt.complaint.clusterTitle
                        ? `Linked to ${receipt.complaint.clusterTitle}`
                        : 'Standalone filing'}
                    </p>
                  </div>
                </div>

                {receipt.complaint.aiConnectionNote && (
                  <div className="pt-3 border-t border-slate-100 text-xs text-slate-600">
                    <span className="font-semibold text-[#0B1F3A]">AI Pattern Assessment: </span>
                    {receipt.complaint.aiConnectionNote}
                  </div>
                )}

                {receipt.complaint.similarMatches && receipt.complaint.similarMatches.length > 0 && (
                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-xs font-semibold text-[#0B1F3A] mb-2">
                      Semantically Similar Complaints Detected ({receipt.complaint.similarMatches.length})
                    </p>
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                      {receipt.complaint.similarMatches.map((m) => (
                        <div key={m.complaintId} className="p-3 flex items-center justify-between gap-4 text-xs">
                          <div className="min-w-0">
                            <p className="font-medium text-[#0B1F3A] truncate">{m.title}</p>
                            <p className="text-slate-500 mt-0.5">
                              <span className="font-mono">{m.complaintId}</span>
                              <span aria-hidden="true"> · </span>
                              <span>{m.location}</span>
                              <span aria-hidden="true"> · </span>
                              <span>{m.category}</span>
                              {m.isDemo && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span className="font-medium text-slate-600">DEMO DATA</span>
                                </>
                              )}
                            </p>
                          </div>
                          <span className="font-mono font-semibold text-[#0E7490] whitespace-nowrap shrink-0 tabular-nums">
                            {Math.round(m.similarityScore * 100)}% match
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          {submitError && (
            <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">{submitError}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Complaint Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-cyan-600"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Affected Location</label>
              <select
                value={locationChoice}
                onChange={(e) => setLocationChoice(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-cyan-600"
              >
                {LOCATIONS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {locationChoice === 'Other Location' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Specify Sector / Ward / Street</label>
              <input
                type="text"
                required
                value={customLocation}
                onChange={(e) => setCustomLocation(e.target.value)}
                placeholder="e.g. Sector E, Oak Avenue"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Complaint Title</label>
            <input
              type="text"
              required
              minLength={5}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Water supply has been disrupted in Sector A since morning"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Detailed Description</label>
            <textarea
              required
              minLength={15}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe duration, severity, affected block or landmark, and any recurring pattern you noticed..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Supporting Documents <span className="text-slate-400">(optional, up to 3 files: PNG, JPG, PDF, TXT, DOCX)</span>
            </label>
            <label className="flex items-center justify-center gap-2 border border-dashed border-slate-300 rounded-lg p-5 text-xs text-slate-600 hover:border-cyan-600 hover:bg-slate-50 transition-colors cursor-pointer">
              <FileUp className="w-4 h-4 text-[#0E7490]" />
              <span>Select supporting photos or documents (max 10MB each)</span>
              <input
                type="file"
                multiple
                accept=".png,.jpg,.jpeg,.pdf,.txt,.doc,.docx"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {files.length > 0 && (
              <ul className="mt-3 divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {files.map((f, idx) => (
                  <li key={`${f.name}-${idx}`} className="px-3.5 py-2 flex items-center justify-between text-xs">
                    <span className="text-slate-700 truncate">
                      {f.name} <span className="text-slate-400">({Math.round(f.size / 1024)} KB)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                      aria-label="Remove file"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Submitting & Running AI Analysis...' : 'Submit Grievance'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A] tracking-tight">My Filed Grievances</h1>
          <p className="text-sm text-slate-600 mt-1">
            Track resolution status, inspect AI classification, and download attached evidence.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onTabChange('submit')}
          className="px-4 py-2 text-xs font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          Submit New Grievance
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') loadMyComplaints();
            }}
            placeholder="Search by complaint ID, title, or location..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {['All', 'Submitted', 'Under Review', 'In Progress', 'Resolved'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === st ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={loadMyComplaints}
            className="px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            Search
          </button>
        </div>
      </div>

      {listError && (
        <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800">{listError}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={`${selectedComplaint ? 'lg:col-span-7' : 'lg:col-span-12'} bg-white border border-slate-200 rounded-xl overflow-hidden`}>
          {loadingList ? (
            <div className="p-8 text-sm text-slate-500">Loading your complaints...</div>
          ) : complaints.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-medium text-[#0B1F3A]">No grievances found under this filter</p>
              <p className="text-xs text-slate-500">
                Submit your first civic complaint to receive an AI triage summary and tracking ID.
              </p>
              <button
                type="button"
                onClick={() => onTabChange('submit')}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0B1F3A] rounded-lg cursor-pointer"
              >
                File First Complaint
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Title & Category</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Filed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {complaints.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => openDetail(c.id)}
                      className={`hover:bg-slate-50 transition-colors cursor-pointer ${
                        selectedComplaint?.id === c.id ? 'bg-cyan-50/40' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono text-xs font-medium text-[#0B1F3A] whitespace-nowrap">
                        {c.id}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0B1F3A] line-clamp-1">{c.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {c.aiCategory || c.userCategory}
                          {c.clusterTitle && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="text-[#0E7490]">Linked Cluster</span>
                            </>
                          )}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{c.location}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <PriorityLabel priority={c.aiPriority} />
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusLabel status={c.status} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {selectedComplaint && (
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <p className="font-mono text-xs font-semibold text-[#0E7490]">{selectedComplaint.id}</p>
                <h2 className="font-display text-base font-bold text-[#0B1F3A] mt-1">
                  {selectedComplaint.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedComplaint(null)}
                className="text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>

            {detailLoading ? (
              <p className="text-xs text-slate-500">Loading semantic intelligence details...</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <StatusLabel status={selectedComplaint.status} />
                  <span aria-hidden="true">·</span>
                  <PriorityLabel priority={selectedComplaint.aiPriority} />
                  <span aria-hidden="true">·</span>
                  <span>{selectedComplaint.location}</span>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">{selectedComplaint.description}</p>

                {selectedComplaint.aiStatus === 'error' && (
                  <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 space-y-2">
                    <p className="text-xs font-semibold text-red-800">AI Analysis Unavailable</p>
                    <p className="text-xs text-red-700">
                      {selectedComplaint.aiErrorMessage || 'Could not reach AI classification service.'}
                    </p>
                    <button
                      type="button"
                      disabled={retryingId === selectedComplaint.id}
                      onClick={() => handleRetryAi(selectedComplaint.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-red-300 text-red-800 rounded-md cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${retryingId === selectedComplaint.id ? 'animate-spin' : ''}`}
                      />
                      Retry AI Analysis
                    </button>
                  </div>
                )}

                {selectedComplaint.aiSummary && (
                  <div className="pt-3 border-t border-slate-100 text-xs space-y-1.5">
                    <p className="font-semibold text-[#0B1F3A]">AI Triage Summary</p>
                    <p className="text-slate-600">{selectedComplaint.aiSummary}</p>
                    {selectedComplaint.aiConnectionNote && (
                      <p className="text-slate-500">{selectedComplaint.aiConnectionNote}</p>
                    )}
                  </div>
                )}

                {selectedComplaint.attachments.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <p className="text-xs font-semibold text-[#0B1F3A]">Supporting Documents</p>
                    {selectedComplaint.attachments.map((att) => (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => api.downloadAttachment(att.id, att.originalName)}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                      >
                        <span className="truncate text-slate-700">{att.originalName}</span>
                        <Download className="w-3.5 h-3.5 text-[#0E7490] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
