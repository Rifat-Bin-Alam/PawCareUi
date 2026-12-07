'use client';

import React, { useState } from 'react';
import { CheckCircle2, ClipboardCheck, Clock } from 'lucide-react';
import { AppShell, StatusBadge } from '@/components/shared';
import { usePawCare } from '@/context/PawCareContext';
import { apiRequest } from '@/lib/api';

const CATEGORIES = [
  { value: 'GROOMING', label: 'Pet Grooming' },
  { value: 'BOARDING', label: 'Pet Boarding' },
  { value: 'WELLNESS', label: 'Pet Wellness & Daycare' },
  { value: 'VETERINARY', label: 'Veterinary Support' },
];

export default function ProviderApplicationPage() {
  const { user, refreshUser } = usePawCare();
  const [businessName, setBusinessName] = useState('');
  const [serviceCategory, setServiceCategory] = useState('GROOMING');
  const [businessAddress, setBusinessAddress] = useState('');
  const [businessDescription, setBusinessDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const appStatus = user?.providerApplicationStatus || 'NOT_APPLIED';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      await apiRequest('/users/provider-application', {
        method: 'POST',
        body: JSON.stringify({
          businessName: businessName.trim(),
          serviceCategory,
          businessAddress: businessAddress.trim(),
          businessDescription: businessDescription.trim(),
        }),
      });
      await refreshUser();
      setBusinessName('');
      setBusinessAddress('');
      setBusinessDescription('');
      setFeedback({
        type: 'success',
        text: 'Your partner application has been sent for Admin approval.',
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Unable to submit application.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell allowedRoles={['owner']} title="Become Service Staff">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Apply as PawCare Hub Partner / Service Staff
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Submit your grooming, boarding, or wellness studio credentials for Admin review.
              </p>
            </div>
            <StatusBadge status={appStatus} />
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

        {appStatus === 'PENDING' && (
          <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6">
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 text-amber-600" />
              <div>
                <h2 className="text-base font-bold text-amber-950">Application Under Review</h2>
                <p className="mt-1 text-sm text-amber-900">
                  Our Admin team is verifying your details. Once approved, your account role will
                  be upgraded to Service Staff.
                </p>
              </div>
            </div>
          </div>
        )}

        {appStatus === 'APPROVED' && (
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-emerald-950">Application Approved</h2>
                <p className="mt-1 text-sm text-emerald-900">
                  Your service staff status has been approved. Sign out and sign back in if your
                  portal navigation has not refreshed yet.
                </p>
              </div>
            </div>
          </div>
        )}

        {appStatus !== 'PENDING' && appStatus !== 'APPROVED' && (
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0D9488]">
              <ClipboardCheck className="h-4 w-4" /> Partner Application Details
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Studio / Practice Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. Dhaka Paws Grooming Lounge"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Primary Service Category
                </label>
                <select
                  value={serviceCategory}
                  onChange={(e) => setServiceCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Service Location / Address
              </label>
              <input
                type="text"
                required
                minLength={5}
                value={businessAddress}
                onChange={(e) => setBusinessAddress(e.target.value)}
                placeholder="Street, Area, City"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Experience &amp; Service Description (min 20 characters)
              </label>
              <textarea
                rows={4}
                required
                minLength={20}
                value={businessDescription}
                onChange={(e) => setBusinessDescription(e.target.value)}
                placeholder="Describe your pet care background, certifications, and hygiene standards..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-[#F97316] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
