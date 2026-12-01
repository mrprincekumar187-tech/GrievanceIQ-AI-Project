import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { db } from './db.ts';
import {
  hashPassword,
  verifyPassword,
  signToken,
  requireAuth,
  requireAdmin,
  maskEmail,
  hasClaimedAdmin,
  isEnvAdminPasscodeConfigured,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  AiServiceError,
  generateTextEmbedding,
  cosineSimilarity,
  analyzeComplaintWithGemini,
  analyzeClusterRootCauseWithGemini,
  generateExecutiveReportWithGemini,
} from './ai.ts';
import type {
  ActionStatus,
  AiExecutiveReport,
  AttachmentRecord,
  ClusterRecord,
  ComplaintCategory,
  ComplaintRecord,
  ComplaintStatus,
  DashboardAnalytics,
  PreventiveActionRecord,
  ReviewStatus,
  SimilarComplaintMatch,
  UserRole,
} from '../src/types.ts';

export const apiRouter = express.Router();

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.pdf', '.txt', '.doc', '.docx']);
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${crypto.randomUUID()}${ALLOWED_EXTENSIONS.has(ext) ? ext : ''}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 3 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Unsupported file type. Allowed: PNG, JPG, PDF, TXT, DOC, DOCX.'));
      return;
    }
    cb(null, true);
  },
});

const VALID_CATEGORIES: ComplaintCategory[] = [
  'Water supply',
  'Electricity',
  'Road maintenance',
  'Waste management',
  'Public transport',
  'Educational facilities',
];

const VALID_STATUSES: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
  'Reopened',
];

function getNextComplaintId(): string {
  const rows = db.prepare("SELECT id FROM complaints WHERE id LIKE 'GRV-2026-%'").all() as Array<{ id: string }>;
  let maxNum = 1016;
  for (const r of rows) {
    const num = Number.parseInt(r.id.replace('GRV-2026-', ''), 10);
    if (!Number.isNaN(num) && num > maxNum) maxNum = num;
  }
  return `GRV-2026-${maxNum + 1}`;
}

function getNextClusterId(): string {
  const rows = db.prepare("SELECT id FROM clusters WHERE id LIKE 'CLU-2026-%'").all() as Array<{ id: string }>;
  let maxNum = 4;
  for (const r of rows) {
    const num = Number.parseInt(r.id.replace('CLU-2026-', ''), 10);
    if (!Number.isNaN(num) && num > maxNum) maxNum = num;
  }
  return `CLU-2026-${String(maxNum + 1).padStart(2, '0')}`;
}

function getNextActionId(): string {
  const rows = db.prepare("SELECT id FROM preventive_actions WHERE id LIKE 'ACT-2026-%'").all() as Array<{ id: string }>;
  let maxNum = 4;
  for (const r of rows) {
    const num = Number.parseInt(r.id.replace('ACT-2026-', ''), 10);
    if (!Number.isNaN(num) && num > maxNum) maxNum = num;
  }
  return `ACT-2026-${String(maxNum + 1).padStart(2, '0')}`;
}

function getAttachmentsForComplaint(complaintId: string): AttachmentRecord[] {
  const rows = db
    .prepare('SELECT id, complaint_id, original_name, mime_type, size_bytes, created_at FROM attachments WHERE complaint_id = ?')
    .all(complaintId) as Array<{
    id: string;
    complaint_id: string;
    original_name: string;
    mime_type: string;
    size_bytes: number;
    created_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    complaintId: r.complaint_id,
    originalName: r.original_name,
    mimeType: r.mime_type,
    sizeBytes: r.size_bytes,
    createdAt: r.created_at,
  }));
}

