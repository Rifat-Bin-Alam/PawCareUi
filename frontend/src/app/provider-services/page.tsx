'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Briefcase, Edit3, Plus, Trash2 } from 'lucide-react';
import { AppShell, EmptyState, Modal, StatusBadge } from '@/components/shared';
import { apiRequest } from '@/lib/api';

interface DepartmentItem {
  id: number;
  name: string;
  slug: string;
}

interface ProviderService {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  advanceAmount: number;
  durationMinutes: number;
  departmentId?: number | null;
  isActive: boolean;
}

const DEFAULT_FORM = {
  name: '',
  category: 'GROOMING',
  description: '',
  price: '1200',
  advanceAmount: '300',
  durationMinutes: '60',
  departmentId: '',
  isActive: true,
};

export default function ProviderServicesPage() {
  const [services, setServices] = useState<ProviderService[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProviderService | null>(null);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [svcList, deptList] = await Promise.all([
        apiRequest<ProviderService[]>('/services/provider/mine'),
        apiRequest<DepartmentItem[]>('/departments'),
      ]);
      setServices(Array.isArray(svcList) ? svcList : []);
      setDepartments(Array.isArray(deptList) ? deptList : []);
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Unable to load services.',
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

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      ...DEFAULT_FORM,
      departmentId: departments[0] ? String(departments[0].id) : '',
    });
    setModalOpen(true);
  };

  const openEditModal = (svc: ProviderService) => {
    setEditing(svc);
    setForm({
      name: svc.name,
      category: svc.category,
      description: svc.description,
      price: String(svc.price),
      advanceAmount: String(svc.advanceAmount ?? 0),
      durationMinutes: String(svc.durationMinutes),
      departmentId: svc.departmentId ? String(svc.departmentId) : '',
      isActive: svc.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        advanceAmount: Number(form.advanceAmount || 0),
        durationMinutes: Number(form.durationMinutes),
        departmentId: form.departmentId ? Number(form.departmentId) : undefined,
        ...(editing ? { isActive: form.isActive } : {}),
      };

      if (editing) {
        await apiRequest(`/services/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setFeedback({ type: 'success', text: `${form.name} has been updated.` });
      } else {
        await apiRequest('/services', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setFeedback({ type: 'success', text: `${form.name} is now available for booking.` });
      }

      setModalOpen(false);
      await loadData();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not save service.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (svc: ProviderService) => {
    setFeedback(null);
    try {
      await apiRequest(`/services/${svc.id}`, { method: 'DELETE' });
      setFeedback({ type: 'success', text: `${svc.name} was deleted.` });
      await loadData();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not delete service.',
      });
    }
  };

  return (
    <AppShell allowedRoles={['provider']} title="Service Packages">
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Manage Care Services</h1>
            <p className="mt-1 text-sm text-slate-500">
              Create and maintain grooming, boarding, bathing, and wellness packages with transparent
              fees.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F97316] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
          >
            <Plus className="h-4 w-4" /> Add New Service
          </button>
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
            Loading your service packages...
          </div>
        ) : services.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-10">
            <EmptyState
              icon={<Briefcase className="h-8 w-8 text-slate-400" />}
              title="No service packages created"
              description="Publish your first grooming, boarding, or wellness service so pet owners can book slots with you."
              action={
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="rounded-xl bg-[#0D9488] px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
                >
                  Create First Service
                </button>
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {services.map((svc) => (
              <div
                key={svc.id}
                className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-[#0D9488]">
                      {svc.category}
                    </span>
                    <StatusBadge status={svc.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-slate-900">{svc.name}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 line-clamp-3">{svc.description}</p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Total Fee</span>
                    <span className="font-bold text-slate-900">
                      ৳{Number(svc.price).toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                    <span>Advance Deposit</span>
                    <span>৳{Number(svc.advanceAmount || 0).toLocaleString()}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                    <span>Duration</span>
                    <span>{svc.durationMinutes} mins</span>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(svc)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(svc)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Service Package' : 'Add Service Package'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Service Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Full Breed Spa & Coat Grooming"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
              >
                <option value="GROOMING">Grooming</option>
                <option value="BOARDING">Boarding</option>
                <option value="WELLNESS">Wellness &amp; Daycare</option>
                <option value="VETERINARY">Veterinary</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Department</label>
              <select
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
              >
                <option value="">Auto / Default</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Price (BDT)</label>
              <input
                type="number"
                min={50}
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Advance (BDT)
              </label>
              <input
                type="number"
                min={0}
                value={form.advanceAmount}
                onChange={(e) => setForm({ ...form, advanceAmount: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Duration (Min)
              </label>
              <input
                type="number"
                min={15}
                required
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
            <textarea
              rows={3}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe what is included in this service package..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
            />
          </div>

          {editing && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="rounded border-slate-300"
              />
              Service is active and bookable by pet owners
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#F97316] px-5 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Publish Service'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
