import { GoogleGenAI, Type } from '@google/genai';

export class AiServiceError extends Error {
  statusCode: number;
  retryable: boolean;

  constructor(message: string, statusCode = 503, retryable = true) {
    super(message);
    this.name = 'AiServiceError';
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AiServiceError(
      'AI analysis service is currently unavailable because GEMINI_API_KEY is not configured on the server.',
      503,
      true
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, retries = 1): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i < retries) {
        await new Promise((r) => setTimeout(r, 600 * (i + 1)));
      }
    }
  }
  const msg = lastErr instanceof Error ? lastErr.message : String(lastErr);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    throw new AiServiceError(
      'Gemini API authentication failed. Please check GEMINI_API_KEY in Settings > Secrets and retry.',
      502,
      true
    );
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    throw new AiServiceError(
      'Gemini API rate limit reached temporarily. Please wait a moment and click Retry AI Analysis.',
      429,
      true
    );
  }
  throw new AiServiceError(`AI intelligence service error: ${msg}`, 503, true);
}

export async function generateTextEmbedding(text: string): Promise<number[]> {
  const ai = getGeminiClient();
  return withRetry(async () => {
    const result = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: [text],
    });
    const values = result.embeddings?.[0]?.values;
    if (!values || values.length === 0) {
      throw new Error('Embedding vector returned empty from Gemini.');
    }
    return values;
  });
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export interface ComplaintAnalysisInput {
  title: string;
  description: string;
  userCategory: string;
  location: string;
  candidateSimilar: Array<{
    id: string;
    title: string;
    description: string;
    location: string;
    category: string;
    similarityScore: number;
    clusterId: string | null;
  }>;
}

export interface ComplaintAnalysisOutput {
  aiCategory: string;
  aiPriority: 'High' | 'Medium' | 'Low';
  aiConfidence: number;
  aiSummary: string;
  isLikelyDuplicateOrRecurring: boolean;
  connectionExplanation: string;
  recommendedClusterId: string | null;
  suggestedNewClusterTitle: string | null;
}

export async function analyzeComplaintWithGemini(
  input: ComplaintAnalysisInput
): Promise<ComplaintAnalysisOutput> {
  const ai = getGeminiClient();

  const candidatesText =
    input.candidateSimilar.length > 0
      ? input.candidateSimilar
          .map(
            (c) =>
              `- ID: ${c.id} | Location: ${c.location} | Category: ${c.category} | Cluster: ${
                c.clusterId ?? 'None'
              } | Semantic Cosine Similarity: ${(c.similarityScore * 100).toFixed(1)}%\n  Title: ${
                c.title
              }\n  Description: ${c.description}`
          )
          .join('\n')
      : 'No existing complaints above similarity threshold.';

  const prompt = `Analyze this incoming civic grievance and compare it against semantically similar historical records.

INCOMING COMPLAINT:
Title: ${input.title}
Description: ${input.description}
User Selected Category: ${input.userCategory}
Location: ${input.location}

TOP SEMANTICALLY SIMILAR EXISTING COMPLAINTS (from gemini-embedding-2 cosine similarity):
${candidatesText}

Instructions:
1. Classify the complaint into the most accurate category among: Water supply, Electricity, Road maintenance, Waste management, Public transport, Educational facilities.
2. Assign priority (High, Medium, or Low) based on safety hazard, critical utility outage, or multi-day impact.
3. Provide a confidence score (0-100) for your classification.
4. Write a concise 1-sentence neutral summary.
5. Determine if this complaint is likely connected to or recurring with the candidate complaints (pay close attention to matching location + matching utility/issue semantics).
6. Explain *why* they may be connected using cautious, evidence-based language. NEVER state an unverified root cause as a confirmed fact.
7. If a candidate belongs to an existing clusterId and shares the same underlying problem/location, set recommendedClusterId to that clusterId; otherwise null. If multiple unclustered candidates share the same underlying issue, propose a concise suggestedNewClusterTitle.`;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are GrievanceIQ, a civic grievance classification and pattern-detection engine. Be precise, objective, and strictly distinguish observable evidence from hypotheses.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            aiCategory: { type: Type.STRING },
            aiPriority: { type: Type.STRING },
            aiConfidence: { type: Type.NUMBER },
            aiSummary: { type: Type.STRING },
            isLikelyDuplicateOrRecurring: { type: Type.BOOLEAN },
            connectionExplanation: { type: Type.STRING },
            recommendedClusterId: { type: Type.STRING },
            suggestedNewClusterTitle: { type: Type.STRING },
          },
          required: [
            'aiCategory',
            'aiPriority',
            'aiConfidence',
            'aiSummary',
            'isLikelyDuplicateOrRecurring',
            'connectionExplanation',
          ],
        },
      },
    });

    const raw = (response.text ?? '{}').trim();
    const parsed = JSON.parse(raw) as Partial<ComplaintAnalysisOutput>;
    const validPriority =
      parsed.aiPriority === 'High' || parsed.aiPriority === 'Medium' || parsed.aiPriority === 'Low'
        ? parsed.aiPriority
        : 'Medium';

    return {
      aiCategory: parsed.aiCategory || input.userCategory,
      aiPriority: validPriority,
      aiConfidence: Math.min(100, Math.max(0, Math.round(Number(parsed.aiConfidence ?? 80)))),
      aiSummary: parsed.aiSummary || input.title,
      isLikelyDuplicateOrRecurring: Boolean(parsed.isLikelyDuplicateOrRecurring),
      connectionExplanation:
        parsed.connectionExplanation ||
        'No direct pattern connection established with prior complaints.',
      recommendedClusterId:
        parsed.recommendedClusterId && parsed.recommendedClusterId !== 'null'
          ? parsed.recommendedClusterId
          : null,
      suggestedNewClusterTitle:
        parsed.suggestedNewClusterTitle && parsed.suggestedNewClusterTitle !== 'null'
          ? parsed.suggestedNewClusterTitle
          : null,
    };
  });
}

