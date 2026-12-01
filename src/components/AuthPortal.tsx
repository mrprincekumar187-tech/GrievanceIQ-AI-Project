import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Lock, Shield, UserPlus, LogIn } from 'lucide-react';
import { api, setAuthToken } from '../api';
import type { AuthUser } from '../types';

interface AuthPortalProps {
  initialPortal: 'citizen' | 'admin';
  onAuthenticated: (user: AuthUser) => void;
  onBackToLanding: () => void;
}

const SECTORS = ['Sector A', 'Sector B', 'Sector C', 'Sector D', 'Market Ward 4', 'Central Transit Hub'];

export function AuthPortal({ initialPortal, onAuthenticated, onBackToLanding }: AuthPortalProps) {
  const [portal, setPortal] = useState<'citizen' | 'admin'>(initialPortal);
  const [citizenMode, setCitizenMode] = useState<'login' | 'register'>('register');
  const [adminStatus, setAdminStatus] = useState<{
    adminClaimed: boolean;
    envPasscodeConfigured: boolean;
  } | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sector, setSector] = useState('Sector A');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .getAuthStatus()
      .then(setAdminStatus)
      .catch(() => {
        setAdminStatus({ adminClaimed: false, envPasscodeConfigured: false });
      });
  }, []);

  async function handleCitizenSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res =
        citizenMode === 'register'
          ? await api.register({ name, email, password, sector })
          : await api.login({ email, password });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (adminStatus?.envPasscodeConfigured) {
        const res = await api.adminPasscodeLogin({
          passcode,
          name: name.trim() || 'Civic Administrator',
          email: email.trim() || 'admin@grievanceiq.local',
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else if (adminStatus && !adminStatus.adminClaimed) {
        const res = await api.claimAdmin({ name, email, password });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else {
        const res = await api.login({ email, password });
        if (res.user.role !== 'admin') {
          setAuthToken(null);
          setError('This account does not have administrator permissions.');
          setSubmitting(false);
          return;
        }
        setAuthToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#0B1F3A] cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Overview
        </button>
        <span className="font-display font-bold text-lg text-[#0B1F3A]">GrievanceIQ</span>
      </header>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Left Context Panel */}
          <div className="lg:col-span-5 bg-[#0B1F3A] text-white p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-cyan-300 mb-3">Role-Based Access Control</p>
              <h1 className="font-display text-2xl font-bold leading-snug mb-4">
                {portal === 'citizen'
                  ? 'Citizen Grievance Registration & Tracking'
                  : 'Authority Root-Cause Intelligence Console'}
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                {portal === 'citizen'
                  ? 'Register or sign in to submit civic grievances with supporting evidence, receive a tracking ID, and view semantic updates on your filings.'
                  : 'Inspect repeat-complaint clusters, review AI root-cause hypotheses, assign preventive departmental actions, and export executive PDF reports.'}
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-white/15 text-xs text-slate-300 space-y-2">
              <p className="font-medium text-white">Verified Security Safeguards</p>
              <p>Server-side password hashing and scoped Bearer session tokens.</p>
              <p>Citizens see only their own complaints; reporter emails are masked in admin views.</p>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="lg:col-span-7 p-8">
            {/* Portal Switcher */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6">
              <button
                type="button"
                onClick={() => {
                  setPortal('citizen');
                  setError(null);
                }}
                className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  portal === 'citizen' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                Citizen Portal
              </button>
              <button
                type="button"
                onClick={() => {
                  setPortal('admin');
                  setError(null);
                }}
                className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  portal === 'admin' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                Authority Admin Console
              </button>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
                {error}
              </div>
            )}

            {portal === 'citizen' ? (
              <form onSubmit={handleCitizenSubmit} className="space-y-4">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="font-display text-lg font-semibold text-[#0B1F3A]">
                    {citizenMode === 'register' ? 'Create Citizen Account' : 'Citizen Sign In'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setCitizenMode(citizenMode === 'register' ? 'login' : 'register');
                      setError(null);
                    }}
                    className="text-xs font-medium text-[#0E7490] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {citizenMode === 'register' ? 'Already registered? Sign in' : 'Need an account? Register'}
                  </button>
                </div>

                {citizenMode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Aarav Sharma"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Primary Sector / Ward</label>
                      <select
                        value={sector}
                        onChange={(e) => setSector(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-cyan-600"
                      >
                        {SECTORS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Password {citizenMode === 'register' && <span className="text-slate-400">(min 8 characters)</span>}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={citizenMode === 'register' ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  {citizenMode === 'register' ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                  {submitting
                    ? 'Authenticating...'
                    : citizenMode === 'register'
                    ? 'Register & Open Citizen Portal'
                    : 'Sign In to Citizen Portal'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleAdminSubmit} className="space-y-4">
                {adminStatus?.envPasscodeConfigured ? (
                  <>
                    <div className="flex items-center gap-2 text-[#0B1F3A] mb-1">
                      <Lock className="w-4 h-4 text-[#0E7490]" />
                      <h2 className="font-display text-lg font-semibold">Administrator Passcode Sign In</h2>
                    </div>
                    <p className="text-xs text-slate-500">
                      Enter the configured server administrator passcode to open the Authority Console.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">Officer Name</label>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Civic Administrator"
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">Work Email</label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="admin@grievanceiq.local"
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Administrator Passcode</label>
                      <input
                        type="password"
                        required
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        placeholder="Enter server passcode"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      <Shield className="w-4 h-4" />
                      {submitting ? 'Verifying...' : 'Verify & Open Admin Console'}
                    </button>
                  </>
                ) : adminStatus && !adminStatus.adminClaimed ? (
                  <>
                    <div className="flex items-center gap-2 text-[#0B1F3A] mb-1">
                      <Shield className="w-4 h-4 text-[#0E7490]" />
                      <h2 className="font-display text-lg font-semibold">Claim Initial Administrator Account</h2>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      First-run setup: Create the primary administrator account for this instance. Once claimed,
                      public admin registration is locked automatically.
                    </p>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Administrator Name</label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Dr. Kavita Rao"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Official Email</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="commissioner@city.gov"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Create Password <span className="text-slate-400">(min 8 characters)</span>
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Choose a strong password"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      <Shield className="w-4 h-4" />
                      {submitting ? 'Claiming Admin Account...' : 'Claim Admin Account & Enter Console'}
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2 text-[#0B1F3A] mb-1">
                      <Lock className="w-4 h-4 text-[#0E7490]" />
                      <h2 className="font-display text-lg font-semibold">Administrator Sign In</h2>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Official Email</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@city.gov"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-[#0B1F3A] hover:bg-[#14335C] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      {submitting ? 'Signing In...' : 'Sign In to Admin Console'}
                    </button>
                  </>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
