'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Building2, CheckCircle2, Layers, Plus, Trash2, XCircle } from 'lucide-react';
import { AppShell, Modal, StatusBadge } from '@/components/shared';
import { apiRequest } from '@/lib/api';

interface DepartmentRow {
  id: number;
  name: string;
  slug: string;
  description?: string;
  isActive: boolean;
}

interface CategoryRow {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  isActive: boolean;
  departmentId?: number | null;
  department?: { name?: string };
}

interface ProviderAppRow {
  id: number;
  businessName: string;
  serviceCategory: string;
  businessAddress: string;
  businessDescription: string;
  status: string;
  createdAt: string;
  user?: {
    fullName?: string;
    email?: string;
  };
}

interface ServiceRow {
  id: number;
  name: string;
  category: string;
  price: number;
  durationMinutes: number;
  isActive: boolean;
  provider?: { fullName?: string };
}

export default function AdminApprovalsPage() {
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [applications, setApplications] = useState<ProviderAppRow[]>([]);
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [deptModal, setDeptModal] = useState(false);
  const [deptForm, setDeptForm] = useState({ name: '', slug: '', description: '' });

  const [catModal, setCatModal] = useState(false);
  const [catForm, setCatForm] = useState({ name: '', code: '', departmentId: '' });

  const loadAll = useCallback(async () => {
    try {
      const [deptList, catList, appList, svcList] = await Promise.all([
        apiRequest<DepartmentRow[]>('/departments/admin/all'),
        apiRequest<CategoryRow[]>('/departments/categories'),
        apiRequest<ProviderAppRow[]>('/users/admin/provider-applications'),
        apiRequest<ServiceRow[]>('/services/admin/all'),
      ]);
      setDepartments(Array.isArray(deptList) ? deptList : []);
      setCategories(Array.isArray(catList) ? catList : []);
      setApplications(Array.isArray(appList) ? appList : []);
      setServices(Array.isArray(svcList) ? svcList : []);
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Unable to load governance workspace.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAll]);

  const handleApplication = async (id: number, action: 'approve' | 'reject') => {
    setFeedback(null);
    try {
      await apiRequest(`/users/admin/provider-applications/${id}/${action}`, {
        method: 'PATCH',
      });
      setFeedback({
        type: 'success',
        text: `Application #${id} ${action === 'approve' ? 'approved' : 'rejected'}.`,
      });
      await loadAll();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not update application.',
      });
    }
  };

  const handleToggleService = async (svc: ServiceRow) => {
    setFeedback(null);
    try {
      await apiRequest(`/services/${svc.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !svc.isActive }),
      });
      setFeedback({ type: 'success', text: `${svc.name} updated.` });
      await loadAll();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not toggle service.',
      });
    }
  };

  const handleDeleteService = async (svc: ServiceRow) => {
    setFeedback(null);
    try {
      await apiRequest(`/services/${svc.id}`, { method: 'DELETE' });
      setFeedback({ type: 'success', text: `${svc.name} removed.` });
      await loadAll();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not remove service.',
      });
    }
  };

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/departments', {
        method: 'POST',
        body: JSON.stringify({
          name: deptForm.name.trim(),
          slug:
            deptForm.slug.trim() ||
            deptForm.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          description: deptForm.description.trim() || undefined,
        }),
      });
      setDeptModal(false);
      setDeptForm({ name: '', slug: '', description: '' });
      setFeedback({ type: 'success', text: 'New department created.' });
      await loadAll();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not add department.',
      });
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const deptId = Number(catForm.departmentId || departments[0]?.id || 0);
    if (!deptId) {
      setFeedback({ type: 'error', text: 'Please select a department first.' });
      return;
    }
    try {
      await apiRequest('/departments/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: catForm.name.trim(),
          code: (
            catForm.code.trim() ||
            catForm.name.trim().replace(/[^a-zA-Z0-9]+/g, '_')
          ).toUpperCase(),
          departmentId: deptId,
        }),
      });
      setCatModal(false);
      setCatForm({ name: '', code: '', departmentId: '' });
      setFeedback({ type: 'success', text: 'New service category created.' });
      await loadAll();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not add category.',
      });
    }
  };

  return (
    <AppShell allowedRoles={['admin']} title="Departments, Services & Approvals">
      <div className="space-y-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">
            Clinic Structure, Services &amp; Staff Applications
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage clinical departments, service categories, catalog packages, and incoming staff
            applications.
          </p>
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

        {loading ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading catalog governance...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-[#0D9488]" />
                    <h2 className="text-lg font-bold text-slate-900">Departments</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeptModal(true)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Department
                  </button>
                </div>
                <div className="space-y-2.5">
                  {departments.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between rounded-2xl border border-slate-100 bg-[#FAF9F6] px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{d.name}</p>
                        <p className="text-xs text-slate-500">{d.description || d.slug}</p>
                      </div>
                      <StatusBadge status={d.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="h-5 w-5 text-[#F97316]" />
                    <h2 className="text-lg font-bold text-slate-900">Service Categories</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCatModal(true)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#F97316] px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-600"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Category
                  </button>
                </div>
                <div className="space-y-2.5">
                  {categories.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-2xl border border-slate-100 bg-[#FAF9F6] px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{c.name}</p>
                        <p className="text-xs text-slate-500">
                          Code: {c.code}
                          {c.department?.name ? ` • ${c.department.name}` : ''}
                        </p>
                      </div>
                      <StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-900">
                Provider / Staff Applications ({applications.length})
              </h2>
              {applications.length === 0 ? (
                <p className="text-sm text-slate-500">No applications submitted yet.</p>
              ) : (
                <div className="space-y-3">
                  {applications.map((app) => (
                    <div
                      key={app.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-100 bg-[#FAF9F6] p-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {app.user?.fullName || app.businessName}
                          </span>
                          <StatusBadge status={app.status} />
                        </div>
                        <p className="text-xs text-slate-600">
                          {app.user?.email || 'Applicant'} • {app.businessName} •{' '}
                          {app.serviceCategory} ({app.businessAddress})
                        </p>
                      </div>
                      {app.status === 'PENDING' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleApplication(app.id, 'approve')}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleApplication(app.id, 'reject')}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-900">
                All Clinic Services ({services.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Service</th>
                      <th className="px-4 py-3">Staff</th>
                      <th className="px-4 py-3">Price</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {services.map((svc) => (
                      <tr key={svc.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{svc.name}</p>
                          <p className="text-xs text-slate-500">
                            {svc.category} • {svc.durationMinutes} min
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {svc.provider?.fullName || 'Clinic Staff'}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          ৳{Number(svc.price).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={svc.isActive ? 'ACTIVE' : 'INACTIVE'} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => void handleToggleService(svc)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {svc.isActive ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteService(svc)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3 w-3" /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      <Modal open={deptModal} onClose={() => setDeptModal(false)} title="Create Department">
        <form onSubmit={handleCreateDept} className="space-y-3">
          <input
            type="text"
            required
            placeholder="Department Name (e.g. Dental Care)"
            value={deptForm.name}
            onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Slug (optional, auto-generated)"
            value={deptForm.slug}
            onChange={(e) => setDeptForm({ ...deptForm, slug: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Short description"
            value={deptForm.description}
            onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeptModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0D9488] px-4 py-2 text-sm font-semibold text-white"
            >
              Create
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={catModal} onClose={() => setCatModal(false)} title="Create Service Category">
        <form onSubmit={handleCreateCategory} className="space-y-3">
          <input
            type="text"
            required
            placeholder="Category Name (e.g. Vaccination)"
            value={catForm.name}
            onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Code (e.g. VACCINATION)"
            value={catForm.code}
            onChange={(e) => setCatForm({ ...catForm, code: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <select
            required
            value={catForm.departmentId || (departments[0] ? String(departments[0].id) : '')}
            onChange={(e) => setCatForm({ ...catForm, departmentId: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCatModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white"
            >
              Create
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