interface RawComplaintRow {
  id: string;
  user_id: string;
  reporter_name: string;
  reporter_email: string;
  title: string;
  description: string;
  user_category: ComplaintCategory;
  ai_category: string | null;
  ai_priority: 'High' | 'Medium' | 'Low' | null;
  ai_confidence: number | null;
  ai_summary: string | null;
  ai_connection_note: string | null;
  ai_status: 'analyzed' | 'pending_retry' | 'error';
  ai_error_message: string | null;
  location: string;
  status: ComplaintStatus;
  cluster_id: string | null;
  cluster_title: string | null;
  similarity_score_to_cluster: number | null;
  is_demo: number;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

function mapComplaintRow(row: RawComplaintRow, includeReporterInfo: boolean): ComplaintRecord {
  return {
    id: row.id,
    userId: row.user_id,
    reporterName: includeReporterInfo ? row.reporter_name : undefined,
    reporterEmailMasked: includeReporterInfo ? maskEmail(row.reporter_email) : undefined,
    title: row.title,
    description: row.description,
    userCategory: row.user_category,
    aiCategory: row.ai_category,
    aiPriority: row.ai_priority,
    aiConfidence: row.ai_confidence,
    aiSummary: row.ai_summary,
    aiConnectionNote: row.ai_connection_note,
    aiStatus: row.ai_status,
    aiErrorMessage: row.ai_error_message,
    location: row.location,
    status: row.status,
    clusterId: row.cluster_id,
    clusterTitle: row.cluster_title,
    similarityScoreToCluster: row.similarity_score_to_cluster,
    isDemo: row.is_demo === 1,
    attachments: getAttachmentsForComplaint(row.id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    resolvedAt: row.resolved_at,
  };
}

async function ensureEmbeddingsForComplaints(complaintIds?: string[]): Promise<void> {
  const rows = (
    complaintIds
      ? db
          .prepare('SELECT id, title, description, user_category, location, embedding_json FROM complaints')
          .all()
      : db
          .prepare('SELECT id, title, description, user_category, location, embedding_json FROM complaints WHERE embedding_json IS NULL')
          .all()
  ) as Array<{
    id: string;
    title: string;
    description: string;
    user_category: string;
    location: string;
    embedding_json: string | null;
  }>;

  const missing = rows.filter((r) => !r.embedding_json && (!complaintIds || complaintIds.includes(r.id)));
  const updateStmt = db.prepare('UPDATE complaints SET embedding_json = ? WHERE id = ?');

  for (const row of missing) {
    const text = `Category: ${row.user_category}. Location: ${row.location}. Title: ${row.title}. Details: ${row.description}`;
    const vec = await generateTextEmbedding(text);
    updateStmt.run(JSON.stringify(vec), row.id);
  }
}

async function computeSimilarMatches(complaintId: string): Promise<SimilarComplaintMatch[]> {
  const target = db
    .prepare('SELECT id, title, description, user_category, location, embedding_json FROM complaints WHERE id = ?')
    .get(complaintId) as
    | {
        id: string;
        title: string;
        description: string;
        user_category: string;
        location: string;
        embedding_json: string | null;
      }
    | undefined;

  if (!target) return [];

  let targetVec: number[];
  if (target.embedding_json) {
    targetVec = JSON.parse(target.embedding_json) as number[];
  } else {
    targetVec = await generateTextEmbedding(
      `Category: ${target.user_category}. Location: ${target.location}. Title: ${target.title}. Details: ${target.description}`
    );
    db.prepare('UPDATE complaints SET embedding_json = ? WHERE id = ?').run(JSON.stringify(targetVec), target.id);
  }

  // Ensure all other complaints have embeddings for true semantic comparison
  await ensureEmbeddingsForComplaints();

  const others = db
    .prepare(
      'SELECT id, title, description, user_category, ai_category, location, cluster_id, embedding_json, is_demo, created_at FROM complaints WHERE id != ?'
    )
    .all(complaintId) as Array<{
    id: string;
    title: string;
    description: string;
    user_category: string;
    ai_category: string | null;
    location: string;
    cluster_id: string | null;
    embedding_json: string | null;
    is_demo: number;
    created_at: string;
  }>;

  const scored = others
    .filter((o) => Boolean(o.embedding_json))
    .map((o) => {
      const vec = JSON.parse(o.embedding_json!) as number[];
      const sim = cosineSimilarity(targetVec, vec);
      return {
        complaintId: o.id,
        title: o.title,
        description: o.description,
        location: o.location,
        category: o.ai_category || o.user_category,
        clusterId: o.cluster_id,
        similarityScore: Number(sim.toFixed(4)),
        createdAt: o.created_at,
        isDemo: o.is_demo === 1,
      };
    })
    .filter((m) => m.similarityScore >= 0.65)
    .sort((a, b) => b.similarityScore - a.similarityScore)
    .slice(0, 5);

  return scored.map(({ complaintId: cid, title, location, category, similarityScore, createdAt, isDemo }) => ({
    complaintId: cid,
    title,
    location,
    category,
    similarityScore,
    createdAt,
    isDemo,
  }));
}

async function runComplaintAiPipeline(complaintId: string): Promise<{
  similarMatches: SimilarComplaintMatch[];
}> {
  const row = db
    .prepare('SELECT id, title, description, user_category, location FROM complaints WHERE id = ?')
    .get(complaintId) as
    | { id: string; title: string; description: string; user_category: string; location: string }
    | undefined;

  if (!row) {
    throw new Error('Complaint record not found.');
  }

  const targetText = `Category: ${row.user_category}. Location: ${row.location}. Title: ${row.title}. Details: ${row.description}`;
  const targetVec = await generateTextEmbedding(targetText);
  db.prepare('UPDATE complaints SET embedding_json = ? WHERE id = ?').run(JSON.stringify(targetVec), row.id);

  await ensureEmbeddingsForComplaints();

  const others = db
    .prepare(
      'SELECT id, title, description, user_category, ai_category, location, cluster_id, embedding_json, is_demo, created_at FROM complaints WHERE id != ?'
    )
    .all(complaintId) as Array<{
    id: string;
    title: string;
    description: string;
    user_category: string;
    ai_category: string | null;
    location: string;
    cluster_id: string | null;
    embedding_json: string | null;
    is_demo: number;
    created_at: string;
  }>;

  const candidates = others
    .filter((o) => Boolean(o.embedding_json))
    .map((o) => {
      const vec = JSON.parse(o.embedding_json!) as number[];
      return {
        id: o.id,
        title: o.title,
        description: o.description,
        location: o.location,
        category: o.ai_category || o.user_category,
        clusterId: o.cluster_id,
        similarityScore: Number(cosineSimilarity(targetVec, vec).toFixed(4)),
        createdAt: o.created_at,
        isDemo: o.is_demo === 1,
      };
    })
    .filter((c) => c.similarityScore >= 0.65)
    .sort((a, b) => b.similarityScore - a.similarityScore)
    .slice(0, 5);

  const analysis = await analyzeComplaintWithGemini({
    title: row.title,
    description: row.description,
    userCategory: row.user_category,
    location: row.location,
    candidateSimilar: candidates,
  });

  let assignedClusterId: string | null = null;
  let clusterSimilarity: number | null = null;

  if (analysis.recommendedClusterId) {
    const existingCluster = db
      .prepare('SELECT id FROM clusters WHERE id = ?')
      .get(analysis.recommendedClusterId) as { id: string } | undefined;
    if (existingCluster) {
      assignedClusterId = existingCluster.id;
      const matchingCandidate = candidates.find((c) => c.clusterId === existingCluster.id);
      clusterSimilarity = matchingCandidate ? matchingCandidate.similarityScore : candidates[0]?.similarityScore ?? 0.85;
    }
  }

  // If no existing cluster matched, check if we have a strong unclustered match to form a new cluster
  if (!assignedClusterId && analysis.isLikelyDuplicateOrRecurring && candidates.length > 0 && candidates[0].similarityScore >= 0.78) {
    const topMatch = candidates[0];
    if (topMatch.clusterId) {
      assignedClusterId = topMatch.clusterId;
      clusterSimilarity = topMatch.similarityScore;
    } else {
      const newClusterId = getNextClusterId();
      const now = new Date().toISOString();
      const clusterTitle =
        analysis.suggestedNewClusterTitle || `${analysis.aiCategory} Recurrence in ${row.location}`;

      const rcAnalysis = await analyzeClusterRootCauseWithGemini({
        clusterTitle,
        commonCategory: analysis.aiCategory,
        affectedLocation: row.location,
        complaints: [
          {
            id: topMatch.id,
            title: topMatch.title,
            description: topMatch.description,
            location: topMatch.location,
            createdAt: topMatch.createdAt,
            status: 'Submitted',
          },
          {
            id: row.id,
            title: row.title,
            description: row.description,
            location: row.location,
            createdAt: now,
            status: 'Submitted',
          },
        ],
      });

      db.prepare(
        `INSERT INTO clusters (
          id, title, common_category, affected_location, identified_problem,
          root_cause_hypothesis, connection_explanation, supporting_evidence_json,
          confidence_score, affected_users_estimate, recommended_investigation,
          suggested_preventive_action, recurrence_trend, review_status,
          is_demo, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Review', 0, ?, ?)`
      ).run(
        newClusterId,
        clusterTitle,
        analysis.aiCategory,
        row.location,
        rcAnalysis.identifiedProblem,
        rcAnalysis.rootCauseHypothesis,
        rcAnalysis.connectionExplanation,
        JSON.stringify(rcAnalysis.supportingEvidence),
        rcAnalysis.confidenceScore,
        rcAnalysis.affectedUsersEstimate,
        rcAnalysis.recommendedInvestigation,
        rcAnalysis.suggestedPreventiveAction,
        rcAnalysis.recurrenceTrend,
        now,
        now
      );

      db.prepare('UPDATE complaints SET cluster_id = ?, similarity_score_to_cluster = ? WHERE id = ?').run(
        newClusterId,
        topMatch.similarityScore,
        topMatch.id
      );

      assignedClusterId = newClusterId;
      clusterSimilarity = topMatch.similarityScore;
    }
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE complaints
     SET ai_category = ?, ai_priority = ?, ai_confidence = ?, ai_summary = ?,
         ai_connection_note = ?, ai_status = 'analyzed', ai_error_message = NULL,
         cluster_id = COALESCE(?, cluster_id),
         similarity_score_to_cluster = COALESCE(?, similarity_score_to_cluster),
         updated_at = ?
     WHERE id = ?`
  ).run(
    analysis.aiCategory,
    analysis.aiPriority,
    analysis.aiConfidence,
    analysis.aiSummary,
    analysis.connectionExplanation,
    assignedClusterId,
    clusterSimilarity,
    now,
    complaintId
  );

  if (assignedClusterId) {
    db.prepare('UPDATE clusters SET updated_at = ? WHERE id = ?').run(now, assignedClusterId);
    // Check if there are implemented/verified preventive actions for this cluster and increment post-action recurrence count
    db.prepare(
      `UPDATE preventive_actions
       SET post_action_recurrence_count = post_action_recurrence_count + 1, updated_at = ?
       WHERE cluster_id = ? AND status IN ('Implemented', 'Verified Resolved')`
    ).run(now, assignedClusterId);
  }

  return {
    similarMatches: candidates.map((c) => ({
      complaintId: c.id,
      title: c.title,
      location: c.location,
      category: c.category,
      similarityScore: c.similarityScore,
      createdAt: c.createdAt,
      isDemo: c.isDemo,
    })),
  };
}

// ---------------- AUTH ROUTES ----------------

apiRouter.get('/auth/status', (_req, res) => {
  res.json({
    adminClaimed: hasClaimedAdmin(),
    envPasscodeConfigured: isEnvAdminPasscodeConfigured(),
  });
});

apiRouter.post('/auth/register', (req, res) => {
  const { name, email, password, sector } = req.body ?? {};
  if (
    typeof name !== 'string' ||
    name.trim().length < 2 ||
    typeof email !== 'string' ||
    !email.includes('@') ||
    typeof password !== 'string' ||
    password.length < 8
  ) {
    res.status(400).json({ error: 'Valid name, email, and password (min 8 characters) are required.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const user = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    name: name.trim(),
    email: normalizedEmail,
    role: 'citizen' as UserRole,
    sector: typeof sector === 'string' && sector.trim() ? sector.trim() : 'Sector A',
    createdAt: new Date().toISOString(),
  };

  db.prepare(
    'INSERT INTO users (id, name, email, password_hash, role, sector, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(user.id, user.name, user.email, hashPassword(password), user.role, user.sector, user.createdAt);

  const token = signToken(user);
  res.status(201).json({ token, user });
});

apiRouter.post('/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const row = db
    .prepare('SELECT id, name, email, password_hash, role, sector, created_at FROM users WHERE email = ?')
    .get(normalizedEmail) as
    | {
        id: string;
        name: string;
        email: string;
        password_hash: string;
        role: UserRole;
        sector: string;
        created_at: string;
      }
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const user = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    sector: row.sector,
    createdAt: row.created_at,
  };
  const token = signToken(user);
  res.json({ token, user });
});

apiRouter.post('/auth/admin-claim', (req, res) => {
  if (isEnvAdminPasscodeConfigured()) {
    res.status(403).json({
      error: 'Administrator passcode is managed via server environment configuration.',
    });
    return;
  }
  if (hasClaimedAdmin()) {
    res.status(409).json({
      error: 'Initial administrator account has already been claimed. Please sign in with your admin credentials.',
    });
    return;
  }

  const { name, email, password } = req.body ?? {};
  if (
    typeof name !== 'string' ||
    name.trim().length < 2 ||
    typeof email !== 'string' ||
    !email.includes('@') ||
    typeof password !== 'string' ||
    password.length < 8
  ) {
    res.status(400).json({ error: 'Valid admin name, email, and password (min 8 chars) are required.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'This email is already registered.' });
    return;
  }

  const user = {
    id: `adm-${crypto.randomUUID().slice(0, 8)}`,
    name: name.trim(),
    email: normalizedEmail,
    role: 'admin' as UserRole,
    sector: 'Municipal Command',
    createdAt: new Date().toISOString(),
  };

  db.prepare(
    'INSERT INTO users (id, name, email, password_hash, role, sector, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(user.id, user.name, user.email, hashPassword(password), 'admin', user.sector, user.createdAt);

  const token = signToken(user);
  res.status(201).json({ token, user });
});

apiRouter.post('/auth/admin-passcode-login', (req, res) => {
  const configuredPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (!configuredPasscode) {
    res.status(400).json({ error: 'Server ADMIN_PASSCODE is not configured.' });
    return;
  }

  const { passcode, name, email } = req.body ?? {};
  if (typeof passcode !== 'string' || !passcode) {
    res.status(400).json({ error: 'Passcode is required.' });
    return;
  }

  const submittedDigest = crypto.createHash('sha256').update(passcode).digest();
  const expectedDigest = crypto.createHash('sha256').update(configuredPasscode).digest();
  if (!crypto.timingSafeEqual(submittedDigest, expectedDigest)) {
    res.status(401).json({ error: 'Invalid administrator passcode.' });
    return;
  }

  const adminEmail =
    typeof email === 'string' && email.includes('@') ? email.trim().toLowerCase() : 'admin@grievanceiq.local';
  const adminName = typeof name === 'string' && name.trim() ? name.trim() : 'Civic Administrator';

  let row = db
    .prepare('SELECT id, name, email, role, sector, created_at FROM users WHERE email = ?')
    .get(adminEmail) as
    | { id: string; name: string; email: string; role: UserRole; sector: string; created_at: string }
    | undefined;

  if (!row) {
    const newId = `adm-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO users (id, name, email, password_hash, role, sector, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(newId, adminName, adminEmail, hashPassword(crypto.randomBytes(24).toString('hex')), 'admin', 'Municipal Command', now);
    row = { id: newId, name: adminName, email: adminEmail, role: 'admin', sector: 'Municipal Command', created_at: now };
  }

  const user = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: 'admin' as UserRole,
    sector: row.sector,
    createdAt: row.created_at,
  };
  const token = signToken(user);
  res.json({ token, user });
});

apiRouter.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.authUser });
});

