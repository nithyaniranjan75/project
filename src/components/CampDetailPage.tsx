import { useState } from 'react';
import { ArrowLeft, Calendar, Clock, MapPin, Stethoscope, Ticket, Users } from 'lucide-react';
import type { SessionUser } from '../types/healthcamp';
import { getCampDetail, registerForCamp } from '../lib/store';
import {
  capitalize,
  formatDisplayDate,
  formatTimeRange,
  getCampImage,
  getStatusColorClass,
} from '../lib/format';
import { CampImage } from './CampImage';

interface CampDetailPageProps {
  campId: number;
  user: SessionUser | null;
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function CampDetailPage({ campId, user, onNavigate, onToast }: CampDetailPageProps) {
  const [refreshTick, setRefreshTick] = useState(0);
  const { camp, myRegistration } = getCampDetail(campId, user);
  void refreshTick;

  if (!camp) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#10231F] mb-2">
          Camp not found
        </h1>
        <p className="text-sm text-[#52645F] mb-6">
          This health camp may have been removed or is no longer available.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/camps')}
          className="px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg cursor-pointer"
        >
          Back to Camps
        </button>
      </div>
    );
  }

  const pct = camp.capacity > 0 ? Math.min(100, Math.round((camp.booked / camp.capacity) * 100)) : 0;
  const isFull = camp.slots <= 0;

  const handleBook = () => {
    if (!user) {
      onNavigate(`/login?next=/camp/${camp.id}`);
      return;
    }
    const result = registerForCamp(camp.id, user);
    if (!result.ok || !result.registration) {
      onToast('error', result.error || 'Could not complete registration.');
      return;
    }
    setRefreshTick((t) => t + 1);
    onToast(
      'success',
      result.alreadyRegistered
        ? `You are already registered. Token ${result.registration.token_code}.`
        : `Registered! Your token is ${result.registration.token_code}.`
    );
    onNavigate(`/token/${result.registration.id}`);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <button
        type="button"
        onClick={() => onNavigate('/camps')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#52645F] hover:text-[#10231F] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to all camps
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main camp details */}
        <div className="lg:col-span-8 space-y-6">
          <div className="aspect-[16/9] rounded-2xl overflow-hidden bg-[#E7F0EE] border border-[#DDE5E2]">
            <CampImage
              src={getCampImage(camp.camp_type)}
              alt={`${camp.camp_name} in ${camp.location}`}
              fallbackLabel={camp.camp_type}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="bg-white border border-[#DDE5E2] rounded-xl p-6 sm:p-8">
            <p className="text-xs font-medium text-[#52645F] flex flex-wrap items-center gap-x-2 mb-2">
              <span>{camp.camp_type} Camp</span>
              <span aria-hidden="true">·</span>
              <span>Organized by {camp.organizer_name}</span>
              <span aria-hidden="true">·</span>
              <span className={getStatusColorClass(camp.status)}>{capitalize(camp.status)}</span>
            </p>

            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231F] mb-4">
              {camp.camp_name}
            </h1>

            <p className="text-sm sm:text-base text-[#52645F] leading-relaxed mb-8">
              {camp.description}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-6 border-t border-[#EDF2F0]">
              <div className="flex items-start gap-3">
                <Calendar className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[#52645F]">Date</p>
                  <p className="text-sm font-medium text-[#10231F] font-mono tabular-nums mt-0.5">
                    {formatDisplayDate(camp.camp_date)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[#52645F]">Schedule</p>
                  <p className="text-sm font-medium text-[#10231F] mt-0.5">
                    {formatTimeRange(camp.start_time, camp.end_time)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[#52645F]">Location</p>
                  <p className="text-sm font-medium text-[#10231F] mt-0.5">{camp.location}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Stethoscope className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[#52645F]">Assigned Doctors</p>
                  <p className="text-sm font-medium text-[#10231F] mt-0.5">
                    {camp.doctors.length > 0 ? camp.doctors.join(', ') : 'To be assigned'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Registration panel */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="bg-white border border-[#DDE5E2] rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-semibold text-[#10231F]">
                Appointment Booking
              </h2>
              <Users className="w-5 h-5 text-[#52645F]" />
            </div>

            <div className="space-y-2 mb-6">
              <div className="flex items-baseline justify-between">
                <span className="font-mono tabular-nums text-2xl font-semibold text-[#10231F]">
                  {camp.slots}
                </span>
                <span className="text-xs text-[#52645F] font-mono tabular-nums">
                  {camp.booked} / {camp.capacity} registered
                </span>
              </div>
              <p className={`text-xs font-medium ${isFull ? 'text-[#B91C1C]' : 'text-[#52645F]'}`}>
                {isFull ? 'All slots are currently booked.' : 'Open slots available (free entry)'}
              </p>
              <div className="h-2 w-full bg-[#EDF2F0] rounded-full overflow-hidden pt-0">
                <div
                  className={`h-full rounded-full ${isFull ? 'bg-[#B91C1C]' : 'bg-[#0F766E]'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            {myRegistration ? (
              <div className="space-y-4 pt-4 border-t border-[#EDF2F0]">
                <div>
                  <p className="text-xs text-[#52645F]">Your Token Code</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-[#0F766E] mt-0.5">
                    {myRegistration.token_code}
                  </p>
                  <p className={`text-xs font-medium mt-1 ${getStatusColorClass(myRegistration.status)}`}>
                    Status: {capitalize(myRegistration.status)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(`/token/${myRegistration.id}`)}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors cursor-pointer"
                >
                  <Ticket className="w-4 h-4" />
                  View Digital Token
                </button>
              </div>
            ) : !user ? (
              <div className="space-y-3 pt-4 border-t border-[#EDF2F0]">
                <p className="text-xs text-[#52645F] leading-relaxed">
                  Sign in as a patient to reserve your appointment token for this camp.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate(`/login?next=/camp/${camp.id}`)}
                  className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors cursor-pointer"
                >
                  Sign In to Register
                </button>
              </div>
            ) : user.role !== 'patient' ? (
              <div className="pt-4 border-t border-[#EDF2F0]">
                <p className="text-xs text-[#52645F] leading-relaxed">
                  You are signed in as a <span className="font-medium text-[#10231F]">{user.role}</span>. Only patient accounts can book camp appointment tokens.
                </p>
              </div>
            ) : camp.status !== 'approved' ? (
              <div className="pt-4 border-t border-[#EDF2F0]">
                <p className="text-xs text-[#B45309] font-medium">
                  This camp is currently {camp.status} and not open for registration.
                </p>
              </div>
            ) : (
              <button
                type="button"
                disabled={isFull}
                onClick={handleBook}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:bg-[#9FB1AC] disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
              >
                <Ticket className="w-4 h-4" />
                {isFull ? 'Camp Full' : 'Reserve Free Token'}
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
