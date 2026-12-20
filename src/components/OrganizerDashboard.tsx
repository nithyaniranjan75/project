import { useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import type { CampFormInput, CampView, SessionUser } from '../types/healthcamp';
import {
  createOrganizerCamp,
  deleteOrganizerCamp,
  getOrganizerDashboard,
  updateOrganizerCamp,
} from '../lib/store';
import {
  CAMP_TYPES,
  capitalize,
  formatDisplayDate,
  formatTimeRange,
  getStatusColorClass,
} from '../lib/format';

interface OrganizerDashboardProps {
  user: SessionUser;
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

const EMPTY_FORM: CampFormInput = {
  camp_name: '',
  camp_type: 'General',
  description: '',
  location: '',
  camp_date: '2027-03-10',
  start_time: '09:00',
  end_time: '16:00',
  capacity: 80,
  doctor_ids: [],
};

export function OrganizerDashboard({ user, onNavigate, onToast }: OrganizerDashboardProps) {
  const [tick, setTick] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<CampFormInput>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  void tick;
  const { camps, doctors } = getOrganizerDashboard(user.id);

  const totalCapacity = camps.reduce((acc, c) => acc + c.capacity, 0);
  const totalBooked = camps.reduce((acc, c) => acc + c.booked, 0);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (camp: CampView) => {
    setEditingId(camp.id);
    setForm({
      camp_name: camp.camp_name,
      camp_type: camp.camp_type,
      description: camp.description,
      location: camp.location,
      camp_date: camp.camp_date,
      start_time: camp.start_time || '09:00',
      end_time: camp.end_time || '16:00',
      capacity: camp.capacity,
      doctor_ids: camp.doctor_ids,
    });
    setFormError('');
    setFormOpen(true);
  };

  const toggleDoctor = (docId: number) => {
    setForm((prev) => ({
      ...prev,
      doctor_ids: prev.doctor_ids.includes(docId)
        ? prev.doctor_ids.filter((id) => id !== docId)
        : [...prev.doctor_ids, docId],
    }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const res = editingId
      ? updateOrganizerCamp(user.id, editingId, form)
      : createOrganizerCamp(user.id, form);

    if (!res.ok) {
      setFormError(res.error || 'Could not save camp.');
      return;
    }

    onToast('success', editingId ? 'Camp updated.' : 'Camp created and published.');
    setFormOpen(false);
    setTick((t) => t + 1);
  };

  const handleDelete = (campId: number) => {
    const res = deleteOrganizerCamp(user.id, campId);
    if (!res.ok) {
      onToast('error', res.error || 'Could not delete camp.');
      return;
    }
    setConfirmDeleteId(null);
    onToast('success', 'Camp deleted.');
    setTick((t) => t + 1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#52645F]">Organizer Console</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231F] mt-0.5">
            {user.name}
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Health Camp
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 bg-white border border-[#DDE5E2] rounded-xl overflow-hidden">
        <div className="p-5">
          <p className="text-xs text-[#52645F]">Managed Camps</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#10231F] mt-1">
            {camps.length}
          </p>
        </div>
        <div className="p-5 border-l border-[#EDF2F0]">
          <p className="text-xs text-[#52645F]">Total Registered</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F766E] mt-1">
            {totalBooked}
          </p>
        </div>
        <div className="p-5 border-l border-[#EDF2F0]">
          <p className="text-xs text-[#52645F]">Total Capacity</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#10231F] mt-1">
            {totalCapacity}
          </p>
        </div>
      </div>

      {/* Create / Edit Form Panel */}
      {formOpen && (
        <section className="bg-white border border-[#DDE5E2] rounded-xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-lg font-semibold text-[#10231F]">
              {editingId ? 'Edit Health Camp' : 'Create Health Camp'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close form"
              className="p-1.5 text-[#52645F] hover:text-[#10231F] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {formError && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#10231F] mb-1">Camp Name</label>
              <input
                type="text"
                required
                value={form.camp_name}
                onChange={(e) => setForm({ ...form, camp_name: e.target.value })}
                placeholder="e.g. Community Vision Checkup"
                className="w-full h-10 px-3 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#10231F] mb-1">Specialty Type</label>
              <select
                value={form.camp_type}
                onChange={(e) => setForm({ ...form, camp_type: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              >
                {CAMP_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#10231F] mb-1">Location / City</label>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. Bengaluru"
                className="w-full h-10 px-3 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#10231F] mb-1">Date</label>
              <input
                type="date"
                required
                value={form.camp_date}
                onChange={(e) => setForm({ ...form, camp_date: e.target.value })}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#10231F] mb-1">Start Time</label>
                <input
                  type="time"
                  value={form.start_time}
                  onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                  className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#10231F] mb-1">End Time</label>
                <input
                  type="time"
                  value={form.end_time}
                  onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                  className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#10231F] mb-1">Capacity</label>
              <input
                type="number"
                required
                min={1}
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#10231F] mb-1">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe screenings, checkups, and guidance offered..."
                className="w-full p-3 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <p className="text-xs font-medium text-[#10231F] mb-2">Assign Approved Doctors</p>
              <div className="flex flex-wrap gap-3">
                {doctors.map((doc) => (
                  <label
                    key={doc.id}
                    className="inline-flex items-center gap-2 text-sm text-[#10231F] px-3 py-2 border border-[#DDE5E2] rounded-lg bg-[#F7F9F8] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={form.doctor_ids.includes(doc.id)}
                      onChange={() => toggleDoctor(doc.id)}
                      className="w-4 h-4 accent-[#0F766E]"
                    />
                    <span>{doc.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="md:col-span-2 flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 text-sm font-medium text-[#10231F] hover:bg-[#EDF2F0] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
              >
                {editingId ? 'Save Changes' : 'Publish Camp'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Camps Table */}
      <section className="bg-white border border-[#DDE5E2] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EDF2F0]">
          <h2 className="font-display text-lg font-semibold text-[#10231F]">
            My Health Camps
          </h2>
        </div>

        {camps.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-[#52645F] mb-4">You haven't created any camps yet.</p>
            <button
              type="button"
              onClick={openCreate}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg cursor-pointer"
            >
              Create First Camp
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EDF2F0] bg-[#FAFBFB] text-xs font-medium text-[#52645F]">
                  <th className="py-3 px-6">Camp</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Doctors</th>
                  <th className="py-3 px-4 text-right">Booked</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F0] text-sm">
                {camps.map((camp) => (
                  <tr key={camp.id} className="hover:bg-[#FAFBFB]">
                    <td className="py-3.5 px-6">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/camp/${camp.id}`)}
                        className="font-medium text-[#10231F] hover:text-[#0F766E] text-left cursor-pointer"
                      >
                        {camp.camp_name}
                      </button>
                      <p className="text-xs text-[#52645F]">
                        {camp.camp_type} · {camp.location}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-mono tabular-nums text-xs text-[#10231F]">
                        {formatDisplayDate(camp.camp_date)}
                      </p>
                      <p className="text-xs text-[#52645F]">
                        {formatTimeRange(camp.start_time, camp.end_time)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#52645F]">
                      {camp.doctors.length > 0 ? camp.doctors.join(', ') : 'Unassigned'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#10231F] whitespace-nowrap">
                      {camp.booked} / {camp.capacity}
                    </td>
                    <td className={`py-3.5 px-4 text-xs font-medium whitespace-nowrap ${getStatusColorClass(camp.status)}`}>
                      {capitalize(camp.status)}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      {confirmDeleteId === camp.id ? (
                        <div className="inline-flex items-center gap-2 text-xs">
                          <span className="text-[#B91C1C] font-medium">Delete?</span>
                          <button
                            type="button"
                            onClick={() => handleDelete(camp.id)}
                            className="font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-[#52645F] hover:text-[#10231F] cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => openEdit(camp)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(camp.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