// ---------------- PUBLIC STATS (NON-PII) ----------------

apiRouter.get('/public/stats', (_req, res) => {
  const total = (db.prepare('SELECT COUNT(*) as cnt FROM complaints').get() as { cnt: number }).cnt;
  const resolved = (
    db.prepare("SELECT COUNT(*) as cnt FROM complaints WHERE status = 'Resolved'").get() as { cnt: number }
  ).cnt;
  const clusters = (db.prepare('SELECT COUNT(*) as cnt FROM clusters').get() as { cnt: number }).cnt;
  const verifiedActions = (
    db.prepare("SELECT COUNT(*) as cnt FROM preventive_actions WHERE status = 'Verified Resolved'").get() as {
      cnt: number;
    }
  ).cnt;

  res.json({
    totalComplaints: total,
    resolvedComplaints: resolved,
    activeClusters: clusters,
    verifiedActions,
  });
});

// ---------------- COMPLAINTS ROUTES ----------------

apiRouter.get('/complaints', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const isAdmin = user.role === 'admin';

  const { status, category, location, priority, search, clusterId } = req.query;
  const clauses: string[] = [];
  const params: Array<string> = [];

  if (!isAdmin) {
    clauses.push('c.user_id = ?');
    params.push(user.id);
  }
  if (typeof status === 'string' && status && status !== 'All') {
    clauses.push('c.status = ?');
    params.push(status);
  }
  if (typeof category === 'string' && category && category !== 'All') {
    clauses.push('(c.ai_category = ? OR c.user_category = ?)');
    params.push(category, category);
  }
  if (typeof location === 'string' && location && location !== 'All') {
    clauses.push('c.location = ?');
    params.push(location);
  }
  if (typeof priority === 'string' && priority && priority !== 'All') {
    clauses.push('c.ai_priority = ?');
    params.push(priority);
  }
  if (typeof clusterId === 'string' && clusterId) {
    clauses.push('c.cluster_id = ?');
    params.push(clusterId);
  }
  if (typeof search === 'string' && search.trim()) {
    const q = `%${search.trim()}%`;
    clauses.push('(c.id LIKE ? OR c.title LIKE ? OR c.description LIKE ? OR c.location LIKE ?)');
    params.push(q, q, q, q);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const sql = `
    SELECT c.*, u.name as reporter_name, u.email as reporter_email, cl.title as cluster_title
    FROM complaints c
    JOIN users u ON c.user_id = u.id
    LEFT JOIN clusters cl ON c.cluster_id = cl.id
    ${whereSql}
    ORDER BY c.created_at DESC
  `;

  const rows = db.prepare(sql).all(...params) as unknown as RawComplaintRow[];
  res.json({
    complaints: rows.map((r) => mapComplaintRow(r, isAdmin)),
  });
});

