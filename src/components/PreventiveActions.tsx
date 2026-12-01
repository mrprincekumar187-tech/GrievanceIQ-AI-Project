import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Plus, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import type { ActionStatus, ClusterRecord, PreventiveActionRecord } from '../types';
import { StatusLabel } from './StatusText';

const DEPARTMENTS = [
  'Municipal Water Authority',
  'Power Distribution Wing',
  'Public Works & Roads',
  'Sanitation & Waste Management',
  'City Transit Authority',
  'Education Infrastructure Board',
];

const ACTION_STATUSES: ActionStatus[] = ['Assigned', 'In Progress', 'Implemented', 'Verified Resolved'];

interface PreventiveActionsProps {
  prefillCluster: ClusterRecord | null;
  onClearPrefill: () => void;
}

export function PreventiveActions({ prefillCluster, onClearPrefill }: PreventiveActionsProps) {
  const [actions, setActions] = useState<PreventiveActionRecord[]>([]);
  const [clusters, setClusters] = useState<ClusterRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(Boolean(prefillCluster));
  const [clusterId, setClusterId] = useState<string>(prefillCluster?.id || '');
  const [title, setTitle] = useState(
    prefillCluster ? `Preventive Action: ${prefillCluster.title}` : ''
  );
  const [description, setDescription] = useState(prefillCluster?.suggestedPreventiveAction || '');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [deadline, setDeadline] = useState('2026-12-15');
  const [creating, setCreating] = useState(false);

  const [editingAction, setEditingAction] = useState<PreventiveActionRecord | null>(null);
  const [editProgress, setEditProgress] = useState(0);
  const [editStatus, setEditStatus] = useState<ActionStatus>('Assigned');
  const [editNotes, setEditNotes] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    if (prefillCluster) {
      setShowCreate(true);
      setClusterId(prefillCluster.id);
      setTitle(`Preventive Fix: ${prefillCluster.title}`);
      setDescription(prefillCluster.suggestedPreventiveAction);
    }
  }, [prefillCluster]);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [aRes, cRes] = await Promise.all([api.getActions(), api.getClusters()]);
      setActions(aRes.actions);
      setClusters(cRes.clusters);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load preventive actions.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const res = await api.createAction({
        clusterId: clusterId || null,
        title,
        description,
        department,
        deadline,
      });
      setActions((prev) => [res.action, ...prev]);
      setShowCreate(false);
      setTitle('');
      setDescription('');
      setClusterId('');
      onClearPrefill();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create preventive action.');
    } finally {
      setCreating(false);
    }
  }

  function openEditor(action: PreventiveActionRecord) {
    setEditingAction(action);
    setEditProgress(action.progressPercent);
    setEditStatus(action.status);
    setEditNotes(action.verificationNotes || '');
  }

  async function handleSaveUpdate(e: FormEvent) {
    e.preventDefault();
    if (!editingAction) return;
    setSavingId(editingAction.id);
    setError(null);
    try {
      const res = await api.updateAction(editingAction.id, {
        progressPercent: editProgress,
        status: editStatus,
        verificationNotes: editNotes,
      });
      setActions((prev) => prev.map((a) => (a.id === editingAction.id ? res.action : a)));
      setEditingAction(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update preventive action.');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A] tracking-tight">
            Preventive Action Management
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Assign AI recommendations to responsible departments, track deadlines, verify resolution, and monitor
            post-action recurrence.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Assign Corrective Action
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800">{error}</div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
              Assign New Corrective & Preventive Action
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                onClearPrefill();
              }}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Linked Root-Cause Cluster</label>
              <select
                value={clusterId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setClusterId(nextId);
                  const found = clusters.find((c) => c.id === nextId);
                  if (found && !description) {
                    setDescription(found.suggestedPreventiveAction);
                  }
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Standalone Action (Optional)</option>
                {clusters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} — {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Responsible Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Target Deadline</label>
              <input
                type="date"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Action Title</label>
            <input
              type="text"
              required
              minLength={4}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Replace Sector A Main Valve V-14 & Install Pressure Telemetry"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Preventive Scope & Verification Criteria
            </label>
            <textarea
              required
              minLength={8}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Specify physical repair, systemic prevention safeguard, and verification checklist..."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2 text-xs font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              {creating ? 'Assigning...' : 'Dispatch Preventive Action'}
            </button>
          </div>
        </form>
      )}

      {editingAction && (
        <form onSubmit={handleSaveUpdate} className="bg-white border border-cyan-300 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <p className="font-mono text-xs font-semibold text-[#0E7490]">{editingAction.id}</p>
              <h2 className="font-display text-base font-semibold text-[#0B1F3A]">{editingAction.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => setEditingAction(null)}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Execution Status</label>
              <select
                value={editStatus}
                onChange={(e) => {
                  const next = e.target.value as ActionStatus;
                  setEditStatus(next);
                  if (next === 'Implemented' || next === 'Verified Resolved') {
                    setEditProgress(100);
                  }
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {ACTION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Completion Progress ({editProgress}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={editProgress}
                onChange={(e) => setEditProgress(Number(e.target.value))}
                className="w-full accent-[#0E7490] mt-2"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Field Verification & Recurrence Audit Notes
            </label>
            <textarea
              rows={2}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="Document inspection proof, repair completion evidence, and recurrence check..."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={savingId === editingAction.id}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {savingId === editingAction.id ? 'Saving...' : 'Save Progress & Verification'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="p-8 bg-white border border-slate-200 rounded-xl text-sm text-slate-500">
          Loading preventive actions...
        </div>
      ) : (
        <div className="space-y-4">
          {actions.map((action) => (
            <div key={action.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-[#0E7490]">{action.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[#0B1F3A]">{action.department}</span>
                    <span aria-hidden="true">·</span>
                    <span>Deadline: <span className="font-mono tabular-nums">{action.deadline}</span></span>
                    {action.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>DEMO DATA</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-display text-base font-semibold text-[#0B1F3A]">{action.title}</h2>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">{action.description}</p>
                  {action.clusterTitle && (
                    <p className="text-xs text-[#0E7490] pt-1">
                      Linked Cluster: {action.clusterTitle}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <StatusLabel status={action.status} />
                  <button
                    type="button"
                    onClick={() => openEditor(action)}
                    className="px-3.5 py-2 text-xs font-medium text-[#0B1F3A] border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Update / Verify
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <div className="flex items-center justify-between text-slate-500 mb-1">
                    <span>Action Progress</span>
                    <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                      {action.progressPercent}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${
                        action.status === 'Verified Resolved' ? 'bg-emerald-600' : 'bg-[#0E7490]'
                      }`}
                      style={{ width: `${action.progressPercent}%` }}
                    />
                  </div>
                </div>

                <div>
                  <p className="text-slate-500 mb-1">Post-Action Recurrence Monitor</p>
                  <p
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      action.postActionRecurrenceCount === 0 ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span className="font-mono tabular-nums">{action.postActionRecurrenceCount}</span> similar
                    complaints since update
                  </p>
                </div>

                <div>
                  <p className="text-slate-500 mb-1">Verification Notes</p>
                  <p className="text-slate-700 line-clamp-2">
                    {action.verificationNotes || 'Pending field verification update.'}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
