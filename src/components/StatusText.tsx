import { AlertTriangle, CheckCircle2, Clock, RefreshCw, ShieldAlert } from 'lucide-react';

export function PriorityLabel({ priority }: { priority: string | null }) {
  if (!priority) {
    return <span className="text-xs text-slate-400">Pending AI</span>;
  }
  if (priority === 'High') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        High Priority
      </span>
    );
  }
  if (priority === 'Medium') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        Medium Priority
      </span>
    );
  }
  return <span className="text-xs font-medium text-slate-600">Low Priority</span>;
}

export function StatusLabel({ status }: { status: string }) {
  switch (status) {
    case 'Resolved':
    case 'Verified Resolved':
    case 'Approved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          {status}
        </span>
      );
    case 'Reopened':
    case 'Rejected':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          {status}
        </span>
      );
    case 'In Progress':
    case 'Implemented':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0E7490]">
          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
          {status}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          {status}
        </span>
      );
  }
}