export interface ClusterRootCauseInput {
  clusterTitle: string;
  commonCategory: string;
  affectedLocation: string;
  complaints: Array<{
    id: string;
    title: string;
    description: string;
    location: string;
    createdAt: string;
    status: string;
  }>;
}

export interface ClusterRootCauseOutput {
  identifiedProblem: string;
  rootCauseHypothesis: string;
  connectionExplanation: string;
  supportingEvidence: string[];
  confidenceScore: number;
  affectedUsersEstimate: string;
  recommendedInvestigation: string;
  suggestedPreventiveAction: string;
  recurrenceTrend: 'Rising' | 'Stable' | 'Declining';
}

export async function analyzeClusterRootCauseWithGemini(
  input: ClusterRootCauseInput
): Promise<ClusterRootCauseOutput> {
  const ai = getGeminiClient();

  const complaintLines = input.complaints
    .map(
      (c) =>
        `[${c.id}] (${c.createdAt.slice(0, 10)} · ${c.location} · Status: ${c.status})\nTitle: ${
          c.title
        }\nDetails: ${c.description}`
    )
    .join('\n\n');

  const prompt = `Perform an explainable Root-Cause Intelligence analysis for this group of related civic grievances.

CLUSTER TITLE: ${input.clusterTitle}
COMMON CATEGORY: ${input.commonCategory}
PRIMARY AFFECTED LOCATION: ${input.affectedLocation}
NUMBER OF LINKED COMPLAINTS: ${input.complaints.length}

COMPLAINT EVIDENCE:
${complaintLines}

CRITICAL EPISTEMIC RULE:
Never present an AI-generated root cause as a confirmed fact. Prefix or frame rootCauseHypothesis clearly as a testable hypothesis (e.g. "Hypothesis: ... may be caused by ..."), grounded strictly in the complaint texts above.`;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an expert civic infrastructure root-cause analyst. Always frame root causes as testable hypotheses with explicit supporting evidence, confidence level (0-100), recommended field investigation, and structural preventive actions.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            identifiedProblem: { type: Type.STRING },
            rootCauseHypothesis: { type: Type.STRING },
            connectionExplanation: { type: Type.STRING },
            supportingEvidence: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            confidenceScore: { type: Type.NUMBER },
            affectedUsersEstimate: { type: Type.STRING },
            recommendedInvestigation: { type: Type.STRING },
            suggestedPreventiveAction: { type: Type.STRING },
            recurrenceTrend: { type: Type.STRING },
          },
          required: [
            'identifiedProblem',
            'rootCauseHypothesis',
            'connectionExplanation',
            'supportingEvidence',
            'confidenceScore',
            'affectedUsersEstimate',
            'recommendedInvestigation',
            'suggestedPreventiveAction',
            'recurrenceTrend',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<ClusterRootCauseOutput>;
    const trend: 'Rising' | 'Stable' | 'Declining' =
      parsed.recurrenceTrend === 'Rising' ||
      parsed.recurrenceTrend === 'Stable' ||
      parsed.recurrenceTrend === 'Declining'
        ? parsed.recurrenceTrend
        : 'Stable';

    return {
      identifiedProblem: parsed.identifiedProblem || input.clusterTitle,
      rootCauseHypothesis:
        parsed.rootCauseHypothesis ||
        'Hypothesis: Systemic infrastructure or operational bottleneck requiring field verification.',
      connectionExplanation:
        parsed.connectionExplanation ||
        'Complaints share spatial proximity and overlapping symptom descriptions.',
      supportingEvidence:
        Array.isArray(parsed.supportingEvidence) && parsed.supportingEvidence.length > 0
          ? parsed.supportingEvidence
          : input.complaints.map((c) => `${c.id}: ${c.title}`),
      confidenceScore: Math.min(100, Math.max(0, Math.round(Number(parsed.confidenceScore ?? 78)))),
      affectedUsersEstimate:
        parsed.affectedUsersEstimate || `Residents and commuters in ${input.affectedLocation}`,
      recommendedInvestigation:
        parsed.recommendedInvestigation ||
        'Conduct on-site engineering inspection and audit maintenance logs.',
      suggestedPreventiveAction:
        parsed.suggestedPreventiveAction ||
        'Implement scheduled preventive inspection and automated threshold monitoring.',
      recurrenceTrend: trend,
    };
  });
}