apiRouter.get('/complaints/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const row = db
    .prepare(
      `SELECT c.*, u.name as reporter_name, u.email as reporter_email, cl.title as cluster_title
       FROM complaints c
       JOIN users u ON c.user_id = u.id
       LEFT JOIN clusters cl ON c.cluster_id = cl.id
       WHERE c.id = ?`
    )
    .get(req.params.id) as RawComplaintRow | undefined;

  if (!row) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }
  if (user.role !== 'admin' && row.user_id !== user.id) {
    res.status(403).json({ error: 'You do not have permission to view this complaint.' });
    return;
  }

  const complaint = mapComplaintRow(row, user.role === 'admin');
  let similarMatches: SimilarComplaintMatch[] = [];
  let aiWarning: string | null = null;

  try {
    similarMatches = await computeSimilarMatches(row.id);
  } catch (err) {
    aiWarning = err instanceof Error ? err.message : 'Unable to compute semantic similarity matches.';
  }

  res.json({
    complaint: { ...complaint, similarMatches },
    aiWarning,
  });
});

apiRouter.post(
  '/complaints',
  requireAuth,
  (req, res, next) => {
    upload.array('documents', 3)(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'File upload failed.' });
        return;
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { title, description, userCategory, location } = req.body ?? {};

    if (
      typeof title !== 'string' ||
      title.trim().length < 5 ||
      typeof description !== 'string' ||
      description.trim().length < 15 ||
      typeof userCategory !== 'string' ||
      !VALID_CATEGORIES.includes(userCategory as ComplaintCategory) ||
      typeof location !== 'string' ||
      location.trim().length < 2
    ) {
      res.status(400).json({
        error:
          'Please provide a valid title (min 5 chars), detailed description (min 15 chars), category, and location.',
      });
      return;
    }

    const complaintId = getNextComplaintId();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO complaints (
        id, user_id, title, description, user_category, ai_status, location, status,
        is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'pending_retry', ?, 'Submitted', 0, ?, ?)`
    ).run(complaintId, user.id, title.trim(), description.trim(), userCategory, location.trim(), now, now);

    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const insertAttachment = db.prepare(
      'INSERT INTO attachments (id, complaint_id, original_name, stored_name, mime_type, size_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const file of files) {
      insertAttachment.run(
        `att-${crypto.randomUUID().slice(0, 8)}`,
        complaintId,
        file.originalname,
        file.filename,
        file.mimetype,
        file.size,
        now
      );
    }

    let similarMatches: SimilarComplaintMatch[] = [];
    let aiWarning: string | null = null;
    let aiRetryable = false;

    try {
      const result = await runComplaintAiPipeline(complaintId);
      similarMatches = result.similarMatches;
    } catch (err) {
      const msg =
        err instanceof AiServiceError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'AI service unavailable.';
      aiWarning = msg;
      aiRetryable = true;
      db.prepare("UPDATE complaints SET ai_status = 'error', ai_error_message = ? WHERE id = ?").run(
        msg,
        complaintId
      );
    }

    const saved = db
      .prepare(
        `SELECT c.*, u.name as reporter_name, u.email as reporter_email, cl.title as cluster_title
         FROM complaints c
         JOIN users u ON c.user_id = u.id
         LEFT JOIN clusters cl ON c.cluster_id = cl.id
         WHERE c.id = ?`
      )
      .get(complaintId) as unknown as RawComplaintRow;

    res.status(201).json({
      complaint: { ...mapComplaintRow(saved, user.role === 'admin'), similarMatches },
      aiWarning,
      aiRetryable,
    });
  }
);

apiRouter.post('/complaints/:id/analyze', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const existing = db
    .prepare('SELECT id, user_id FROM complaints WHERE id = ?')
    .get(req.params.id) as { id: string; user_id: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }
  if (user.role !== 'admin' && existing.user_id !== user.id) {
    res.status(403).json({ error: 'Unauthorized to analyze this complaint.' });
    return;
  }

  try {
    const result = await runComplaintAiPipeline(existing.id);
    const updated = db
      .prepare(
        `SELECT c.*, u.name as reporter_name, u.email as reporter_email, cl.title as cluster_title
         FROM complaints c
         JOIN users u ON c.user_id = u.id
         LEFT JOIN clusters cl ON c.cluster_id = cl.id
         WHERE c.id = ?`
      )
      .get(existing.id) as unknown as RawComplaintRow;

    res.json({
      complaint: { ...mapComplaintRow(updated, user.role === 'admin'), similarMatches: result.similarMatches },
    });
  } catch (err) {
    const statusCode = err instanceof AiServiceError ? err.statusCode : 503;
    const msg = err instanceof Error ? err.message : 'AI analysis failed.';
    db.prepare("UPDATE complaints SET ai_status = 'error', ai_error_message = ? WHERE id = ?").run(
      msg,
      existing.id
    );
    res.status(statusCode).json({ error: msg, aiError: true, retryable: true });
  }
});

apiRouter.patch('/complaints/:id/status', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { status } = req.body ?? {};
  if (typeof status !== 'string' || !VALID_STATUSES.includes(status as ComplaintStatus)) {
    res.status(400).json({ error: 'Invalid status value.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM complaints WHERE id = ?').get(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }

  const now = new Date().toISOString();
  const resolvedAt = status === 'Resolved' ? now : null;
  db.prepare('UPDATE complaints SET status = ?, updated_at = ?, resolved_at = ? WHERE id = ?').run(
    status,
    now,
    resolvedAt,
    req.params.id
  );

  const updated = db
    .prepare(
      `SELECT c.*, u.name as reporter_name, u.email as reporter_email, cl.title as cluster_title
       FROM complaints c
       JOIN users u ON c.user_id = u.id
       LEFT JOIN clusters cl ON c.cluster_id = cl.id
       WHERE c.id = ?`
    )
    .get(req.params.id) as unknown as RawComplaintRow;

  res.json({ complaint: mapComplaintRow(updated, true) });
});

apiRouter.get('/attachments/:id/download', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const row = db
    .prepare(
      `SELECT a.original_name, a.stored_name, a.mime_type, c.user_id
       FROM attachments a
       JOIN complaints c ON a.complaint_id = c.id
       WHERE a.id = ?`
    )
    .get(req.params.id) as
    | { original_name: string; stored_name: string; mime_type: string; user_id: string }
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'Attachment not found.' });
    return;
  }
  if (user.role !== 'admin' && row.user_id !== user.id) {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }

  const resolvedPath = path.resolve(UPLOADS_DIR, row.stored_name);
  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
    res.status(404).json({ error: 'File no longer exists on server.' });
    return;
  }

  res.setHeader('Content-Type', row.mime_type);
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(row.original_name)}"`);
  fs.createReadStream(resolvedPath).pipe(res);
});

