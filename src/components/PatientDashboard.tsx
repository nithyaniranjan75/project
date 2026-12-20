import { useState } from 'react';
import { Star, Ticket, ArrowRight } from 'lucide-react';
import type { SessionUser } from '../types/healthcamp';
import { getPatientDashboard, submitFeedback } from '../lib/store';
import {
  capitalize,
  formatDisplayDate,
  formatTimeRange,
  getStatusColorClass,
} from '../lib/format';

interface PatientDashboardProps {
  user: SessionUser;
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function PatientDashboard({ user, onNavigate, onToast }: PatientDashboardProps) {
  const [tick, setTick] = useState(0);
  const [activeFeedbackCampId, setActiveFeedbackCampId] = useState<number | null>(null);
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');

  void tick;
  const { registrations, medicalHistory, feedbackMap } = getPatientDashboard(user.id);

  const upcomingCount = registrations.filter((r) => r.status === 'registered' || r.status === 'approved').length;
  const completedCount = registrations.filter((r) => r.status === 'completed').length;

  const openFeedback = (campId: number) => {
    const existing = feedbackMap[String(campId)];
    setActiveFeedbackCampId(campId);
    setRating(existing ? existing.rating : 5);
    setComments(existing ? existing.comments : '');
  };

  const handleSaveFeedback = () => {
    if (activeFeedbackCampId === null) return;
    const res = submitFeedback(user.id, activeFeedbackCampId, rating, comments);
    if (!res.ok) {
      onToast('error', res.error || 'Could not save feedback.');
      return;
    }
    onToast('success', res.message || 'Feedback saved.');
    setActiveFeedbackCampId(null);
    setTick((t) => t + 1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#52645F]">Patient Portal</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231F] mt-0.5">
            Welcome, {user.name}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/camps')}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          Browse Camps
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#DDE5E2] rounded-xl overflow-hidden">
        <div className="p-5">
          <p className="text-xs text-[#52645F]">Total Bookings</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#10231F] mt-1">
            {registrations.length}
          </p>
        </div>
        <div className="p-5 border-l border-[#EDF2F0]">
          <p className="text-xs text-[#52645F]">Upcoming Visits</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F766E] mt-1">
            {upcomingCount}
          </p>
        </div>
        <div className="p-5 border-t lg:border-t-0 lg:border-l border-[#EDF2F0]">
          <p className="text-xs text-[#52645F]">Completed Visits</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#10231F] mt-1">
            {completedCount}
          </p>
        </div>
        <div className="p-5 border-t lg:border-t-0 border-l border-[#EDF2F0]">
          <p className="text-xs text-[#52645F]">Medical Records</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#10231F] mt-1">
            {medicalHistory.length}
          </p>
        </div>
      </div>

      {/* Registered Camps & Tokens */}
      <section className="bg-white border border-[#DDE5E2] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EDF2F0] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#10231F]">
            My Camp Registrations
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#52645F]">
            {registrations.length} total
          </span>
        </div>

        {registrations.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-[#52645F] mb-4">You haven't registered for any camps yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('/camps')}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg cursor-pointer"
            >
              Find a Camp
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EDF2F0] bg-[#FAFBFB] text-xs font-medium text-[#52645F]">
                  <th className="py-3 px-6">Token</th>
                  <th className="py-3 px-4">Camp</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F0] text-sm">
                {registrations.map((reg) => {
                  const fb = feedbackMap[String(reg.camp_id)];
                  return (
                    <tr key={reg.id} className="hover:bg-[#FAFBFB]">
                      <td className="py-3.5 px-6 font-mono tabular-nums font-medium text-[#0F766E] whitespace-nowrap">
                        {reg.token_code}
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/camp/${reg.camp_id}`)}
                          className="font-medium text-[#10231F] hover:text-[#0F766E] text-left cursor-pointer"
                        >
                          {reg.camp_name}
                        </button>
                        <p className="text-xs text-[#52645F]">{reg.camp_type}</p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-mono tabular-nums text-xs text-[#10231F]">
                          {formatDisplayDate(reg.camp_date)}
                        </p>
                        <p className="text-xs text-[#52645F]">
                          {formatTimeRange(reg.start_time, reg.end_time)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-[#52645F] whitespace-nowrap">{reg.location}</td>
                      <td className={`py-3.5 px-4 text-xs font-medium whitespace-nowrap ${getStatusColorClass(reg.status)}`}>
                        {capitalize(reg.status)}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/token/${reg.id}`)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59] cursor-pointer"
                        >
                          <Ticket className="w-3.5 h-3.5" />
                          Token
                        </button>
                        {reg.status === 'completed' && (
                          <button
                            type="button"
                            onClick={() => openFeedback(reg.camp_id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#10231F] hover:text-[#0F766E] cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                            {fb ? `Rated ${fb.rating}/5` : 'Rate Camp'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Inline Feedback Form */}
        {activeFeedbackCampId !== null && (
          <div className="px-6 py-5 border-t border-[#DDE5E2] bg-[#FAFBFB]">
            <div className="max-w-xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-[#10231F]">
                  Rate your camp experience
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveFeedbackCampId(null)}
                  className="text-xs text-[#52645F] hover:text-[#10231F] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setRating(num)}
                    aria-label={`Rate ${num} stars`}
                    className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                      num <= rating
                        ? 'border-[#B45309]/40 bg-[#FFFBEB] text-[#B45309]'
                        : 'border-[#DDE5E2] bg-white text-[#94A3B8]'
                    }`}
                  >
                    <Star className={`w-5 h-5 ${num <= rating ? 'fill-current' : ''}`} />
                  </button>
                ))}
                <span className="text-xs font-mono tabular-nums text-[#52645F] ml-2">
                  {rating}/5
                </span>
              </div>
              <textarea
                rows={3}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Share what went well or what could improve..."
                className="w-full p-3 text-sm bg-white border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveFeedback}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
              >
                Save Feedback
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Medical History */}
      <section className="bg-white border border-[#DDE5E2] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EDF2F0] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#10231F]">
            Consultation & Medical History
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#52645F]">
            {medicalHistory.length} records
          </span>
        </div>

        {medicalHistory.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#52645F]">
            Consultation notes and prescriptions added by doctors will appear here.
          </div>
        ) : (
          <div className="divide-y divide-[#EDF2F0]">
            {medicalHistory.map((rec) => (
              <div key={rec.id} className="p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#10231F]">
                      {rec.camp_name}
                    </h3>
                    <p className="text-xs text-[#52645F]">
                      {rec.doctor_name} · <span className="font-mono tabular-nums">{formatDisplayDate(rec.record_date)}</span>
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-sm">
                  <div>
                    <p className="text-xs text-[#52645F] mb-0.5">Symptoms</p>
                    <p className="text-[#10231F] leading-relaxed">{rec.symptoms}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#52645F] mb-0.5">Diagnosis</p>
                    <p className="text-[#10231F] leading-relaxed">{rec.diagnosis}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#52645F] mb-0.5">Prescription</p>
                    <p className="text-[#10231F] leading-relaxed">{rec.prescription}</p>
                  </div>
                </div>
                {rec.notes && (
                  <p className="text-xs text-[#52645F] pt-2 border-t border-[#F1F5F3]">
                    Notes: {rec.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