export interface ExecutiveReportPromptData {
  periodLabel: string;
  summary: {
    totalComplaints: number;
    resolvedComplaints: number;
    pendingComplaints: number;
    repeatedComplaints: number;
    highPriorityComplaints: number;
    avgResolutionHours: number;
  };
  clusters: Array<{
    title: string;
    affectedLocation: string;
    complaintCount: number;
    recurrenceTrend: string;
    rootCauseHypothesis: string;
    confidenceScore: number;
    reviewStatus: string;
    suggestedPreventiveAction: string;
  }>;
  departments: Array<{
    department: string;
    assigned: number;
    verified: number;
    avgProgress: number;
    postActionRecurrences: number;
  }>;
}

export async function generateExecutiveReportWithGemini(data: ExecutiveReportPromptData) {
  const ai = getGeminiClient();

  const prompt = `Generate a structured municipal intelligence & repeat-complaint prevention executive report based strictly on the live database figures below.

REPORTING PERIOD: ${data.periodLabel}

STATISTICS:
${JSON.stringify(data.summary, null, 2)}

RECURRING CLUSTERS & ROOT-CAUSE HYPOTHESES:
${JSON.stringify(data.clusters, null, 2)}

DEPARTMENT PREVENTIVE ACTION PERFORMANCE:
${JSON.stringify(data.departments, null, 2)}

Instructions:
- Write an executiveSummary paragraph summarizing overall volume, resolution efficiency, and repeat-complaint risk.
- For each cluster, summarize its recurring pattern and frame root-cause hypotheses cautiously as hypotheses requiring verification.
- Provide 3-5 prioritized preventiveRecommendations linked to departments and expected impact.
- Provide departmentPerformance commentary with completionRate string, recurrenceCheck note, and brief assessment.
- Provide a historicalComparison note evaluating current repeat-complaint concentration vs resolved preventive loops.`;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an executive municipal analytics advisor writing clear, factual governance intelligence reports.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: { type: Type.STRING },
            recurringPatterns: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  clusterTitle: { type: Type.STRING },
                  location: { type: Type.STRING },
                  complaintCount: { type: Type.NUMBER },
                  recurrenceTrend: { type: Type.STRING },
                  patternSummary: { type: Type.STRING },
                },
              },
            },
            preventiveRecommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  priority: { type: Type.STRING },
                  department: { type: Type.STRING },
                  recommendation: { type: Type.STRING },
                  expectedImpact: { type: Type.STRING },
                },
              },
            },
            departmentPerformance: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  department: { type: Type.STRING },
                  completionRate: { type: Type.STRING },
                  recurrenceCheck: { type: Type.STRING },
                  assessment: { type: Type.STRING },
                },
              },
            },
            historicalComparison: { type: Type.STRING },
          },
          required: [
            'executiveSummary',
            'recurringPatterns',
            'preventiveRecommendations',
            'departmentPerformance',
            'historicalComparison',
          ],
        },
      },
    });

    return JSON.parse((response.text ?? '{}').trim()) as {
      executiveSummary: string;
      recurringPatterns: Array<{
        clusterTitle: string;
        location: string;
        complaintCount: number;
        recurrenceTrend: string;
        patternSummary: string;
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
    };
  });
}
