export type UserRole = 'citizen' | 'admin';

export type ComplaintCategory =
  | 'Water supply'
  | 'Electricity'
  | 'Road maintenance'
  | 'Waste management'
  | 'Public transport'
  | 'Educational facilities';

export type ComplaintStatus =
  | 'Submitted'
  | 'Under Review'
  | 'In Progress'
  | 'Resolved'
  | 'Reopened';

export type PriorityLevel = 'High' | 'Medium' | 'Low';

export type RecurrenceTrend = 'Rising' | 'Stable' | 'Declining';

export type ReviewStatus =
  | 'Pending Review'
  | 'Approved'
  | 'Rejected'
  | 'Needs Revision';

export type ActionStatus =
  | 'Assigned'
  | 'In Progress'
  | 'Implemented'
  | 'Verified Resolved';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  sector: string;
  createdAt: string;
}

export interface AttachmentRecord {
  id: string;
  complaintId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface SimilarComplaintMatch {
  complaintId: string;
  title: string;
  location: string;
  category: string;
  similarityScore: number;
  createdAt: string;
  isDemo: boolean;
}

export interface ComplaintRecord {
  id: string;
  userId: string;
  reporterName?: string;
  reporterEmailMasked?: string;
  title: string;
  description: string;
  userCategory: ComplaintCategory;
  aiCategory: string | null;
  aiPriority: PriorityLevel | null;
  aiConfidence: number | null;
  aiSummary: string | null;
  aiConnectionNote: string | null;
  aiStatus: 'analyzed' | 'pending_retry' | 'error';
  aiErrorMessage: string | null;
  location: string;
  status: ComplaintStatus;
  clusterId: string | null;
  clusterTitle?: string | null;
  similarityScoreToCluster?: number | null;
  isDemo: boolean;
  attachments: AttachmentRecord[];
  similarMatches?: SimilarComplaintMatch[];
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface ClusterRecord {
  id: string;
  title: string;
  commonCategory: string;
  affectedLocation: string;
  identifiedProblem: string;
  rootCauseHypothesis: string;
  connectionExplanation: string;
  supportingEvidence: string[];
  confidenceScore: number;
  affectedUsersEstimate: string;
  recommendedInvestigation: string;
  suggestedPreventiveAction: string;
  recurrenceTrend: RecurrenceTrend;
  reviewStatus: ReviewStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  complaintCount: number;
  firstReportedAt: string;
  mostRecentReportedAt: string;
  linkedComplaints?: Array<{
    id: string;
    title: string;
    description: string;
    location: string;
    status: ComplaintStatus;
    aiPriority: PriorityLevel | null;
    createdAt: string;
    isDemo: boolean;
    similarityScore: number | null;
  }>;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PreventiveActionRecord {
  id: string;
  clusterId: string | null;
  clusterTitle?: string | null;
  title: string;
  description: string;
  department: string;
  deadline: string;
  progressPercent: number;
  status: ActionStatus;
  verificationNotes: string | null;
  postActionRecurrenceCount: number;
  assignedBy: string;
  verifiedBy: string | null;
  verifiedAt: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardAnalytics {
  summary: {
    totalComplaints: number;
    resolvedComplaints: number;
    pendingComplaints: number;
    repeatedComplaints: number;
    highPriorityComplaints: number;
    avgResolutionHours: number;
    activeClusters: number;
    verifiedActions: number;
  };
  categoryBreakdown: Array<{
    category: string;
    total: number;
    resolved: number;
    repeated: number;
  }>;
  locationTrends: Array<{
    location: string;
    total: number;
    highPriority: number;
    repeated: number;
  }>;
  rootCauseDistribution: Array<{
    category: string;
    clusters: number;
    avgConfidence: number;
  }>;
  recurrenceTrends: Array<{
    period: string;
    newComplaints: number;
    repeatClustered: number;
    resolved: number;
  }>;
  departmentPerformance: Array<{
    department: string;
    assigned: number;
    verified: number;
    avgProgress: number;
    postActionRecurrences: number;
  }>;
}

export interface AiExecutiveReport {
  id: string;
  title: string;
  periodLabel: string;
  generatedBy: string;
  createdAt: string;
  executiveSummary: string;
  complaintStatisticsSummary: {
    totalComplaints: number;
    resolvedComplaints: number;
    pendingComplaints: number;
    repeatedComplaints: number;
    highPriorityComplaints: number;
    avgResolutionHours: number;
  };
  recurringPatterns: Array<{
    clusterTitle: string;
    location: string;
    complaintCount: number;
    recurrenceTrend: string;
    patternSummary: string;
  }>;
  rootCauseHypotheses: Array<{
    clusterTitle: string;
    hypothesis: string;
    confidenceScore: number;
    reviewStatus: string;
  }>;
  preventiveRecommendations: Array<{
    priority: string;
    department: string;
    recommendation: string;
    expectedImpact: string;
  }>;
  departmentPerformance: Array<{
    department: string;
    completionRate: string;
    recurrenceCheck: string;
    assessment: string;
  }>;
  historicalComparison: string;
}
