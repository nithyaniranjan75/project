import { useState } from 'react';
import type { FormEvent } from 'react';
import type { SessionUser, UserRole } from '../types/healthcamp';
import { loginDemoRole, loginUser, registerUser } from '../lib/store';
import { dashboardPathForRole } from '../lib/format';

interface AuthPageProps {
  initialMode: 'login' | 'register';
  nextPath?: string;
  onAuthenticated: (user: SessionUser, redirectPath: string) => void;
  onNavigate: (path: string) => void;
}

const DEMO_ACCOUNTS: Array<{ role: UserRole; label: string; email: string; name: string }> = [
  { role: 'patient', label: 'Patient', email: 'patient@demo.com', name: 'Asha Kiran' },
  { role: 'doctor', label: 'Doctor', email: 'doctor@demo.com', name: 'Dr. Priya Sharma' },
  { role: 'organizer', label: 'Organizer', email: 'organizer@demo.com', name: 'Seva Health Trust' },
  { role: 'admin', label: 'Admin', email: 'admin@demo.com', name: 'Admin' },
];

export function AuthPage({ initialMode, nextPath, onAuthenticated, onNavigate }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('patient');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await loginUser({ email, password });
        if (!res.ok || !res.user) {
          setError(res.error || 'Sign in failed.');
          return;
        }
        onAuthenticated(res.user, nextPath || dashboardPathForRole(res.user.role));
      } else {
        const res = await registerUser({ name, email, password, role });
        if (!res.ok) {
          setError(res.error || 'Registration failed.');
          return;
        }
        if (res.pending) {
          setInfo(res.message || 'Registered. Please wait for admin approval.');
          setName('');
          setEmail('');
          setPassword('');
          setMode('login');
          return;
        }
        if (res.user) {
          onAuthenticated(res.user, nextPath || dashboardPathForRole(res.user.role));
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoRole: UserRole) => {
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      const res = await loginDemoRole(demoRole);
      if (!res.ok || !res.user) {
        setError(res.error || 'Demo sign in failed.');
        return;
      }
      onAuthenticated(res.user, nextPath || dashboardPathForRole(res.user.role));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form Card */}
        <div className="lg:col-span-7 bg-white border border-[#DDE5E2] rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F3] rounded-lg w-fit mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                onNavigate('/login');
              }}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#10231F] shadow-sm' : 'text-[#52645F]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                onNavigate('/register');
              }}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#10231F] shadow-sm' : 'text-[#52645F]'
              }`}
            >
              Register
            </button>
          </div>

          <h1 className="font-display text-2xl font-bold tracking-tight text-[#10231F] mb-1">
            {mode === 'login' ? 'Sign in to HealthCamp Connect' : 'Create your account'}
          </h1>
          <p className="text-sm text-[#52645F] mb-6">
            {mode === 'login'
              ? 'Enter your credentials or pick a sample role on the right to explore.'
              : 'Organizer accounts require admin approval before sign in.'}
          </p>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          {info && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#15803D]">
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#10231F] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#10231F] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-11 px-3.5 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#10231F] mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                className="w-full h-11 px-3.5 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#10231F] mb-1.5">
                  Account Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
                >
                  <option value="patient">Patient (Book camps & view records)</option>
                  <option value="doctor">Doctor (Consultations & prescriptions)</option>
                  <option value="organizer">Organizer (Host camps — requires admin approval)</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
            </button>
          </form>
        </div>

        {/* Sample Role Switcher */}
        <aside className="lg:col-span-5 bg-white border border-[#DDE5E2] rounded-2xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#10231F] mb-1">
            Quick Role Access
          </h2>
          <p className="text-xs text-[#52645F] leading-relaxed mb-5">
            Preview each dashboard immediately using the seeded local sample accounts stored in your browser.
          </p>

          <div className="divide-y divide-[#EDF2F0]">
            {DEMO_ACCOUNTS.map((acct) => (
              <div
                key={acct.role}
                className="py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#10231F]">{acct.label}</p>
                  <p className="text-xs text-[#52645F] truncate">
                    {acct.name} · {acct.email}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoLogin(acct.role)}
                  className="px-3.5 py-2 text-xs font-medium text-[#0F766E] bg-[#E7F0EE] hover:bg-[#D5E6E3] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open
                </button>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
