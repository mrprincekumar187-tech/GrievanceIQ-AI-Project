import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import crypto from 'node:crypto';

const dbPath = path.resolve(process.cwd(), 'grievanceiq.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('citizen', 'admin')),
      sector TEXT NOT NULL DEFAULT 'Sector A',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clusters (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      common_category TEXT NOT NULL,
      affected_location TEXT NOT NULL,
      identified_problem TEXT NOT NULL,
      root_cause_hypothesis TEXT NOT NULL,
      connection_explanation TEXT NOT NULL,
      supporting_evidence_json TEXT NOT NULL,
      confidence_score REAL NOT NULL,
      affected_users_estimate TEXT NOT NULL,
      recommended_investigation TEXT NOT NULL,
      suggested_preventive_action TEXT NOT NULL,
      recurrence_trend TEXT NOT NULL CHECK (recurrence_trend IN ('Rising', 'Stable', 'Declining')),
      review_status TEXT NOT NULL CHECK (review_status IN ('Pending Review', 'Approved', 'Rejected', 'Needs Revision')),
      reviewed_by TEXT,
      reviewed_at TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      user_category TEXT NOT NULL,
      ai_category TEXT,
      ai_priority TEXT CHECK (ai_priority IN ('High', 'Medium', 'Low')),
      ai_confidence REAL,
      ai_summary TEXT,
      ai_connection_note TEXT,
      ai_status TEXT NOT NULL DEFAULT 'pending_retry' CHECK (ai_status IN ('analyzed', 'pending_retry', 'error')),
      ai_error_message TEXT,
      location TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Submitted', 'Under Review', 'In Progress', 'Resolved', 'Reopened')),
      cluster_id TEXT,
      similarity_score_to_cluster REAL,
      embedding_json TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      resolved_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (cluster_id) REFERENCES clusters(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY,
      complaint_id TEXT NOT NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS preventive_actions (
      id TEXT PRIMARY KEY,
      cluster_id TEXT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      department TEXT NOT NULL,
      deadline TEXT NOT NULL,
      progress_percent INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK (status IN ('Assigned', 'In Progress', 'Implemented', 'Verified Resolved')),
      verification_notes TEXT,
      post_action_recurrence_count INTEGER NOT NULL DEFAULT 0,
      assigned_by TEXT NOT NULL,
      verified_by TEXT,
      verified_at TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (cluster_id) REFERENCES clusters(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS ai_reports (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      period_label TEXT NOT NULL,
      generated_by TEXT NOT NULL,
      report_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_complaints_user ON complaints(user_id);
    CREATE INDEX IF NOT EXISTS idx_complaints_cluster ON complaints(cluster_id);
    CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
    CREATE INDEX IF NOT EXISTS idx_complaints_location ON complaints(location);
  `);

  seedDemoData();
}

function hashSeedPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function seedDemoData() {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM complaints').get() as { cnt: number };
  if (countRow.cnt > 0) return;

  // Create demo citizen reporter accounts (non-privileged citizen accounts only; admin is claimed or env-passcode verified)
  const demoUsers = [
    { id: 'usr-demo-1', name: 'Ananya Verma (DEMO)', email: 'ananya.demo@civic.local', role: 'citizen', sector: 'Sector A' },
    { id: 'usr-demo-2', name: 'Rohan Mehta (DEMO)', email: 'rohan.demo@civic.local', role: 'citizen', sector: 'Sector A' },
    { id: 'usr-demo-3', name: 'Priya Nair (DEMO)', email: 'priya.demo@civic.local', role: 'citizen', sector: 'Sector C' },
    { id: 'usr-demo-4', name: 'Vikram Singh (DEMO)', email: 'vikram.demo@civic.local', role: 'citizen', sector: 'Sector B' },
    { id: 'usr-demo-5', name: 'Meera Kulkarni (DEMO)', email: 'meera.demo@civic.local', role: 'citizen', sector: 'Sector D' },
  ];

  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (id, name, email, password_hash, role, sector, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const demoPassHash = hashSeedPassword(crypto.randomBytes(24).toString('hex'));
  for (const u of demoUsers) {
    insertUser.run(u.id, u.name, u.email, demoPassHash, u.role, u.sector, '2026-10-15T08:00:00.000Z');
  }

  const demoClusters = [
    {
      id: 'CLU-2026-01',
      title: 'Sector A Prolonged Water Supply Disruption',
      common_category: 'Water supply',
      affected_location: 'Sector A',
      identified_problem: 'Sustained zero-pressure and multi-day potable water outage across Sector A residential blocks.',
      root_cause_hypothesis: 'Hypothesis: A primary distribution gate valve or trunk feeder line serving Sector A East Booster Station may have failed or been throttled due to pressure loss from a subsurface main leak.',
      connection_explanation: 'All four complaints describe absent or critically low municipal water flow concentrated in Sector A within a 96-hour window, matching upstream trunk isolation symptoms rather than isolated household plumbing.',
      supporting_evidence_json: JSON.stringify([
        'GRV-2026-1001 reports complete unavailability in Sector A starting Nov 18.',
        'GRV-2026-1002 confirms broader neighborhood water shortages across Sector A households.',
        'GRV-2026-1003 specifies continuous 3-day outage duration in Sector A.',
        'GRV-2026-1004 notes residual zero pressure at Block 4 upper-floor lines.'
      ]),
      confidence_score: 91,
      affected_users_estimate: 'Approx. 1,400 households across Sector A Blocks 1-6',
      recommended_investigation: 'Dispatch Municipal Water Authority telemetry crew to inspect Main Valve Chamber V-14 and run acoustic leak detection along Sector A trunk pipeline.',
      suggested_preventive_action: 'Install automated line-pressure transducers at Sector A booster nodes with threshold alerting and scheduled valve actuation audits.',
      recurrence_trend: 'Rising',
      review_status: 'Approved',
      reviewed_by: 'System Seed Review',
      reviewed_at: '2026-11-22T10:30:00.000Z',
      created_at: '2026-11-19T09:00:00.000Z',
      updated_at: '2026-11-28T11:00:00.000Z',
    },
    {
      id: 'CLU-2026-02',
      title: 'Sector C Evening Feeder Voltage Instability',
      common_category: 'Electricity',
      affected_location: 'Sector C',
      identified_problem: 'Repeated nighttime feeder tripping and severe voltage sags damaging household appliances in Sector C.',
      root_cause_hypothesis: 'Hypothesis: Distribution Transformer T-09 in Sector C may be experiencing thermal overload during 19:00-22:30 peak residential load due to unbalanced phase allocation.',
      connection_explanation: 'Three independent complaints cite recurring power trips and dimming voltage specifically between 19:00 and 23:00 in Sector C.',
      supporting_evidence_json: JSON.stringify([
        'GRV-2026-1005 logs nightly 20:00 trips on Sector C Feeder 3.',
        'GRV-2026-1006 documents voltage drop below 165V in Sector C Lane 2.',
        'GRV-2026-1007 reports burnt motor windings linked to sudden phase surge in Sector C.'
      ]),
      confidence_score: 86,
      affected_users_estimate: 'Approx. 620 residential and small-shop meters in Sector C',
      recommended_investigation: 'Conduct 24-hour clamp-meter phase load logging and oil thermal imaging on Substation Transformer T-09.',
      suggested_preventive_action: 'Rebalance single-phase lateral loads across Feeder 3 and upgrade automatic tap-changer relay protection.',
      recurrence_trend: 'Stable',
      review_status: 'Pending Review',
      reviewed_by: null,
      reviewed_at: null,
      created_at: '2026-11-12T18:00:00.000Z',
      updated_at: '2026-11-25T14:20:00.000Z',
    },
    {
      id: 'CLU-2026-03',
      title: 'Sector B Ring Road Drainage & Pavement Erosion',
      common_category: 'Road maintenance',
      affected_location: 'Sector B',
      identified_problem: 'Rapidly widening asphalt craters and standing stormwater near Sector B Ring Road Junction.',
      root_cause_hypothesis: 'Hypothesis: Blocked culvert inlet grates at Ring Road East may be forcing stormwater across the roadbed sub-base, accelerating asphalt delamination under heavy transit loads.',
      connection_explanation: 'Complaints from commuters and ward residents pinpoint the exact 300m Ring Road corridor in Sector B, linking clogged drainage with recurring pothole formation.',
      supporting_evidence_json: JSON.stringify([
        'GRV-2026-1008 warns of 18cm-deep potholes causing two-wheeler skids at Sector B Ring Road.',
        'GRV-2026-1009 identifies collapsed storm drain grate retaining runoff over the carriageway.',
        'GRV-2026-1010 notes repeat cold-patch failure within two weeks of previous repair.'
      ]),
      confidence_score: 88,
      affected_users_estimate: 'Daily commuters (~8,500 vehicles/day) on Sector B Ring Road',
      recommended_investigation: 'Inspect storm culvert outfall clearance and test road sub-base moisture saturation before resurfacing.',
      suggested_preventive_action: 'Clear and widen storm culvert catch-basins, reconstruct sub-base compaction, and apply hot-mix asphalt seal rather than temporary cold patching.',
      recurrence_trend: 'Rising',
      review_status: 'Approved',
      reviewed_by: 'System Seed Review',
      reviewed_at: '2026-11-20T16:15:00.000Z',
      created_at: '2026-11-05T07:30:00.000Z',
      updated_at: '2026-11-26T09:45:00.000Z',
    },
    {
      id: 'CLU-2026-04',
      title: 'Market Ward 4 Solid Waste Collection Bottleneck',
      common_category: 'Waste management',
      affected_location: 'Market Ward 4',
      identified_problem: 'Overflowing commercial waste compactor stations and missed early-morning collection cycles.',
      root_cause_hypothesis: 'Hypothesis: Route 7 compactor truck capacity may no longer match Market Ward 4 seasonal vendor volume, or shift handoffs at 06:00 are delayed at the transfer depot.',
      connection_explanation: 'Both complaints report overflow around the identical Market Ward 4 central alley bin bank after 10:00 AM.',
      supporting_evidence_json: JSON.stringify([
        'GRV-2026-1011 reports uncollected organic market refuse overflowing onto pedestrian walkway.',
        'GRV-2026-1012 documents three consecutive missed 06:30 pickup sweeps in Market Ward 4.'
      ]),
      confidence_score: 79,
      affected_users_estimate: '140 market stalls and adjacent Ward 4 residents',
      recommended_investigation: 'Audit GPS dispatch logs for Sanitation Route 7 and measure daily tonnage at Market Ward 4 transfer point.',
      suggested_preventive_action: 'Add a secondary midday dry-waste sweep on market days and install bin-fill ultrasonic sensors.',
      recurrence_trend: 'Declining',
      review_status: 'Approved',
      reviewed_by: 'System Seed Review',
      reviewed_at: '2026-11-17T12:00:00.000Z',
      created_at: '2026-10-28T11:00:00.000Z',
      updated_at: '2026-11-24T15:30:00.000Z',
    },
  ];

  const insertCluster = db.prepare(`
    INSERT INTO clusters (
      id, title, common_category, affected_location, identified_problem,
      root_cause_hypothesis, connection_explanation, supporting_evidence_json,
      confidence_score, affected_users_estimate, recommended_investigation,
      suggested_preventive_action, recurrence_trend, review_status,
      reviewed_by, reviewed_at, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  for (const c of demoClusters) {
    insertCluster.run(
      c.id, c.title, c.common_category, c.affected_location, c.identified_problem,
      c.root_cause_hypothesis, c.connection_explanation, c.supporting_evidence_json,
      c.confidence_score, c.affected_users_estimate, c.recommended_investigation,
      c.suggested_preventive_action, c.recurrence_trend, c.review_status,
      c.reviewed_by, c.reviewed_at, c.created_at, c.updated_at
    );
  }

  const demoComplaints = [
    // Sector A Water Supply Cluster (CLU-2026-01)
    {
      id: 'GRV-2026-1001',
      user_id: 'usr-demo-1',
      title: 'Water supply is unavailable in Sector A',
      description: 'Municipal water supply has been completely unavailable in Sector A Block 2 since yesterday morning. No tanker schedule was announced.',
      user_category: 'Water supply',
      ai_category: 'Water supply',
      ai_priority: 'High',
      ai_confidence: 96,
      ai_summary: 'Total municipal water outage reported in Sector A Block 2.',
      ai_connection_note: 'Matches Sector A trunk distribution disruption pattern.',
      location: 'Sector A',
      status: 'In Progress',
      cluster_id: 'CLU-2026-01',
      similarity: 0.94,
      created_at: '2026-11-18T08:15:00.000Z',
      updated_at: '2026-11-20T10:00:00.000Z',
      resolved_at: null,
    },
    {
      id: 'GRV-2026-1002',
      user_id: 'usr-demo-2',
      title: 'Residents are facing water shortages in Sector A',
      description: 'Multiple families in Sector A East are facing severe drinking water shortages. Morning supply window passed with dry taps.',
      user_category: 'Water supply',
      ai_category: 'Water supply',
      ai_priority: 'High',
      ai_confidence: 95,
      ai_summary: 'Widespread household drinking water shortage in Sector A East.',
      ai_connection_note: 'Semantically aligned with Sector A supply outage cluster.',
      location: 'Sector A',
      status: 'Under Review',
      cluster_id: 'CLU-2026-01',
      similarity: 0.92,
      created_at: '2026-11-19T07:40:00.000Z',
      updated_at: '2026-11-21T09:10:00.000Z',
      resolved_at: null,
    },
    {
      id: 'GRV-2026-1003',
      user_id: 'usr-demo-1',
      title: 'Water has not been supplied for three days in Sector A',
      description: 'Water has not been supplied for three consecutive days in Sector A residential zone. Storage tanks are empty and sanitation is impacted.',
      user_category: 'Water supply',
      ai_category: 'Water supply',
      ai_priority: 'High',
      ai_confidence: 97,
      ai_summary: '72-hour continuous water outage affecting sanitation in Sector A.',
      ai_connection_note: 'Escalating duration of the same Sector A distribution fault.',
      location: 'Sector A',
      status: 'Submitted',
      cluster_id: 'CLU-2026-01',
      similarity: 0.95,
      created_at: '2026-11-21T09:30:00.000Z',
      updated_at: '2026-11-21T09:30:00.000Z',
      resolved_at: null,
    },
    {
      id: 'GRV-2026-1004',
      user_id: 'usr-demo-2',
      title: 'Zero water pressure in Sector A Block 4 apartments',
      description: 'Overhead sumps cannot fill because municipal line pressure in Sector A Block 4 dropped to zero since Tuesday.',
      user_category: 'Water supply',
      ai_category: 'Water supply',
      ai_priority: 'High',
      ai_confidence: 91,
      ai_summary: 'Zero municipal line pressure preventing sump refill in Sector A Block 4.',
      ai_connection_note: 'Consistent with Sector A booster pressure loss.',
      location: 'Sector A',
      status: 'Under Review',
      cluster_id: 'CLU-2026-01',
      similarity: 0.89,
      created_at: '2026-11-22T11:20:00.000Z',
      updated_at: '2026-11-23T08:00:00.000Z',
      resolved_at: null,
    },
    // Sector C Electricity Cluster (CLU-2026-02)
    {
      id: 'GRV-2026-1005',
      user_id: 'usr-demo-3',
      title: 'Nightly feeder power tripping in Sector C',
      description: 'Electricity trips 4-5 times every night after 8 PM along Sector C Feeder 3, disrupting study and medical equipment.',
      user_category: 'Electricity',
      ai_category: 'Electricity',
      ai_priority: 'High',
      ai_confidence: 93,
      ai_summary: 'Recurring peak-hour feeder tripping in Sector C after 20:00.',
      ai_connection_note: 'Matches Sector C Transformer T-09 peak overload pattern.',
      location: 'Sector C',
      status: 'In Progress',
      cluster_id: 'CLU-2026-02',
      similarity: 0.91,
      created_at: '2026-11-12T20:15:00.000Z',
      updated_at: '2026-11-14T11:00:00.000Z',
      resolved_at: null,
    },
    {
      id: 'GRV-2026-1006',
      user_id: 'usr-demo-3',
      title: 'Severe voltage drop in Sector C Lane 2',
      description: 'Voltage drops below 165V between 7 PM and 10 PM in Sector C Lane 2, causing refrigerators and pumps to stall.',
      user_category: 'Electricity',
      ai_category: 'Electricity',
      ai_priority: 'Medium',
      ai_confidence: 89,
      ai_summary: 'Evening brownouts below 165V in Sector C Lane 2.',
      ai_connection_note: 'Co-occurs with Sector C Feeder 3 peak load window.',
      location: 'Sector C',
      status: 'Under Review',
      cluster_id: 'CLU-2026-02',
      similarity: 0.87,
      created_at: '2026-11-16T19:45:00.000Z',
      updated_at: '2026-11-18T10:00:00.000Z',
      resolved_at: null,
    },
    {
      id: 'GRV-2026-1007',
      user_id: 'usr-demo-3',
      title: 'Appliance damage from Sector C phase surge',
      description: 'Sudden high-voltage rebound after feeder auto-reclose burned out water motor windings in Sector C.',
      user_category: 'Electricity',
      ai_category: 'Electricity',
      ai_priority: 'High',
      ai_confidence: 90,
      ai_summary: 'Post-trip voltage surge causing hardware damage in Sector C.',
      ai_connection_note: 'Linked to Sector C evening feeder instability.',
      location: 'Sector C',
      status: 'Submitted',
      cluster_id: 'CLU-2026-02',
      similarity: 0.85,
      created_at: '2026-11-24T21:10:00.000Z',
      updated_at: '2026-11-24T21:10:00.000Z',
      resolved_at: null,
    },
    // Sector B Road Maintenance Cluster (CLU-2026-03)
    {
      id: 'GRV-2026-1008',
      user_id: 'usr-demo-4',
      title: 'Deep potholes at Sector B Ring Road Junction',
      description: 'Large craters over 18 cm deep have formed near Sector B Ring Road Junction, causing frequent two-wheeler accidents.',
      user_category: 'Road maintenance',
      ai_category: 'Road maintenance',
      ai_priority: 'High',
      ai_confidence: 94,
      ai_summary: 'Hazardous deep potholes causing commuter safety incidents in Sector B.',
      ai_connection_note: 'Matches Sector B Ring Road sub-base erosion cluster.',
      location: 'Sector B',
      status: 'In Progress',
      cluster_id: 'CLU-2026-03',
      similarity: 0.92,
      created_at: '2026-11-05T08:00:00.000Z',
      updated_at: '2026-11-08T14:00:00.000Z',
      resolved_at: null,
    },
    {
      id: 'GRV-2026-1009',
      user_id: 'usr-demo-4',
      title: 'Collapsed storm drain flooding Sector B Ring Road',
      description: 'Broken storm drain grate at Ring Road East blocks runoff so water pools across two traffic lanes in Sector B.',
      user_category: 'Road maintenance',
      ai_category: 'Road maintenance',
      ai_priority: 'High',
      ai_confidence: 92,
      ai_summary: 'Damaged storm drain causing chronic carriageway flooding in Sector B.',
      ai_connection_note: 'Probable driver of asphalt erosion at Ring Road Junction.',
      location: 'Sector B',
      status: 'Resolved',
      cluster_id: 'CLU-2026-03',
      similarity: 0.88,
      created_at: '2026-11-09T10:15:00.000Z',
      updated_at: '2026-11-14T16:30:00.000Z',
      resolved_at: '2026-11-14T16:30:00.000Z',
    },
    {
      id: 'GRV-2026-1010',
      user_id: 'usr-demo-4',
      title: 'Repeat pothole failure after cold patch on Sector B Ring Road',
      description: 'The gravel cold patch laid two weeks ago washed out again after light rain, reopening the same crater.',
      user_category: 'Road maintenance',
      ai_category: 'Road maintenance',
      ai_priority: 'Medium',
      ai_confidence: 91,
      ai_summary: 'Temporary patch failure indicating underlying drainage/sub-base issue.',
      ai_connection_note: 'Direct recurrence of Sector B Ring Road pavement erosion.',
      location: 'Sector B',
      status: 'Reopened',
      cluster_id: 'CLU-2026-03',
      similarity: 0.90,
      created_at: '2026-11-25T09:05:00.000Z',
      updated_at: '2026-11-26T09:45:00.000Z',
      resolved_at: null,
    },
    // Market Ward 4 Waste Management Cluster (CLU-2026-04)
    {
      id: 'GRV-2026-1011',
      user_id: 'usr-demo-5',
      title: 'Overflowing compactor bins in Market Ward 4',
      description: 'Central alley waste bins in Market Ward 4 overflow daily onto pedestrian paths, creating odor and hygiene hazards.',
      user_category: 'Waste management',
      ai_category: 'Waste management',
      ai_priority: 'Medium',
      ai_confidence: 92,
      ai_summary: 'Daily commercial refuse overflow in Market Ward 4.',
      ai_connection_note: 'Matches Route 7 collection capacity bottleneck.',
      location: 'Market Ward 4',
      status: 'Resolved',
      cluster_id: 'CLU-2026-04',
      similarity: 0.91,
      created_at: '2026-10-28T11:30:00.000Z',
      updated_at: '2026-11-01T15:00:00.000Z',
      resolved_at: '2026-11-01T15:00:00.000Z',
    },
    {
      id: 'GRV-2026-1012',
      user_id: 'usr-demo-5',
      title: 'Missed morning garbage collection in Market Ward 4',
      description: 'Sanitation truck missed the 6:30 AM collection sweep three times this week at Market Ward 4 vendor gate.',
      user_category: 'Waste management',
      ai_category: 'Waste management',
      ai_priority: 'Medium',
      ai_confidence: 90,
      ai_summary: 'Repeatedly skipped morning collection schedule in Market Ward 4.',
      ai_connection_note: 'Aligned with Market Ward 4 Route 7 bottleneck.',
      location: 'Market Ward 4',
      status: 'Resolved',
      cluster_id: 'CLU-2026-04',
      similarity: 0.89,
      created_at: '2026-11-04T09:00:00.000Z',
      updated_at: '2026-11-06T12:20:00.000Z',
      resolved_at: '2026-11-06T12:20:00.000Z',
    },
    // Public transport (standalone/resolved/pending)
    {
      id: 'GRV-2026-1013',
      user_id: 'usr-demo-4',
      title: 'Peak-hour Route 42 bus delays at Central Transit Hub',
      description: 'Route 42 commuter buses depart 25-35 minutes behind schedule between 8 AM and 9:30 AM, causing severe platform crowding.',
      user_category: 'Public transport',
      ai_category: 'Public transport',
      ai_priority: 'Medium',
      ai_confidence: 88,
      ai_summary: 'Morning peak dispatch delays on Route 42 at Central Transit Hub.',
      ai_connection_note: null,
      location: 'Central Transit Hub',
      status: 'Resolved',
      cluster_id: null,
      similarity: null,
      created_at: '2026-11-02T09:10:00.000Z',
      updated_at: '2026-11-05T17:00:00.000Z',
      resolved_at: '2026-11-05T17:00:00.000Z',
    },
    {
      id: 'GRV-2026-1014',
      user_id: 'usr-demo-2',
      title: 'Non-functional digital arrival boards at Platform 2',
      description: 'Passenger information display at Central Transit Hub Platform 2 has been blank for a week, leaving commuters unaware of bus bays.',
      user_category: 'Public transport',
      ai_category: 'Public transport',
      ai_priority: 'Low',
      ai_confidence: 87,
      ai_summary: 'Blank real-time arrival display board at Platform 2.',
      ai_connection_note: null,
      location: 'Central Transit Hub',
      status: 'Resolved',
      cluster_id: null,
      similarity: null,
      created_at: '2026-10-20T14:00:00.000Z',
      updated_at: '2026-10-23T11:30:00.000Z',
      resolved_at: '2026-10-23T11:30:00.000Z',
    },
    // Educational facilities
    {
      id: 'GRV-2026-1015',
      user_id: 'usr-demo-5',
      title: 'Classroom roof seepage in District Model School',
      description: 'Water seeps through the ceiling of Room 104 and Science Wing corridor during rain, creating slippery floors and damp wiring.',
      user_category: 'Educational facilities',
      ai_category: 'Educational facilities',
      ai_priority: 'High',
      ai_confidence: 95,
      ai_summary: 'Structural ceiling water seepage near electrical conduits in District Model School.',
      ai_connection_note: null,
      location: 'Sector D',
      status: 'In Progress',
      cluster_id: null,
      similarity: null,
      created_at: '2026-11-15T10:30:00.000Z',
      updated_at: '2026-11-19T13:00:00.000Z',
      resolved_at: null,
    },
    {
      id: 'GRV-2026-1016',
      user_id: 'usr-demo-5',
      title: 'Drinking water purifier fault in Sector D High School',
      description: 'RO drinking water unit on the second floor of District Model School has stopped dispensing filtered water.',
      user_category: 'Educational facilities',
      ai_category: 'Educational facilities',
      ai_priority: 'Medium',
      ai_confidence: 90,
      ai_summary: 'Faulty drinking water filtration unit in Sector D school.',
      ai_connection_note: null,
      location: 'Sector D',
      status: 'Resolved',
      cluster_id: null,
      similarity: null,
      created_at: '2026-10-18T11:00:00.000Z',
      updated_at: '2026-10-19T16:45:00.000Z',
      resolved_at: '2026-10-19T16:45:00.000Z',
    },
  ];

  const insertComplaint = db.prepare(`
    INSERT INTO complaints (
      id, user_id, title, description, user_category, ai_category, ai_priority,
      ai_confidence, ai_summary, ai_connection_note, ai_status, location, status,
      cluster_id, similarity_score_to_cluster, is_demo, created_at, updated_at, resolved_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'analyzed', ?, ?, ?, ?, 1, ?, ?, ?)
  `);

  for (const c of demoComplaints) {
    insertComplaint.run(
      c.id, c.user_id, c.title, c.description, c.user_category, c.ai_category,
      c.ai_priority, c.ai_confidence, c.ai_summary, c.ai_connection_note,
      c.location, c.status, c.cluster_id, c.similarity, c.created_at, c.updated_at, c.resolved_at
    );
  }

  const demoActions = [
    {
      id: 'ACT-2026-01',
      cluster_id: 'CLU-2026-01',
      title: 'Inspect Main Valve V-14 & Install Sector A Pressure Sensors',
      description: 'Execute physical valve inspection at Sector A East Booster Station, repair trunk leak if detected, and deploy automated low-pressure telemetry alerts.',
      department: 'Municipal Water Authority',
      deadline: '2026-12-06',
      progress_percent: 65,
      status: 'In Progress',
      verification_notes: 'Acoustic sweep localized pressure drop near Junction 4B; valve assembly parts ordered.',
      post_action_recurrence_count: 1,
      assigned_by: 'System Seed Review',
      verified_by: null,
      verified_at: null,
      created_at: '2026-11-22T11:00:00.000Z',
      updated_at: '2026-11-28T16:00:00.000Z',
    },
    {
      id: 'ACT-2026-02',
      cluster_id: 'CLU-2026-03',
      title: 'Culvert Desilting & Hot-Mix Reconstruction at Ring Road',
      description: 'Clear blocked stormwater culvert grates and rebuild compacted sub-base with hot-mix asphalt at Sector B Ring Road Junction.',
      department: 'Public Works & Roads',
      deadline: '2026-12-10',
      progress_percent: 40,
      status: 'In Progress',
      verification_notes: 'Culvert jetting crew scheduled; cold-patch recurrence flagged for permanent resurfacing.',
      post_action_recurrence_count: 1,
      assigned_by: 'System Seed Review',
      verified_by: null,
      verified_at: null,
      created_at: '2026-11-20T16:45:00.000Z',
      updated_at: '2026-11-26T10:15:00.000Z',
    },
    {
      id: 'ACT-2026-03',
      cluster_id: 'CLU-2026-04',
      title: 'Add Midday Compactor Sweep for Market Ward 4',
      description: 'Introduce a 13:30 secondary dry-waste collection sweep and install fill-level monitors at Market Ward 4 bin bank.',
      department: 'Sanitation & Waste Management',
      deadline: '2026-11-20',
      progress_percent: 100,
      status: 'Verified Resolved',
      verification_notes: 'Zero missed pickups or overflow complaints logged across 21 days following schedule update.',
      post_action_recurrence_count: 0,
      assigned_by: 'System Seed Review',
      verified_by: 'System Seed Review',
      verified_at: '2026-11-24T15:30:00.000Z',
      created_at: '2026-11-08T10:00:00.000Z',
      updated_at: '2026-11-24T15:30:00.000Z',
    },
    {
      id: 'ACT-2026-04',
      cluster_id: 'CLU-2026-02',
      title: 'Phase Load Balancing on Sector C Transformer T-09',
      description: 'Audit 24-hour phase current distribution on Sector C Feeder 3 and rebalance residential connections to stop peak-hour tripping.',
      department: 'Power Distribution Wing',
      deadline: '2026-12-08',
      progress_percent: 15,
      status: 'Assigned',
      verification_notes: 'Awaiting admin approval of cluster root-cause hypothesis and outage window scheduling.',
      post_action_recurrence_count: 0,
      assigned_by: 'System Seed Review',
      verified_by: null,
      verified_at: null,
      created_at: '2026-11-25T14:30:00.000Z',
      updated_at: '2026-11-25T14:30:00.000Z',
    },
  ];

  const insertAction = db.prepare(`
    INSERT INTO preventive_actions (
      id, cluster_id, title, description, department, deadline,
      progress_percent, status, verification_notes, post_action_recurrence_count,
      assigned_by, verified_by, verified_at, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  for (const a of demoActions) {
    insertAction.run(
      a.id, a.cluster_id, a.title, a.description, a.department, a.deadline,
      a.progress_percent, a.status, a.verification_notes, a.post_action_recurrence_count,
      a.assigned_by, a.verified_by, a.verified_at, a.created_at, a.updated_at
    );
  }
}
