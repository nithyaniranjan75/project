import { useState } from 'react';
import type { FormEvent } from 'react';
import type { SessionUser } from '../types/healthcamp';
import { getDoctorDashboard, saveConsultation } from '../lib/store';
import { formatDisplayDate, formatTimeRange } from '../lib/format';

interface DoctorDashboardProps {
  user: SessionUser;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function DoctorDashboard({ user, onToast }: DoctorDashboardProps) {
  const [tick, setTick] = useState(0);
  const [selectedRegId, setSelectedRegId] = useState<number | ''>('');
  const [symptoms, setSymptoms] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [prescription, setPrescription] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  void tick;
  const { assignedCamps, queue, records } = getDoctorDashboard(user.id);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!selectedRegId) {
      setFormError('Please select a patient token from the queue.');
      return;
    }

    const res = saveConsultation(user.id, {
      registration_id: Number(selectedRegId),
      symptoms,
      diagnosis,
      prescription,
      notes,
    });

    if (!res.ok) {
      setFormError(res.error || 'Could not save consultation.');
      return;
    }

    onToast('success', res.message || 'Consultation recorded.');
    setSelectedRegId('');
    setSymptoms('');
    setDiagnosis('');
    setPrescription('');
    setNotes('');
    setTick((t) => t + 1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-8">
      <div>
        <p className="text-xs font-medium text-[#52645F]">Doctor Workspace</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231F] mt-0.5">
          {user.name}
        </h1>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 bg-white border border-[#DDE5E2] rounded-xl overflow-hidden">
        <div className="p-5">
          <p className="text-xs text-[#52645F]">Assigned Camps</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#10231F] mt-1">
            {assignedCamps.length}
          </p>
        </div>
        <div className="p-5 border-l border-[#EDF2F0]">
          <p className="text-xs text-[#52645F]">Waiting Queue</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F766E] mt-1">
            {queue.length}
          </p>
        </div>
        <div className="p-5 border-l border-[#EDF2F0]">
          <p className="text-xs text-[#52645F]">Records Logged</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#10231F] mt-1">
            {records.length}
          </p>
        </div>
      </div>

      {/* Queue + Consultation Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-5 bg-white border border-[#DDE5E2] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EDF2F0] flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#10231F]">
              Waiting Patients
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#52645F]">
              {queue.length} waiting
            </span>
          </div>

          {queue.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#52645F]">
              No patients are currently waiting in your assigned camps.
            </div>
          ) : (
            <div className="divide-y divide-[#EDF2F0]">
              {queue.map((item) => {
                const isSelected = selectedRegId === item.registration_id;
                return (
                  <button
                    key={item.registration_id}
                    type="button"
                    onClick={() => setSelectedRegId(item.registration_id)}
                    className={`w-full text-left px-6 py-4 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#E7F0EE]' : 'hover:bg-[#FAFBFB]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-sm text-[#10231F]">
                        {item.patient_name}
                      </span>
                      <span className="font-mono tabular-nums text-xs font-medium text-[#0F766E]">
                        {item.token_code}
                      </span>
                    </div>
                    <p className="text-xs text-[#52645F] mt-0.5">{item.camp_name}</p>
                  </button>
                );
              })}
            </div>
          )}

          {/* Assigned camps list */}
          <div className="px-6 py-4 border-t border-[#EDF2F0] bg-[#FAFBFB]">
            <p className="text-xs font-medium text-[#52645F] mb-2">Your Assigned Camps</p>
            {assignedCamps.length === 0 ? (
              <p className="text-xs text-[#52645F]">No camps assigned yet.</p>
            ) : (
              <ul className="space-y-1.5 text-xs text-[#10231F]">
                {assignedCamps.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{c.camp_name}</span>
                    <span className="font-mono tabular-nums text-[#52645F] shrink-0">
                      {formatDisplayDate(c.camp_date)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Consultation Record Form */}
        <section className="lg:col-span-7 bg-white border border-[#DDE5E2] rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#10231F] mb-1">
            Record Consultation
          </h2>
          <p className="text-xs text-[#52645F] mb-5">
            Saving a consultation marks the patient token as completed and adds the record to their history.
          </p>

          {formError && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#10231F] mb-1">
                Select Patient Token
              </label>
              <select
                value={selectedRegId}
                onChange={(e) =>
                  setSelectedRegId(e.target.value ? Number(e.target.value) : '')
                }
                className="w-full h-11 px-3 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              >
                <option value="">Choose waiting patient...</option>
                {queue.map((q) => (
                  <option key={q.registration_id} value={q.registration_id}>
                    {q.token_code} — {q.patient_name} ({q.camp_name})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#10231F] mb-1">Symptoms</label>
              <textarea
                rows={2}
                required
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="Observed or reported symptoms..."
                className="w-full p-3 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#10231F] mb-1">Diagnosis</label>
              <textarea
                rows={2}
                required
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Clinical assessment or diagnosis..."
                className="w-full p-3 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#10231F] mb-1">Prescription</label>
              <textarea
                rows={2}
                required
                value={prescription}
                onChange={(e) => setPrescription(e.target.value)}
                placeholder="Medications, dosage, and instructions..."
                className="w-full p-3 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#10231F] mb-1">
                Follow-up Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Additional advice or next visit timing"
                className="w-full h-10 px-3 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={queue.length === 0}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:bg-[#9FB1AC] disabled:cursor-not-allowed rounded-lg cursor-pointer"
            >
              Save Consultation Record
            </button>
          </form>
        </section>
      </div>

      {/* Past Records */}
      <section className="bg-white border border-[#DDE5E2] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EDF2F0] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#10231F]">
            Completed Consultations
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#52645F]">
            {records.length} records
          </span>
        </div>

        {records.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#52645F]">
            No consultations recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EDF2F0] bg-[#FAFBFB] text-xs font-medium text-[#52645F]">
                  <th className="py-3 px-6">Token</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Camp</th>
                  <th className="py-3 px-4">Diagnosis</th>
                  <th className="py-3 px-4">Prescription</th>
                  <th className="py-3 px-6 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F0] text-sm">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#FAFBFB]">
                    <td className="py-3.5 px-6 font-mono tabular-nums text-xs font-medium text-[#0F766E] whitespace-nowrap">
                      {rec.token_code}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#10231F] whitespace-nowrap">
                      {rec.patient_name}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#52645F]">
                      {rec.camp_name}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#10231F] max-w-[240px]">
                      {rec.diagnosis}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#52645F] max-w-[240px]">
                      {rec.prescription}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums text-xs text-[#52645F] whitespace-nowrap">
                      {formatDisplayDate(rec.record_date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Assigned camp timings reference */}
      {assignedCamps.length > 0 && (
        <section className="bg-white border border-[#DDE5E2] rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-[#10231F] mb-3">
            Assigned Camp Schedule
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {assignedCamps.map((c) => (
              <div key={c.id} className="border border-[#EDF2F0] rounded-lg p-4 bg-[#FAFBFB]">
                <p className="text-sm font-semibold text-[#10231F]">{c.camp_name}</p>
                <p className="text-xs text-[#52645F] mt-1">
                  {c.camp_type} · {c.location}
                </p>
                <p className="text-xs font-mono tabular-nums text-[#52645F] mt-1">
                  {formatDisplayDate(c.camp_date)} · {formatTimeRange(c.start_time, c.end_time)}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