// ---------------- CLUSTERS & ROOT-CAUSE ROUTES ----------------

function buildClusterRecords(): ClusterRecord[] {
  const clusterRows = db
    .prepare('SELECT * FROM clusters ORDER BY updated_at DESC')
    .all() as Array<{
    id: string;
    title: string;
    common_category: string;
    affected_location: string;
    identified_problem: string;
    root_cause_hypothesis: string;
    connection_explanation: string;
    supporting_evidence_json: string;
    confidence_score: number;
    affected_users_estimate: string;
    recommended_investigation: string;
    suggested_preventive_action: string;
    recurrence_trend: 'Rising' | 'Stable' | 'Declining';
    review_status: ReviewStatus;
    reviewed_by: string | null;
    reviewed_at: string | null;
    is_demo: number;
    created_at: string;
    updated_at: string;
  }>;

  const complaintStmt = db.prepare(
    `SELECT id, title, description, location, status, ai_priority, created_at, is_demo, similarity_score_to_cluster
     FROM complaints
     WHERE cluster_id = ?
     ORDER BY created_at ASC`
  );

  return clusterRows.map((c) => {
    const linked = complaintStmt.all(c.id) as Array<{
      id: string;
      title: string;
      description: string;
      location: string;
      status: ComplaintStatus;
      ai_priority: 'High' | 'Medium' | 'Low' | null;
      created_at: string;
      is_demo: number;
      similarity_score_to_cluster: number | null;
    }>;

    const firstReportedAt = linked.length > 0 ? linked[0].created_at : c.created_at;
    const mostRecentReportedAt = linked.length > 0 ? linked[linked.length - 1].created_at : c.updated_at;

    return {
      id: c.id,
      title: c.title,
      commonCategory: c.common_category,
      affectedLocation: c.affected_location,
      identifiedProblem: c.identified_problem,
      rootCauseHypothesis: c.root_cause_hypothesis,
      connectionExplanation: c.connection_explanation,
      supportingEvidence: JSON.parse(c.supporting_evidence_json) as string[],
      confidenceScore: c.confidence_score,
      affectedUsersEstimate: c.affected_users_estimate,
      recommendedInvestigation: c.recommended_investigation,
      suggestedPreventiveAction: c.suggested_preventive_action,
      recurrenceTrend: c.recurrence_trend,
      reviewStatus: c.review_status,
      reviewedBy: c.reviewed_by,
      reviewedAt: c.reviewed_at,
      complaintCount: linked.length,
      firstReportedAt,
      mostRecentReportedAt,
      linkedComplaints: linked.map((l) => ({
        id: l.id,
        title: l.title,
        description: l.description,
        location: l.location,
        status: l.status,
        aiPriority: l.ai_priority,
        createdAt: l.created_at,
        isDemo: l.is_demo === 1,
        similarityScore: l.similarity_score_to_cluster,
      })),
      isDemo: c.is_demo === 1,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
    };
  });
}

apiRouter.get('/clusters', requireAdmin, (_req, res) => {
  res.json({ clusters: buildClusterRecords() });
});

