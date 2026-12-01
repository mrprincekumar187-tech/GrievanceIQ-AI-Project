import { useState } from 'react';
import {
  BarChart3,
  ClipboardCheck,
  Cpu,
  FilePlus2,
  FileText,
  GitMerge,
  ListChecks,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { setAuthToken } from './api';
import { AdminDashboard } from './components/AdminDashboard';
import { AiReports } from './components/AiReports';
import { AuthPortal } from './components/AuthPortal';
import { CitizenPortal } from './components/CitizenPortal';
import { ClustersAndRootCause } from './components/ClustersAndRootCause';
import { LandingPage } from './components/LandingPage';
import { PreventiveActions } from './components/PreventiveActions';
import type { AuthUser, ClusterRecord } from './types';

type AppView =
  | 'submit'
  | 'my-complaints'
  | 'admin-dashboard'
  | 'repeat-clusters'
  | 'root-cause'
  | 'preventive-actions'
  | 'ai-reports';

export default function App() {
  const [screen, setScreen] = useState<'landing' | 'auth' | 'workspace'>('landing');
  const [authPortalMode, setAuthPortalMode] = useState<'citizen' | 'admin'>('citizen');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeView, setActiveView] = useState<AppView>('submit');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [prefillClusterForAction, setPrefillClusterForAction] = useState<ClusterRecord | null>(null);

  function handleOpenPortal(mode: 'citizen' | 'admin') {
    setAuthPortalMode(mode);
    setScreen('auth');
  }

  function handleAuthenticated(authenticatedUser: AuthUser) {
    setUser(authenticatedUser);
    setActiveView(authenticatedUser.role === 'admin' ? 'admin-dashboard' : 'submit');
    setScreen('workspace');
  }

  function handleSignOut() {
    setAuthToken(null);
    setUser(null);
    setPrefillClusterForAction(null);
    setScreen('landing');
  }

  if (screen === 'landing') {
    return <LandingPage onOpenPortal={handleOpenPortal} />;
  }

  if (screen === 'auth' || !user) {
    return (
      <AuthPortal
        initialPortal={authPortalMode}
        onAuthenticated={handleAuthenticated}
        onBackToLanding={() => setScreen('landing')}
      />
    );
  }

  const citizenNav: Array<{ id: AppView; label: string; icon: typeof FilePlus2 }> = [
    { id: 'submit', label: 'Submit Complaint', icon: FilePlus2 },
    { id: 'my-complaints', label: 'My Complaints', icon: ListChecks },
  ];

  const adminNav: Array<{ id: AppView; label: string; icon: typeof BarChart3 }> = [
    { id: 'admin-dashboard', label: 'Analytics Overview', icon: BarChart3 },
    { id: 'repeat-clusters', label: 'Repeat Clusters', icon: GitMerge },
    { id: 'root-cause', label: 'Root-Cause AI', icon: Cpu },
    { id: 'preventive-actions', label: 'Preventive Actions', icon: ClipboardCheck },
    { id: 'ai-reports', label: 'AI Reports & PDF', icon: FileText },
    { id: 'submit', label: 'Submit Grievance', icon: FilePlus2 },
  ];

  const navItems = user.role === 'admin' ? adminNav : citizenNav;
  const activeNavLabel = navItems.find((n) => n.id === activeView)?.label || 'Workspace';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Navy Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-[#0B1F3A] text-white shrink-0">
        <div className="h-16 px-6 flex items-center border-b border-white/10">
          <button
            type="button"
            onClick={() => setScreen('landing')}
            className="font-display text-lg font-bold tracking-tight text-white cursor-pointer whitespace-nowrap"
          >
            GrievanceIQ
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-cyan-600/20 text-cyan-200 border border-cyan-500/30'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 text-xs space-y-3">
          <div>
            <p className="font-semibold text-white truncate">{user.name}</p>
            <p className="text-slate-400 truncate mt-0.5">
              {user.role === 'admin' ? 'Authority Administrator' : `Citizen · ${user.sector}`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-white/5 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 bg-[#0B1F3A] text-white flex flex-col h-full z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
              <span className="font-display text-lg font-bold">GrievanceIQ</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                      active ? 'bg-cyan-600/20 text-cyan-200' : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/10">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-white/5 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-[#0B1F3A]"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-500 truncate">
              <span>GrievanceIQ</span>
              <span aria-hidden="true"> / </span>
              <span className="font-medium text-[#0B1F3A]">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
            <span className="hidden sm:inline truncate max-w-[200px]">
              {user.name} · {user.role === 'admin' ? 'Admin' : 'Citizen'}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="lg:hidden text-xs font-medium text-[#0B1F3A] hover:underline"
            >
              Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1400px] w-full mx-auto">
          {activeView === 'submit' && (
            <CitizenPortal user={user} activeTab="submit" onTabChange={(t) => setActiveView(t)} />
          )}
          {activeView === 'my-complaints' && (
            <CitizenPortal user={user} activeTab="my-complaints" onTabChange={(t) => setActiveView(t)} />
          )}
          {activeView === 'admin-dashboard' && user.role === 'admin' && <AdminDashboard />}
          {activeView === 'repeat-clusters' && user.role === 'admin' && (
            <ClustersAndRootCause
              mode="clusters"
              onCreateActionFromCluster={(cluster) => {
                setPrefillClusterForAction(cluster);
                setActiveView('preventive-actions');
              }}
            />
          )}
          {activeView === 'root-cause' && user.role === 'admin' && (
            <ClustersAndRootCause
              mode="root-cause"
              onCreateActionFromCluster={(cluster) => {
                setPrefillClusterForAction(cluster);
                setActiveView('preventive-actions');
              }}
            />
          )}
          {activeView === 'preventive-actions' && user.role === 'admin' && (
            <PreventiveActions
              prefillCluster={prefillClusterForAction}
              onClearPrefill={() => setPrefillClusterForAction(null)}
            />
          )}
          {activeView === 'ai-reports' && user.role === 'admin' && <AiReports />}
        </main>
      </div>
    </div>
  );
}
