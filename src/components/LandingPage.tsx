import { useEffect, useState } from 'react';
import { ArrowRight, ShieldCheck, Layers, GitMerge, FileText, CheckCircle2 } from 'lucide-react';
import { api } from '../api';

interface LandingPageProps {
  onOpenPortal: (mode: 'citizen' | 'admin') => void;
}

export function LandingPage({ onOpenPortal }: LandingPageProps) {
  const [stats, setStats] = useState({
    totalComplaints: 16,
    resolvedComplaints: 6,
    activeClusters: 4,
    verifiedActions: 1,
  });
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [waterImgFailed, setWaterImgFailed] = useState(false);
  const [transitImgFailed, setTransitImgFailed] = useState(false);

  useEffect(() => {
    api
      .getPublicStats()
      .then((res) => setStats(res))
      .catch(() => {
        // Keep initial default figures if offline
      });
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0"
          >
            GrievanceIQ
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#capabilities"
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#workflow"
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#impact"
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Case Studies
            </a>
            <a
              href="#governance"
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Governance
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onOpenPortal('citizen')}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Workspace
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="max-w-[1280px] mx-auto px-6 pt-12 pb-10 lg:pt-16 lg:pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wide text-[#0E7490] mb-3">
                Civic Root-Cause Intelligence Platform
              </p>
              <h1
                className="font-display font-bold text-[#0B1F3A] tracking-tight leading-[1.08] mb-5"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.35rem)', textWrap: 'balance' }}
              >
                Stop resolving the same public grievance twice.
              </h1>
              <p className="text-base leading-relaxed text-slate-600 max-w-xl mb-8">
                GrievanceIQ connects semantic similarity detection with explainable root-cause hypotheses and
                department-level preventive tracking—turning isolated citizen tickets into verified structural
                resolutions.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onOpenPortal('citizen')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Submit or Track Complaint
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPortal('admin')}
                  className="px-4 py-3 text-sm font-medium text-[#0E7490] hover:text-[#0B1F3A] hover:bg-cyan-50/70 rounded-lg border border-slate-200 bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Authority Intelligence Console
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-[#0B1F3A] min-h-[280px]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_civic_intelligence_1796101056776.jpg"
                    alt="Municipal operations and civic infrastructure planning command room"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover aspect-[16/9] lg:aspect-auto"
                  />
                ) : (
                  <div className="w-full h-full min-h-[300px] bg-gradient-to-br from-[#0B1F3A] via-[#122D52] to-[#0E7490] p-8 flex flex-col justify-end text-white">
                    <ShieldCheck className="w-10 h-10 text-cyan-300 mb-3" />
                    <p className="font-display text-lg font-semibold">Municipal Grievance Intelligence</p>
                    <p className="text-sm text-cyan-100/80">Semantic Clustering & Preventive Verification</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-width 4-Column Live Metrics Strip below Hero */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-5">
              <p className="text-xs text-slate-500 mb-1">Active Database Records</p>
              <p className="font-mono text-2xl font-semibold text-[#0B1F3A] tabular-nums">
                {stats.totalComplaints} Complaints
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-500 mb-1">Detected Pattern Clusters</p>
              <p className="font-mono text-2xl font-semibold text-[#0E7490] tabular-nums">
                {stats.activeClusters} Recurring Groups
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-500 mb-1">Closed Tickets</p>
              <p className="font-mono text-2xl font-semibold text-[#0B1F3A] tabular-nums">
                {stats.resolvedComplaints} Resolved
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-500 mb-1">Preventive Loop Status</p>
              <p className="font-mono text-2xl font-semibold text-[#0B1F3A] tabular-nums">
                {stats.verifiedActions} Verified Fixes
              </p>
            </div>
          </div>
        </section>

        {/* Capabilities Asymmetric Bento Grid */}
        <section id="capabilities" className="max-w-[1280px] mx-auto px-6 py-14 border-t border-slate-200">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-[#0E7490] mb-2">Platform Architecture</p>
            <h2 className="font-display text-2xl lg:text-3xl font-bold text-[#0B1F3A] tracking-tight">
              From natural-language intake to verified repeat-complaint prevention
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-7">
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono text-xs text-[#0E7490] font-medium">01. Semantic Similarity Engine</span>
                <GitMerge className="w-5 h-5 text-[#0E7490]" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#0B1F3A] mb-2">
                Vector-Based Duplicate & Pattern Detection
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 mb-5">
                Complaints phrased differently across neighbors—such as "water supply unavailable in Sector A",
                "residents facing water shortages", and "no water for three days"—are embedded via Gemini and
                grouped automatically by semantic similarity and geographic proximity.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-100 text-xs text-slate-600">
                <div>
                  <span className="font-mono font-semibold text-[#0B1F3A] block">GRV-2026-1001</span>
                  <span>Water supply unavailable · Sector A</span>
                </div>
                <div>
                  <span className="font-mono font-semibold text-[#0B1F3A] block">GRV-2026-1002</span>
                  <span>Water shortages · 92% match</span>
                </div>
                <div>
                  <span className="font-mono font-semibold text-[#0B1F3A] block">GRV-2026-1003</span>
                  <span>No supply for 3 days · 95% match</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-7">
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono text-xs text-[#0E7490] font-medium">02. Root-Cause Lab</span>
                <Layers className="w-5 h-5 text-[#0E7490]" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#0B1F3A] mb-2">
                Explainable Hypotheses
              </h3>
              <p className="text-sm leading-relaxed text-slate-600">
                Every cluster surfaces a testable root-cause hypothesis, supporting evidence quotes, confidence
                score, and field investigation steps—never presenting unverified AI inference as confirmed fact.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-7">
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono text-xs text-[#0E7490] font-medium">03. Preventive Loop</span>
                <CheckCircle2 className="w-5 h-5 text-[#0E7490]" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#0B1F3A] mb-2">
                Post-Action Recurrence Audit
              </h3>
              <p className="text-sm leading-relaxed text-slate-600">
                Assign AI recommendations to municipal departments with deadlines, track completion %, and monitor
                whether similar complaints reappear after verification.
              </p>
            </div>

            <div className="md:col-span-2 bg-[#0B1F3A] text-white rounded-xl p-7">
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono text-xs text-cyan-300 font-medium">04. Executive Reporting</span>
                <FileText className="w-5 h-5 text-cyan-300" />
              </div>
              <h3 className="font-display text-lg font-semibold mb-2">
                Audit-Ready Intelligence Reports & PDF Export
              </h3>
              <p className="text-sm leading-relaxed text-slate-300 mb-5">
                Generate multi-section governance reports synthesizing complaint statistics, recurring patterns,
                approved root-cause hypotheses, and department accountability—exportable directly to PDF for civic
                review boards.
              </p>
              <button
                type="button"
                onClick={() => onOpenPortal('admin')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Authority Console
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* Workflow Steps */}
        <section id="workflow" className="max-w-[1280px] mx-auto px-6 py-14 border-t border-slate-200">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-[#0E7490] mb-2">Operational Workflow</p>
            <h2 className="font-display text-2xl lg:text-3xl font-bold text-[#0B1F3A] tracking-tight">
              Structured accountability from citizen filing to recurrence verification
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              {
                step: '01. Citizen Filing',
                detail: 'Submit category, location, description, and supporting evidence to receive an immediate tracking ID.',
              },
              {
                step: '02. AI Triage & Embedding',
                detail: 'Server-side Gemini models classify severity, compute vector similarity, and flag connected grievances.',
              },
              {
                step: '03. Authority Review',
                detail: 'Administrators inspect AI root-cause hypotheses, verify evidence, and approve investigation steps.',
              },
              {
                step: '04. Preventive Closure',
                detail: 'Departments execute structural fixes while GrievanceIQ tracks post-action complaint recurrence.',
              },
            ].map((item) => (
              <div key={item.step} className="bg-white border border-slate-200 rounded-xl p-6">
                <p className="font-mono text-xs font-semibold text-[#0E7490] mb-2">{item.step}</p>
                <p className="text-sm text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Impact Proof & Case Studies */}
        <section id="impact" className="max-w-[1280px] mx-auto px-6 py-14 border-t border-slate-200">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-[#0E7490] mb-2">Field Intelligence</p>
            <h2 className="font-display text-2xl lg:text-3xl font-bold text-[#0B1F3A] tracking-tight">
              Representative civic infrastructure scenarios pre-loaded for inspection
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <article className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                {!waterImgFailed ? (
                  <img
                    src="/src/assets/images/civic_water_grid_1796101056667.jpg"
                    alt="Municipal water distribution monitoring station"
                    referrerPolicy="no-referrer"
                    onError={() => setWaterImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-200 flex items-center justify-center text-slate-500 text-sm">
                    Municipal Water Distribution Network
                  </div>
                )}
              </div>
              <div className="p-6">
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                  <span>Water supply</span>
                  <span aria-hidden="true">·</span>
                  <span>Sector A Cluster</span>
                  <span aria-hidden="true">·</span>
                  <span>DEMO DATA</span>
                </div>
                <h3 className="font-display text-lg font-semibold text-[#0B1F3A] mb-2">
                  4 Separate Outage Tickets Consolidated into One Main Valve Hypothesis
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Instead of dispatching four redundant plumber visits, semantic grouping surfaced a 91% confidence
                  hypothesis pointing to Main Valve Chamber V-14 and East Booster line pressure loss.
                </p>
              </div>
            </article>

            <article className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                {!transitImgFailed ? (
                  <img
                    src="/src/assets/images/civic_transit_hub_1796101057919.jpg"
                    alt="Central station public transit terminal and arterial road"
                    referrerPolicy="no-referrer"
                    onError={() => setTransitImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-200 flex items-center justify-center text-slate-500 text-sm">
                    Urban Transit & Road Network
                  </div>
                )}
              </div>
              <div className="p-6">
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                  <span>Road maintenance</span>
                  <span aria-hidden="true">·</span>
                  <span>Sector B Ring Road</span>
                  <span aria-hidden="true">·</span>
                  <span>DEMO DATA</span>
                </div>
                <h3 className="font-display text-lg font-semibold text-[#0B1F3A] mb-2">
                  Linking Repeat Pothole Failures to Blocked Stormwater Culverts
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Correlating commuter crater reports with storm drain collapse complaints revealed why cold-patch
                  repairs failed within 14 days—triggering permanent culvert desilting and hot-mix resurfacing.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* Governance & Privacy */}
        <section id="governance" className="max-w-[1280px] mx-auto px-6 py-14 border-t border-slate-200">
          <div className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#0E7490] mb-2">Security & Epistemic Governance</p>
              <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-2">
                Role-based access control, PII masking, and human-in-the-loop approval
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Citizens access only their own filings and sanitized status updates. All Gemini API keys remain
                server-side, reporter contact emails are masked in operational views, and AI root-cause hypotheses
                require explicit administrator approval before closing preventive loops.
              </p>
            </div>
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => onOpenPortal('citizen')}
                className="px-5 py-3 text-sm font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Access GrievanceIQ Portal
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1280px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span className="font-display font-semibold text-[#0B1F3A]">GrievanceIQ</span>
          <span>AI-Powered Grievance Root-Cause Intelligence & Repeat-Complaint Prevention</span>
        </div>
      </footer>
    </div>
  );
}