apiRouter.post('/clusters/scan', requireAdmin, async (_req, res) => {
  try {
    await ensureEmbeddingsForComplaints();

    const unclustered = db
      .prepare(
        'SELECT id, title, description, user_category, ai_category, location, embedding_json, created_at FROM complaints WHERE cluster_id IS NULL AND embedding_json IS NOT NULL'
      )
      .all() as Array<{
      id: string;
      title: string;
      description: string;
      user_category: string;
      ai_category: string | null;
      location: string;
      embedding_json: string;
      created_at: string;
    }>;

    const assigned = new Set<string>();
    let clustersCreated = 0;

    for (let i = 0; i < unclustered.length; i++) {
      const base = unclustered[i];
      if (assigned.has(base.id)) continue;
      const baseVec = JSON.parse(base.embedding_json) as number[];
      const group = [base];

      for (let j = i + 1; j < unclustered.length; j++) {
        const candidate = unclustered[j];
        if (assigned.has(candidate.id)) continue;
        const candVec = JSON.parse(candidate.embedding_json) as number[];
        const sim = cosineSimilarity(baseVec, candVec);
        const sameLoc = candidate.location.toLowerCase() === base.location.toLowerCase();
        if (sim >= 0.78 || (sameLoc && sim >= 0.72)) {
          group.push(candidate);
        }
      }

      if (group.length >= 2) {
        for (const item of group) assigned.add(item.id);
        const newId = getNextClusterId();
        const cat = base.ai_category || base.user_category;
        const clusterTitle = `${cat} Recurring Pattern — ${base.location}`;
        const rc = await analyzeClusterRootCauseWithGemini({
          clusterTitle,
          commonCategory: cat,
          affectedLocation: base.location,
          complaints: group.map((g) => ({
            id: g.id,
            title: g.title,
            description: g.description,
            location: g.location,
            createdAt: g.created_at,
            status: 'Submitted',
          })),
        });

        const now = new Date().toISOString();
        db.prepare(
          `INSERT INTO clusters (
            id, title, common_category, affected_location, identified_problem,
            root_cause_hypothesis, connection_explanation, supporting_evidence_json,
            confidence_score, affected_users_estimate, recommended_investigation,
            suggested_preventive_action, recurrence_trend, review_status,
            is_demo, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Review', 0, ?, ?)`
        ).run(
          newId,
          clusterTitle,
          cat,
          base.location,
          rc.identifiedProblem,
          rc.rootCauseHypothesis,
          rc.connectionExplanation,
          JSON.stringify(rc.supportingEvidence),
          rc.confidenceScore,
          rc.affectedUsersEstimate,
          rc.recommendedInvestigation,
          rc.suggestedPreventiveAction,
          rc.recurrenceTrend,
          now,
          now
        );

        for (const item of group) {
          const sim = cosineSimilarity(baseVec, JSON.parse(item.embedding_json) as number[]);
          db.prepare('UPDATE complaints SET cluster_id = ?, similarity_score_to_cluster = ? WHERE id = ?').run(
            newId,
            Number(sim.toFixed(4)),
            item.id
          );
        }
        clustersCreated++;
      }
    }

    res.json({
      clustersCreated,
      clusters: buildClusterRecords(),
    });
  } catch (err) {
    const statusCode = err instanceof AiServiceError ? err.statusCode : 503;
    const msg = err instanceof Error ? err.message : 'Clustering scan failed.';
    res.status(statusCode).json({ error: msg, aiError: true, retryable: true });
  }
});

apiRouter.post('/clusters/:id/reanalyze', requireAdmin, async (req, res) => {
  const cluster = db.prepare('SELECT * FROM clusters WHERE id = ?').get(req.params.id) as
    | { id: string; title: string; common_category: string; affected_location: string }
    | undefined;

  if (!cluster) {
    res.status(404).json({ error: 'Cluster not found.' });
    return;
  }

  const linked = db
    .prepare('SELECT id, title, description, location, created_at, status FROM complaints WHERE cluster_id = ?')
    .all(cluster.id) as Array<{
    id: string;
    title: string;
    description: string;
    location: string;
    created_at: string;
    status: string;
  }>;

  if (linked.length === 0) {
    res.status(400).json({ error: 'Cluster has no linked complaints to analyze.' });
    return;
  }

  try {
    const rc = await analyzeClusterRootCauseWithGemini({
      clusterTitle: cluster.title,
      commonCategory: cluster.common_category,
      affectedLocation: cluster.affected_location,
      complaints: linked.map((l) => ({
        id: l.id,
        title: l.title,
        description: l.description,
        location: l.location,
        createdAt: l.created_at,
        status: l.status,
      })),
    });

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE clusters
       SET identified_problem = ?, root_cause_hypothesis = ?, connection_explanation = ?,
           supporting_evidence_json = ?, confidence_score = ?, affected_users_estimate = ?,
           recommended_investigation = ?, suggested_preventive_action = ?, recurrence_trend = ?,
           updated_at = ?
       WHERE id = ?`
    ).run(
      rc.identifiedProblem,
      rc.rootCauseHypothesis,
      rc.connectionExplanation,
      JSON.stringify(rc.supportingEvidence),
      rc.confidenceScore,
      rc.affectedUsersEstimate,
      rc.recommendedInvestigation,
      rc.suggestedPreventiveAction,
      rc.recurrenceTrend,
      now,
      cluster.id
    );

    const all = buildClusterRecords();
    res.json({ cluster: all.find((c) => c.id === cluster.id) });
  } catch (err) {
    const statusCode = err instanceof AiServiceError ? err.statusCode : 503;
    const msg = err instanceof Error ? err.message : 'Root-cause analysis failed.';
    res.status(statusCode).json({ error: msg, aiError: true, retryable: true });
  }
});

apiRouter.patch('/clusters/:id/review', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { reviewStatus } = req.body ?? {};
  const allowed: ReviewStatus[] = ['Pending Review', 'Approved', 'Rejected', 'Needs Revision'];
  if (typeof reviewStatus !== 'string' || !allowed.includes(reviewStatus as ReviewStatus)) {
    res.status(400).json({ error: 'Invalid reviewStatus.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM clusters WHERE id = ?').get(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Cluster not found.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE clusters SET review_status = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?').run(
    reviewStatus,
    req.authUser!.name,
    now,
    now,
    req.params.id
  );

  const all = buildClusterRecords();
  res.json({ cluster: all.find((c) => c.id === req.params.id) });
});

// ---------------- PREVENTIVE ACTIONS ROUTES ----------------

function listPreventiveActions(): PreventiveActionRecord[] {
  const rows = db
    .prepare(
      `SELECT pa.*, cl.title as cluster_title
       FROM preventive_actions pa
       LEFT JOIN clusters cl ON pa.cluster_id = cl.id
       ORDER BY pa.created_at DESC`
    )
    .all() as Array<{
    id: string;
    cluster_id: string | null;
    cluster_title: string | null;
    title: string;
    description: string;
    department: string;
    deadline: string;
    progress_percent: number;
    status: ActionStatus;
    verification_notes: string | null;
    post_action_recurrence_count: number;
    assigned_by: string;
    verified_by: string | null;
    verified_at: string | null;
    is_demo: number;
    created_at: string;
    updated_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    clusterId: r.cluster_id,
    clusterTitle: r.cluster_title,
    title: r.title,
    description: r.description,
    department: r.department,
    deadline: r.deadline,
    progressPercent: r.progress_percent,
    status: r.status,
    verificationNotes: r.verification_notes,
    postActionRecurrenceCount: r.post_action_recurrence_count,
    assignedBy: r.assigned_by,
    verifiedBy: r.verified_by,
    verifiedAt: r.verified_at,
    isDemo: r.is_demo === 1,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

apiRouter.get('/actions', requireAdmin, (_req, res) => {
  res.json({ actions: listPreventiveActions() });
});

apiRouter.post('/actions', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { clusterId, title, description, department, deadline } = req.body ?? {};
  if (
    typeof title !== 'string' ||
    title.trim().length < 4 ||
    typeof description !== 'string' ||
    description.trim().length < 8 ||
    typeof department !== 'string' ||
    !department.trim() ||
    typeof deadline !== 'string' ||
    !deadline.trim()
  ) {
    res.status(400).json({ error: 'Title, description, department, and deadline are required.' });
    return;
  }

  const newId = getNextActionId();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO preventive_actions (
      id, cluster_id, title, description, department, deadline,
      progress_percent, status, post_action_recurrence_count, assigned_by, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, 'Assigned', 0, ?, 0, ?, ?)`
  ).run(
    newId,
    typeof clusterId === 'string' && clusterId ? clusterId : null,
    title.trim(),
    description.trim(),
    department.trim(),
    deadline.trim(),
    req.authUser!.name,
    now,
    now
  );

  const created = listPreventiveActions().find((a) => a.id === newId);
  res.status(201).json({ action: created });
});

