import type {
  ActionStatus,
  AiExecutiveReport,
  AuthUser,
  ClusterRecord,
  ComplaintRecord,
  ComplaintStatus,
  DashboardAnalytics,
  PreventiveActionRecord,
  ReviewStatus,
} from './types';

export class ApiError extends Error {
  status: number;
  aiError: boolean;
  retryable: boolean;

  constructor(message: string, status: number, aiError = false, retryable = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.aiError = aiError;
    this.retryable = retryable;
  }
}

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.method && options.method !== 'GET') {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const message = data?.error || `Request failed (${res.status})`;
    throw new ApiError(message, res.status, Boolean(data?.aiError), Boolean(data?.retryable));
  }

  return data as T;
}

export const api = {
  getAuthStatus: () =>
    apiFetch<{ adminClaimed: boolean; envPasscodeConfigured: boolean }>('/api/auth/status'),

  register: (payload: { name: string; email: string; password: string; sector: string }) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  claimAdmin: (payload: { name: string; email: string; password: string }) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/admin-claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminPasscodeLogin: (payload: { passcode: string; name?: string; email?: string }) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/admin-passcode-login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: () => apiFetch<{ user: AuthUser }>('/api/auth/me'),

  getPublicStats: () =>
    apiFetch<{
      totalComplaints: number;
      resolvedComplaints: number;
      activeClusters: number;
      verifiedActions: number;
    }>('/api/public/stats'),

  getComplaints: (params?: {
    status?: string;
    category?: string;
    location?: string;
    priority?: string;
    search?: string;
    clusterId?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v) qs.set(k, v);
      });
    }
    const query = qs.toString();
    return apiFetch<{ complaints: ComplaintRecord[] }>(`/api/complaints${query ? `?${query}` : ''}`);
  },

  getComplaintDetail: (id: string) =>
    apiFetch<{ complaint: ComplaintRecord; aiWarning: string | null }>(`/api/complaints/${encodeURIComponent(id)}`),

  submitComplaint: (formData: FormData) =>
    apiFetch<{ complaint: ComplaintRecord; aiWarning: string | null; aiRetryable: boolean }>('/api/complaints', {
      method: 'POST',
      body: formData,
    }),

  retryComplaintAnalysis: (id: string) =>
    apiFetch<{ complaint: ComplaintRecord }>(`/api/complaints/${encodeURIComponent(id)}/analyze`, {
      method: 'POST',
    }),

  updateComplaintStatus: (id: string, status: ComplaintStatus) =>
    apiFetch<{ complaint: ComplaintRecord }>(`/api/complaints/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  downloadAttachment: async (attachmentId: string, filename: string) => {
    const headers = new Headers();
    if (inMemoryToken) {
      headers.set('Authorization', `Bearer ${inMemoryToken}`);
    }
    const res = await fetch(`/api/attachments/${encodeURIComponent(attachmentId)}/download`, { headers });
    if (!res.ok) {
      throw new Error('Unable to download attachment.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  getClusters: () => apiFetch<{ clusters: ClusterRecord[] }>('/api/clusters'),

  scanClusters: () =>
    apiFetch<{ clustersCreated: number; clusters: ClusterRecord[] }>('/api/clusters/scan', {
      method: 'POST',
    }),

  reanalyzeCluster: (id: string) =>
    apiFetch<{ cluster: ClusterRecord }>(`/api/clusters/${encodeURIComponent(id)}/reanalyze`, {
      method: 'POST',
    }),

  reviewCluster: (id: string, reviewStatus: ReviewStatus) =>
    apiFetch<{ cluster: ClusterRecord }>(`/api/clusters/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ reviewStatus }),
    }),

  getActions: () => apiFetch<{ actions: PreventiveActionRecord[] }>('/api/actions'),

  createAction: (payload: {
    clusterId?: string | null;
    title: string;
    description: string;
    department: string;
    deadline: string;
  }) =>
    apiFetch<{ action: PreventiveActionRecord }>('/api/actions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAction: (
    id: string,
    payload: {
      progressPercent?: number;
      status?: ActionStatus;
      department?: string;
      deadline?: string;
      verificationNotes?: string;
    }
  ) =>
    apiFetch<{ action: PreventiveActionRecord }>(`/api/actions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getAnalytics: () => apiFetch<{ analytics: DashboardAnalytics }>('/api/analytics'),

  getReports: () => apiFetch<{ reports: AiExecutiveReport[] }>('/api/reports'),

  generateReport: (periodLabel: string) =>
    apiFetch<{ report: AiExecutiveReport }>('/api/reports/generate', {
      method: 'POST',
      body: JSON.stringify({ periodLabel }),
    }),
};
