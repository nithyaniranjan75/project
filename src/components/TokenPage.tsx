import { ArrowLeft, Copy, Printer } from 'lucide-react';
import type { SessionUser } from '../types/healthcamp';
import { getTokenById } from '../lib/store';
import {
  capitalize,
  dashboardPathForRole,
  formatDisplayDate,
  formatTimeRange,
  getStatusColorClass,
} from '../lib/format';

interface TokenPageProps {
  regId: number;
  user: SessionUser | null;
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function TokenPage({ regId, user, onNavigate, onToast }: TokenPageProps) {
  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#10231F] mb-2">
          Sign in required
        </h1>
        <p className="text-sm text-[#52645F] mb-6">
          Please sign in to view your appointment token.
        </p>
        <button
          type="button"
          onClick={() => onNavigate(`/login?next=/token/${regId}`)}
          className="px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const result = getTokenById(regId, user);
  if (!result.ok || !result.token) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#10231F] mb-2">
          Token unavailable
        </h1>
        <p className="text-sm text-[#52645F] mb-6">{result.error}</p>
        <button
          type="button"
          onClick={() => onNavigate(dashboardPathForRole(user.role))}
          className="px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg cursor-pointer"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const { token } = result;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(token.token_code);
      onToast('success', `Copied token ${token.token_code}.`);
    } catch {
      onToast('error', 'Could not copy automatically. Please select the token code.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 lg:py-14">
      <div className="no-print flex items-center justify-between gap-4 mb-6">
        <button
          type="button"
          onClick={() => onNavigate(dashboardPathForRole(user.role))}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#52645F] hover:text-[#10231F] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#10231F] bg-white border border-[#DDE5E2] hover:bg-[#F7F9F8] rounded-lg cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy Code
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Token
          </button>
        </div>
      </div>

      <article className="print-only-card bg-white border border-[#DDE5E2] rounded-2xl overflow-hidden">
        <div className="bg-[#10231F] text-white px-6 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-white/70 tracking-wide">HealthCamp Connect · Digital Token</p>
            <p className="font-mono tabular-nums text-3xl sm:text-4xl font-semibold tracking-tight mt-1">
              {token.token_code}
            </p>
          </div>
          <p className="text-sm font-medium text-white/90">
            Status: {capitalize(token.status)}
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-xs text-[#52645F]">Camp</p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#10231F] mt-0.5">
              {token.camp_name}
            </h1>
            <p className="text-sm text-[#52645F] mt-1">{token.camp_type} Camp</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5 border-t border-dashed border-[#CBD5E1]">
            <div>
              <p className="text-xs text-[#52645F]">Patient Name</p>
              <p className="text-sm font-semibold text-[#10231F] mt-0.5">{token.patient_name}</p>
            </div>
            <div>
              <p className="text-xs text-[#52645F]">Patient Email</p>
              <p className="text-sm font-medium text-[#10231F] mt-0.5 break-all">
                {token.patient_email}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#52645F]">Camp Date</p>
              <p className="text-sm font-semibold text-[#10231F] font-mono tabular-nums mt-0.5">
                {formatDisplayDate(token.camp_date)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#52645F]">Time</p>
              <p className="text-sm font-semibold text-[#10231F] mt-0.5">
                {formatTimeRange(token.start_time, token.end_time)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#52645F]">Location</p>
              <p className="text-sm font-semibold text-[#10231F] mt-0.5">{token.location}</p>
            </div>
            <div>
              <p className="text-xs text-[#52645F]">Registration Status</p>
              <p className={`text-sm font-semibold mt-0.5 ${getStatusColorClass(token.status)}`}>
                {capitalize(token.status)}
              </p>
            </div>
          </div>

          <div className="pt-5 border-t border-[#EDF2F0] text-xs text-[#52645F] leading-relaxed">
            Please show this token code at the camp registration desk upon arrival. Bring any previous prescriptions or test reports you wish the doctor to review.
          </div>
        </div>
      </article>
    </div>
  );
}
