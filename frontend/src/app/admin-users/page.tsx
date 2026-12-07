'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Shield, UserPlus } from 'lucide-react';
import { AppShell, Modal, StatusBadge } from '@/components/shared';
import { apiRequest } from '@/lib/api';

interface AdminUserRow {
  id: number;
  fullName: string;
  email: string;
  phone?: string | null;
  role: string;
  accountStatus: string;
  specialty?: string | null;
  department?: { id: number; name: string } | null;
}

interface DepartmentRow {
  id: number;
  name: string;
}

const INITIAL_STAFF_FORM = {
  fullName: '',
  email: '',
  password: '',
  phone: '',
  role: 'VETERINARIAN' as 'VETERINARIAN' | 'SERVICE_STAFF',
  departmentId: '',
  title: '',
  specialty: '',
  licenseNumber: '',
  experienceYears: '3',
  bio: '',
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_STAFF_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [userList, deptList] = await Promise.all([
        apiRequest<AdminUserRow[]>('/users/admin/all'),
        apiRequest<DepartmentRow[]>('/departments/admin/all'),
      ]);
      setUsers(Array.isArray(userList) ? userList : []);
      setDepartments(Array.isArray(deptList) ? deptList : []);
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Unable to load user directory.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleStatusChange = async (
    userId: number,
    accountStatus: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED',
  ) => {
    setFeedback(null);
    try {
      await apiRequest(`/users/admin/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ accountStatus }),
      });
      setFeedback({ type: 'success', text: `User #${userId} status set to ${accountStatus}.` });
      await loadData();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not change account status.',
      });
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      await apiRequest('/users/admin/staff', {
        method: 'POST',
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim(),
          role: form.role,
          departmentId: form.departmentId ? Number(form.departmentId) : undefined,
          title: form.title.trim() || undefined,
          specialty: form.specialty.trim() || undefined,
          licenseNumber: form.licenseNumber.trim() || undefined,
          experienceYears: form.experienceYears ? Number(form.experienceYears) : undefined,
          bio: form.bio.trim() || undefined,
        }),
      });
      setFeedback({
        type: 'success',
        text: `${form.fullName} has been provisioned as ${form.role}.`,
      });
      setModalOpen(false);
      setForm(INITIAL_STAFF_FORM);
      await loadData();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not onboard staff account.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!`${u.fullName} ${u.email} ${u.role}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [roleFilter, search, users]);

  return (
    <AppShell allowedRoles={['admin']} title="User & Staff Directory">
      <div className="space-y-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Users &amp; Staff Onboarding</h1>
              <p className="mt-1 text-sm text-slate-500">
                Provision veterinarians and service staff, and govern user account status.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setForm({
                  ...INITIAL_STAFF_FORM,
                  departmentId: departments[0] ? String(departments[0].id) : '',
                });
                setModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F97316] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-orange-600"
            >
              <UserPlus className="h-4 w-4" /> Onboard Vet / Staff
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
            >
              <option value="ALL">All Roles</option>
              <option value="PET_OWNER">Pet Owners</option>
              <option value="VETERINARIAN">Veterinarians</option>
              <option value="SERVICE_STAFF">Service Staff</option>
              <option value="ADMIN">Admins</option>
            </select>
          </div>
        </div>

        {feedback && (
          <div
            className={`rounded-2xl border px-4 py-3 text-sm font-medium ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">Loading directory...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">User</th>
                    <th className="px-5 py-3.5">Role &amp; Dept</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Governance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">{u.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {u.email} {u.phone ? `• ${u.phone}` : ''}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          <Shield className="h-3 w-3 text-[#0D9488]" /> {u.role}
                        </span>
                        {u.department?.name && (
                          <p className="mt-1 text-xs text-slate-500">{u.department.name}</p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={u.accountStatus || 'ACTIVE'} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {u.accountStatus !== 'ACTIVE' && (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(u.id, 'ACTIVE')}
                              className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              Activate
                            </button>
                          )}
                          {u.accountStatus === 'ACTIVE' && u.role !== 'ADMIN' && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleStatusChange(u.id, 'SUSPENDED')}
                                className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100"
                              >
                                Suspend
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleStatusChange(u.id, 'DEACTIVATED')}
                                className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                Deactivate
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Onboard Veterinarian or Service Staff"
      >
        <form onSubmit={handleCreateStaff} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Role</label>
              <select
                value={form.role}
                onChange={(e) =>
                  setForm({ ...form, role: e.target.value as 'VETERINARIAN' | 'SERVICE_STAFF' })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              >
                <option value="VETERINARIAN">Veterinarian</option>
                <option value="SERVICE_STAFF">Service Staff</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Phone</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+88017..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Initial Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Department</label>
              <select
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              >
                <option value="">None</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Title</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Senior Vet Surgeon"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Specialty</label>
              <input
                type="text"
                value={form.specialty}
                onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                placeholder="e.g. Internal Medicine / Grooming"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#0D9488] px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {submitting ? 'Provisioning...' : 'Create Staff Account'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