apiRouter.patch('/actions/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
  const existing = db.prepare('SELECT * FROM preventive_actions WHERE id = ?').get(req.params.id) as
    | { id: string; progress_percent: number; status: ActionStatus; verification_notes: string | null }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Preventive action not found.' });
    return;
  }

  const { progressPercent, status, department, deadline, verificationNotes } = req.body ?? {};
  const allowedStatuses: ActionStatus[] = ['Assigned', 'In Progress', 'Implemented', 'Verified Resolved'];

  const nextStatus =
    typeof status === 'string' && allowedStatuses.includes(status as ActionStatus)
      ? (status as ActionStatus)
      : existing.status;

  let nextProgress =
    typeof progressPercent === 'number' && !Number.isNaN(progressPercent)
      ? Math.min(100, Math.max(0, Math.round(progressPercent)))
      : existing.progress_percent;

  if (nextStatus === 'Verified Resolved' || nextStatus === 'Implemented') {
    nextProgress = 100;
  }

  const now = new Date().toISOString();
  const verifiedBy = nextStatus === 'Verified Resolved' ? req.authUser!.name : null;
  const verifiedAt = nextStatus === 'Verified Resolved' ? now : null;

  db.prepare(
    `UPDATE preventive_actions
     SET progress_percent = ?, status = ?,
         department = COALESCE(?, department),
         deadline = COALESCE(?, deadline),
         verification_notes = COALESCE(?, verification_notes),
         verified_by = COALESCE(?, verified_by),
         verified_at = COALESCE(?, verified_at),
         updated_at = ?
     WHERE id = ?`
  ).run(
    nextProgress,
    nextStatus,
    typeof department === 'string' && department.trim() ? department.trim() : null,
    typeof deadline === 'string' && deadline.trim() ? deadline.trim() : null,
    typeof verificationNotes === 'string' ? verificationNotes.trim() : null,
    verifiedBy,
    verifiedAt,
    now,
    req.params.id
  );

  const updated = listPreventiveActions().find((a) => a.id === req.params.id);
  res.json({ action: updated });
});

// ---------------- ANALYTICS & REPORTS ----------------

