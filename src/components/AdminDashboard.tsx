import { useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import type { CampStatus, SessionUser } from '../types/healthcamp';
import {
  adminAssignDoctors,
  adminDeleteUser,
  adminSetCampStatus,
  adminSetOrganizerApproval,
  adminToggleBlockUser,
  exportDatabaseJson,
  getAdminDashboard,
  resetDemoDatabase,
} from '../lib/store';
import { capitalize, formatDisplayDate, getStatusColorClass } from '../lib/format';

interface AdminDashboardProps {
  user: SessionUser;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function AdminDashboard({ user, onToast }: AdminDashboardProps) {
  const [tick, setTick] = useState(0);
  const [tab, setTab] = useState<'overview' | 'users' | 'camps'>('overview');
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<number | null>(null);
  const [editingCampDocsId, setEditingCampDocsId] = useState<number | null>(null);
  const [draftDocIds, setDraftDocIds] = useState<number[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);

  void tick;
  const data = getAdminDashboard();
  const maxRoleCount = Math.max(1, ...data.analytics.usersByRole.map((r) => r.value));
  const maxCampBooked = Math.max(1, ...data.analytics.registrationsByCamp.map((r) => r.value));

  const handleApproval = (orgId: number, status: 'approved' | 'rejected') => {
    const res = adminSetOrganizerApproval(orgId, status);
    if (!res.ok) {
      onToast('error', res.error || 'Could not update organizer.');
      return;
    }
    onToast('success', `Organizer ${status}.`);
    setTick((t) => t + 1);
  };

  const handleToggleBlock = (targetId: number) => {
    const res = adminToggleBlockUser(user.id, targetId);
    if (!res.ok) {
      onToast('error', res.error || 'Could not update user.');
      return;
    }
    onToast('success', res.blocked ? 'User blocked.' : 'User unblocked.');
    setTick((t) => t + 1);
  };

  const handleDeleteUser = (targetId: number) => {
    const res = adminDeleteUser(user.id, targetId);
    if (!res.ok) {
      onToast('error', res.error || 'Could not delete user.');
      return;
    }
    setConfirmDeleteUserId(null);
    onToast('success', 'User deleted.');
    setTick((t) => t + 1);
  };

  const handleCampStatus = (campId: number, status: CampStatus) => {
    const res = adminSetCampStatus(campId, status);
    if (!res.ok) {
      onToast('error', res.error || 'Could not update camp status.');
      return;
    }
    onToast('success', `Camp status set to ${status}.`);
    setTick((t) => t + 1);
  };

  const openDoctorEditor = (campId: number, currentDocIds: number[]) => {
    setEditingCampDocsId(campId);
    setDraftDocIds(currentDocIds);
  };

  const saveDoctorEditor = (campId: number) => {
    const res = adminAssignDoctors(campId, draftDocIds);
    if (!res.ok) {
      onToast('error', res.error || 'Could not update doctors.');
      return;
    }
    setEditingCampDocsId(null);
    onToast('success', 'Assigned doctors updated.');
    setTick((t) => t + 1);
  };

  const handleExport = () => {
    const json = exportDatabaseJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'healthcamp-connect-data.json';
    a.click();
    URL.revokeObjectURL(url);
    onToast('success', 'Exported local database snapshot.');
  };

  const handleReset = async () => {
    await resetDemoDatabase();
    setConfirmReset(false);
    onToast('success', 'Demo dataset restored.');
    setTick((t) => t + 1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#52645F]">Administration</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231F] mt-0.5">
            Program Overview
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#10231F] bg-white border border-[#DDE5E2] hover:bg-[#F7F9F8] rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          {confirmReset ? (
            <div className="inline-flex items-center gap-2 px-3 py-2 text-xs bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
              <span className="text-[#B91C1C] font-medium">Reset sample data?</span>
              <button
                type="button"
                onClick={handleReset}
                className="font-semibold text-[#B91C1C] hover:underline cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-[#52645F] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#52645F] bg-white border border-[#DDE5E2] hover:text-[#10231F] rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Data
            </button>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#DDE5E2] rounded-xl overflow-hidden">
        <div className="p-5">
          <p className="text-xs text-[#52645F]">Total Users</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#10231F] mt-1">
            {data.stats.total_users}
          </p>
        </div>
        <div className="p-5 border-l border-[#EDF2F0]">
          <p className="text-xs text-[#52645F]">Total Camps</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#10231F] mt-1">
            {data.stats.total_camps}
          </p>
        </div>
        <div className="p-5 border-t lg:border-t-0 lg:border-l border-[#EDF2F0]">
          <p className="text-xs text-[#52645F]">Registrations</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F766E] mt-1">
            {data.stats.total_registrations}
          </p>
        </div>
        <div className="p-5 border-t lg:border-t-0 border-l border-[#EDF2F0]">
          <p className="text-xs text-[#52645F]">Pending Organizers</p>
          <p
            className={`font-mono tabular-nums text-2xl font-semibold mt-1 ${
              data.stats.pending_organizers > 0 ? 'text-[#B45309]' : 'text-[#10231F]'
            }`}
          >
            {data.stats.pending_organizers}
          </p>
        </div>
      </div>

      {/* Section tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#EAEFEC] rounded-lg w-fit">
        {(
          [
            { id: 'overview', label: 'Overview & Approvals' },
            { id: 'users', label: 'Users' },
            { id: 'camps', label: 'Camps & Doctors' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id ? 'bg-white text-[#10231F] shadow-sm' : 'text-[#52645F] hover:text-[#10231F]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-8">
          {/* Pending Organizer Approvals */}
          <section className="bg-white border border-[#DDE5E2] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EDF2F0] flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#10231F]">
                Pending Organizer Approvals
              </h2>
              <span className="text-xs font-mono tabular-nums text-[#52645F]">
                {data.pendingOrganizers.length} pending
              </span>
            </div>

            {data.pendingOrganizers.length === 0 ? (
              <div className="p-8 text-sm text-[#52645F] text-center">
                All organizer accounts have been reviewed.
              </div>
            ) : (
              <div className="divide-y divide-[#EDF2F0]">
                {data.pendingOrganizers.map((org) => (
                  <div
                    key={org.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#10231F]">{org.name}</p>
                      <p className="text-xs text-[#52645F]">
                        {org.email} · Applied{' '}
                        <span className="font-mono tabular-nums">
                          {formatDisplayDate(org.created_at)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleApproval(org.id, 'approved')}
                        className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApproval(org.id, 'rejected')}
                        className="px-3.5 py-2 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-lg cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Analytics Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-[#DDE5E2] rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-[#10231F] mb-1">
                Users by Role
              </h2>
              <p className="text-xs text-[#52645F] mb-6">
                Distribution across patient, organizer, and doctor accounts.
              </p>
              <div className="space-y-4">
                {data.analytics.usersByRole.map((row) => (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#10231F] font-medium">{row.label}</span>
                      <span className="font-mono tabular-nums text-[#52645F]">{row.value}</span>
                    </div>
                    <div className="h-3 w-full bg-[#EDF2F0] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0F766E] rounded-full transition-all"
                        style={{ width: `${Math.round((row.value / maxRoleCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white border border-[#DDE5E2] rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-[#10231F] mb-1">
                Registrations by Camp
              </h2>
              <p className="text-xs text-[#52645F] mb-6">
                Active and completed bookings per health camp.
              </p>
              <div className="space-y-4">
                {data.analytics.registrationsByCamp.map((row) => (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-4 text-sm">
                      <span className="text-[#10231F] font-medium truncate">{row.label}</span>
                      <span className="font-mono tabular-nums text-[#52645F] shrink-0">
                        {row.value}
                      </span>
                    </div>
                    <div className="h-3 w-full bg-[#EDF2F0] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#10231F] rounded-full transition-all"
                        style={{ width: `${Math.round((row.value / maxCampBooked) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <section className="bg-white border border-[#DDE5E2] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EDF2F0]">
            <h2 className="font-display text-lg font-semibold text-[#10231F]">All Users</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EDF2F0] bg-[#FAFBFB] text-xs font-medium text-[#52645F]">
                  <th className="py-3 px-6">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F0] text-sm">
                {data.users.map((u) => {
                  const isSelf = u.id === user.id;
                  return (
                    <tr key={u.id} className="hover:bg-[#FAFBFB]">
                      <td className="py-3.5 px-6 font-medium text-[#10231F] whitespace-nowrap">
                        {u.name}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#52645F] whitespace-nowrap">
                        {u.email}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#10231F] whitespace-nowrap">
                        {capitalize(u.role)}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-xs font-medium whitespace-nowrap ${
                          u.blocked ? 'text-[#B91C1C]' : getStatusColorClass(u.status)
                        }`}
                      >
                        {u.blocked ? 'Blocked' : capitalize(u.status)}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        {isSelf ? (
                          <span className="text-xs text-[#52645F]">Current admin</span>
                        ) : confirmDeleteUserId === u.id ? (
                          <div className="inline-flex items-center gap-2 text-xs">
                            <span className="text-[#B91C1C] font-medium">Delete?</span>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u.id)}
                              className="font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUserId(null)}
                              className="text-[#52645F] cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-3 text-xs">
                            <button
                              type="button"
                              onClick={() => handleToggleBlock(u.id)}
                              className="font-medium text-[#0F766E] hover:underline cursor-pointer"
                            >
                              {u.blocked ? 'Unblock' : 'Block'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUserId(u.id)}
                              className="font-medium text-[#B91C1C] hover:underline cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'camps' && (
        <section className="bg-white border border-[#DDE5E2] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EDF2F0]">
            <h2 className="font-display text-lg font-semibold text-[#10231F]">
              Camps & Doctor Assignments
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EDF2F0] bg-[#FAFBFB] text-xs font-medium text-[#52645F]">
                  <th className="py-3 px-6">Camp</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Booked</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6">Assigned Doctors</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F0] text-sm">
                {data.camps.map((c) => {
                  const isEditing = editingCampDocsId === c.id;
                  return (
                    <tr key={c.id} className="hover:bg-[#FAFBFB] align-top">
                      <td className="py-3.5 px-6">
                        <p className="font-medium text-[#10231F]">{c.camp_name}</p>
                        <p className="text-xs text-[#52645F]">
                          {c.camp_type} · {c.location} · {c.organizer_name}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-[#52645F] whitespace-nowrap">
                        {formatDisplayDate(c.camp_date)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#10231F] whitespace-nowrap">
                        {c.booked}/{c.capacity}
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={c.status}
                          onChange={(e) => handleCampStatus(c.id, e.target.value as CampStatus)}
                          aria-label={`Status for ${c.camp_name}`}
                          className="h-9 px-2.5 text-xs bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg text-[#10231F]"
                        >
                          <option value="pending">Pending</option>
                          <option value="approved">Approved</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-6">
                        {isEditing ? (
                          <div className="space-y-2 min-w-[200px]">
                            {data.doctors.map((doc) => (
                              <label
                                key={doc.id}
                                className="flex items-center gap-2 text-xs text-[#10231F] cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={draftDocIds.includes(doc.id)}
                                  onChange={() =>
                                    setDraftDocIds((prev) =>
                                      prev.includes(doc.id)
                                        ? prev.filter((id) => id !== doc.id)
                                        : [...prev, doc.id]
                                    )
                                  }
                                  className="w-3.5 h-3.5 accent-[#0F766E]"
                                />
                                <span>{doc.name}</span>
                              </label>
                            ))}
                            <div className="flex items-center gap-3 pt-1">
                              <button
                                type="button"
                                onClick={() => saveDoctorEditor(c.id)}
                                className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCampDocsId(null)}
                                className="text-xs text-[#52645F] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-xs text-[#52645F]">
                              {c.doctors.length > 0 ? c.doctors.join(', ') : 'Unassigned'}
                            </span>
                            <button
                              type="button"
                              onClick={() => openDoctorEditor(c.id, c.doctor_ids)}
                              className="text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Assign
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