function computeDashboardAnalytics(): DashboardAnalytics {
  const complaints = db
    .prepare('SELECT id, user_category, ai_category, ai_priority, location, status, cluster_id, created_at, resolved_at FROM complaints')
    .all() as Array<{
    id: string;
    user_category: string;
    ai_category: string | null;
    ai_priority: string | null;
    location: string;
    status: string;
    cluster_id: string | null;
    created_at: string;
    resolved_at: string | null;
  }>;

  const totalComplaints = complaints.length;
  const resolvedRows = complaints.filter((c) => c.status === 'Resolved');
  const resolvedComplaints = resolvedRows.length;
  const pendingComplaints = totalComplaints - resolvedComplaints;
  const repeatedComplaints = complaints.filter((c) => c.cluster_id !== null).length;
  const highPriorityComplaints = complaints.filter((c) => c.ai_priority === 'High').length;

  let avgResolutionHours = 0;
  if (resolvedRows.length > 0) {
    const totalHours = resolvedRows.reduce((acc, c) => {
      if (!c.resolved_at) return acc;
      const diff = new Date(c.resolved_at).getTime() - new Date(c.created_at).getTime();
      return acc + Math.max(1, diff / (1000 * 60 * 60));
    }, 0);
    avgResolutionHours = Math.round(totalHours / resolvedRows.length);
  }

  const clusters = buildClusterRecords();
  const actions = listPreventiveActions();

  const catMap = new Map<string, { total: number; resolved: number; repeated: number }>();
  for (const c of complaints) {
    const cat = c.ai_category || c.user_category;
    const entry = catMap.get(cat) ?? { total: 0, resolved: 0, repeated: 0 };
    entry.total += 1;
    if (c.status === 'Resolved') entry.resolved += 1;
    if (c.cluster_id) entry.repeated += 1;
    catMap.set(cat, entry);
  }
  const categoryBreakdown = Array.from(catMap.entries())
    .map(([category, v]) => ({ category, ...v }))
    .sort((a, b) => b.total - a.total);

  const locMap = new Map<string, { total: number; highPriority: number; repeated: number }>();
  for (const c of complaints) {
    const entry = locMap.get(c.location) ?? { total: 0, highPriority: 0, repeated: 0 };
    entry.total += 1;
    if (c.ai_priority === 'High') entry.highPriority += 1;
    if (c.cluster_id) entry.repeated += 1;
    locMap.set(c.location, entry);
  }
  const locationTrends = Array.from(locMap.entries())
    .map(([location, v]) => ({ location, ...v }))
    .sort((a, b) => b.total - a.total);

  const rcMap = new Map<string, { clusters: number; confSum: number }>();
  for (const cl of clusters) {
    const entry = rcMap.get(cl.commonCategory) ?? { clusters: 0, confSum: 0 };
    entry.clusters += 1;
    entry.confSum += cl.confidenceScore;
    rcMap.set(cl.commonCategory, entry);
  }
  const rootCauseDistribution = Array.from(rcMap.entries()).map(([category, v]) => ({
    category,
    clusters: v.clusters,
    avgConfidence: Math.round(v.confSum / v.clusters),
  }));

  // Group by week-of-month or YYYY-MM-DD bucket
  const weekBuckets = new Map<string, { newComplaints: number; repeatClustered: number; resolved: number }>();
  for (const c of complaints) {
    const d = new Date(c.created_at);
    const month = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    const week = Math.min(4, Math.floor((d.getUTCDate() - 1) / 7) + 1);
    const key = `${month} W${week}`;
    const entry = weekBuckets.get(key) ?? { newComplaints: 0, repeatClustered: 0, resolved: 0 };
    entry.newComplaints += 1;
    if (c.cluster_id) entry.repeatClustered += 1;
    if (c.status === 'Resolved') entry.resolved += 1;
    weekBuckets.set(key, entry);
  }
  const recurrenceTrends = Array.from(weekBuckets.entries()).map(([period, v]) => ({ period, ...v }));

  const deptMap = new Map<
    string,
    { assigned: number; verified: number; progSum: number; postActionRecurrences: number }
  >();
  for (const a of actions) {
    const entry = deptMap.get(a.department) ?? {
      assigned: 0,
      verified: 0,
      progSum: 0,
      postActionRecurrences: 0,
    };
    entry.assigned += 1;
    if (a.status === 'Verified Resolved') entry.verified += 1;
    entry.progSum += a.progressPercent;
    entry.postActionRecurrences += a.postActionRecurrenceCount;
    deptMap.set(a.department, entry);
  }
  const departmentPerformance = Array.from(deptMap.entries()).map(([department, v]) => ({
    department,
    assigned: v.assigned,
    verified: v.verified,
    avgProgress: Math.round(v.progSum / v.assigned),
    postActionRecurrences: v.postActionRecurrences,
  }));

  return {
    summary: {
      totalComplaints,
      resolvedComplaints,
      pendingComplaints,
      repeatedComplaints,
      highPriorityComplaints,
      avgResolutionHours,
      activeClusters: clusters.length,
      verifiedActions: actions.filter((a) => a.status === 'Verified Resolved').length,
    },
    categoryBreakdown,
    locationTrends,
    rootCauseDistribution,
    recurrenceTrends,
    departmentPerformance,
  };
}

apiRouter.get('/analytics', requireAdmin, (_req, res) => {
  res.json({ analytics: computeDashboardAnalytics() });
});

apiRouter.get('/reports', requireAdmin, (_req, res) => {
  const rows = db
    .prepare('SELECT id, title, period_label, generated_by, report_json, created_at FROM ai_reports ORDER BY created_at DESC')
    .all() as Array<{
    id: string;
    title: string;
    period_label: string;
    generated_by: string;
    report_json: string;
    created_at: string;
  }>;

  const reports = rows.map((r) => JSON.parse(r.report_json) as AiExecutiveReport);
  res.json({ reports });
});

apiRouter.post('/reports/generate', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const { periodLabel } = req.body ?? {};
  const label = typeof periodLabel === 'string' && periodLabel.trim() ? periodLabel.trim() : 'Q4 2026 Operational Audit';

  const analytics = computeDashboardAnalytics();
  const clusters = buildClusterRecords();

  try {
    const aiContent = await generateExecutiveReportWithGemini({
      periodLabel: label,
      summary: {
        totalComplaints: analytics.summary.totalComplaints,
        resolvedComplaints: analytics.summary.resolvedComplaints,
        pendingComplaints: analytics.summary.pendingComplaints,
        repeatedComplaints: analytics.summary.repeatedComplaints,
        highPriorityComplaints: analytics.summary.highPriorityComplaints,
        avgResolutionHours: analytics.summary.avgResolutionHours,
      },
      clusters: clusters.map((c) => ({
        title: c.title,
        affectedLocation: c.affectedLocation,
        complaintCount: c.complaintCount,
        recurrenceTrend: c.recurrenceTrend,
        rootCauseHypothesis: c.rootCauseHypothesis,
        confidenceScore: c.confidenceScore,
        reviewStatus: c.reviewStatus,
        suggestedPreventiveAction: c.suggestedPreventiveAction,
      })),
      departments: analytics.departmentPerformance,
    });

    const reportId = `RPT-2026-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const now = new Date().toISOString();

    const fullReport: AiExecutiveReport = {
      id: reportId,
      title: `GrievanceIQ Root-Cause & Prevention Report — ${label}`,
      periodLabel: label,
      generatedBy: req.authUser!.name,
      createdAt: now,
      executiveSummary: aiContent.executiveSummary,
      complaintStatisticsSummary: {
        totalComplaints: analytics.summary.totalComplaints,
        resolvedComplaints: analytics.summary.resolvedComplaints,
        pendingComplaints: analytics.summary.pendingComplaints,
        repeatedComplaints: analytics.summary.repeatedComplaints,
        highPriorityComplaints: analytics.summary.highPriorityComplaints,
        avgResolutionHours: analytics.summary.avgResolutionHours,
      },
      recurringPatterns: aiContent.recurringPatterns,
      rootCauseHypotheses: clusters.map((c) => ({
        clusterTitle: c.title,
        hypothesis: c.rootCauseHypothesis,
        confidenceScore: c.confidenceScore,
        reviewStatus: c.reviewStatus,
      })),
      preventiveRecommendations: aiContent.preventiveRecommendations,
      departmentPerformance: aiContent.departmentPerformance,
      historicalComparison: aiContent.historicalComparison,
    };

    db.prepare(
      'INSERT INTO ai_reports (id, title, period_label, generated_by, report_json, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(reportId, fullReport.title, label, req.authUser!.name, JSON.stringify(fullReport), now);

    res.status(201).json({ report: fullReport });
  } catch (err) {
    const statusCode = err instanceof AiServiceError ? err.statusCode : 503;
    const msg = err instanceof Error ? err.message : 'Report generation failed.';
    res.status(statusCode).json({ error: msg, aiError: true, retryable: true });
  }
});
