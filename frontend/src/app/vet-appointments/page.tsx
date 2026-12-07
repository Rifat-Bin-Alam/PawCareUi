'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AppShell, Modal, StatusBadge, EmptyState } from '@/components/shared';
import { apiRequest } from '@/lib/api';
import { useCurrentDateStrings } from '@/lib/date-utils';
import {
  Calendar,
  CheckCircle2,
  XCircle,
  Stethoscope,
  Sparkles,
} from 'lucide-react';

interface VetBooking {
  id: number;
  bookingRef: string | null;
  petId: number;
  bookingDate: string;
  bookingTime: string;
  status: string;
  paymentStatus: string;
  notes: string | null;
  symptomSummary: string | null;
  pet?: {
    id: number;
    name: string;
    species: string;
    breed: string | null;
    gender: string;
    weight: number | null;
    weightUnit: string;
    healthStatus: string;
  } | null;
  owner?: { id: number; fullName: string; phone: string } | null;
  service?: { id: number; name: string } | null;
}

interface RescheduleReq {
  id: number;
  bookingId: number;
  requestedDate: string;
  requestedTime: string;
  reason: string | null;
  status: string;
  booking?: { bookingRef: string | null; pet?: { name: string } | null } | null;
}

export default function VetAppointmentsPage() {
  const { today } = useCurrentDateStrings();
  const [bookings, setBookings] = useState<VetBooking[]>([]);
  const [reschedules, setReschedules] = useState<RescheduleReq[]>([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Complete & Clinical Record Modal
  const [recordBooking, setRecordBooking] = useState<VetBooking | null>(null);
  const [examNotes, setExamNotes] = useState('');
  const [treatment, setTreatment] = useState('');
  const [prescription, setPrescription] = useState('');
  const [followUpAdvice, setFollowUpAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [petHealthStatus, setPetHealthStatus] = useState('Healthy');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [b, r] = await Promise.all([
        apiRequest<VetBooking[]>('/bookings/provider'),
        apiRequest<RescheduleReq[]>('/bookings/reschedule-requests'),
      ]);
      setBookings(Array.isArray(b) ? b : []);
      setReschedules(Array.isArray(r) ? r : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load appointments.',
      );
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

  async function updateStatus(id: number, status: 'CONFIRMED' | 'REJECTED') {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/bookings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setNotice(`Booking updated to ${status}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  }

  async function reviewReschedule(
    reqId: number,
    decision: 'APPROVE' | 'REJECT',
  ) {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/bookings/reschedule-requests/${reqId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      });
      setNotice(`Reschedule request ${decision.toLowerCase()}d.`);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Reschedule review failed.',
      );
    }
  }

  async function submitMedicalRecord(e: FormEvent) {
    e.preventDefault();
    if (!recordBooking) return;
    setSaving(true);
    setError('');
    try {
      await apiRequest('/medical-records', {
        method: 'POST',
        body: JSON.stringify({
          bookingId: recordBooking.id,
          examinationNotes: examNotes.trim(),
          diagnosis: examNotes.trim(),
          treatment: treatment.trim(),
          prescription: prescription.trim() || undefined,
          followUpAdvice: followUpAdvice.trim() || undefined,
          followUpDate: followUpDate || undefined,
          petHealthStatus,
          examinationDate: new Date().toISOString().slice(0, 10),
        }),
      });
      setRecordBooking(null);
      setExamNotes('');
      setTreatment('');
      setPrescription('');
      setFollowUpAdvice('');
      setFollowUpDate('');
      setNotice(
        'Clinical examination record saved and appointment marked COMPLETED!',
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save clinical record.',
      );
    } finally {
      setSaving(false);
    }
  }

  const pendingReschedules = reschedules.filter((r) => r.status === 'PENDING');
  const visible =
    filter === 'ALL' ? bookings : bookings.filter((b) => b.status === filter);

  return (
    <AppShell allowedRoles={['vet']} title="VETERINARY APPOINTMENTS 📅">
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          {['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map(
            (tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-4 py-2 rounded-full text-xs font-bold ${
                  filter === tab
                    ? 'bg-[#240702] text-white'
                    : 'bg-white border text-gray-700'
                }`}
              >
                {tab}
              </button>
            ),
          )}
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 font-semibold">
            {notice}
          </div>
        )}

        {pendingReschedules.length > 0 && (
          <div className="bg-[#E6D7FF]/40 rounded-3xl p-5 border border-[#E6D7FF] space-y-3">
            <h2 className="text-sm font-extrabold uppercase text-[#310E68]">
              Pending Reschedule Requests ({pendingReschedules.length})
            </h2>
            {pendingReschedules.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-bold">
                    {r.booking?.bookingRef || `Booking #${r.bookingId}`} —{' '}
                    {r.booking?.pet?.name}
                  </p>
                  <p className="text-gray-600">
                    Requested New Slot: <strong>{r.requestedDate}</strong> at{' '}
                    <strong>{r.requestedTime}</strong>
                    {r.reason ? ` • Reason: ${r.reason}` : ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => reviewReschedule(r.id, 'APPROVE')}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-bold"
                  >
                    Approve Move
                  </button>
                  <button
                    onClick={() => reviewReschedule(r.id, 'REJECT')}
                    className="px-3.5 py-1.5 rounded-xl bg-red-100 text-red-700 font-bold"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {loading ? (
          <div className="h-44 rounded-3xl bg-white animate-pulse" />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<Calendar size={44} />}
            title="No Appointments"
            description="No veterinary appointments match the selected filter."
          />
        ) : (
          <div className="space-y-4">
            {visible.map((b) => (
              <article
                key={b.id}
                className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-gray-500">
                      {b.bookingRef || `#${b.id}`}
                    </span>
                    <StatusBadge status={b.status} />
                    <StatusBadge status={b.paymentStatus} />
                  </div>
                  <h3 className="text-lg font-extrabold">
                    {b.service?.name} — {b.pet?.name} ({b.pet?.species})
                  </h3>
                  <p className="text-xs text-gray-600">
                    Owner: {b.owner?.fullName} ({b.owner?.phone}) •{' '}
                    <strong>
                      {b.bookingDate} at {b.bookingTime}
                    </strong>
                  </p>
                  {(b.symptomSummary || b.notes) && (
                    <p className="text-xs text-gray-700 bg-[#FBFBE8] px-3 py-1.5 rounded-xl mt-1">
                      <strong>Patient Notes:</strong>{' '}
                      {b.symptomSummary || b.notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {b.status === 'PENDING' && (
                    <>
                      <button
                        onClick={() => updateStatus(b.id, 'CONFIRMED')}
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <CheckCircle2 size={14} /> Accept
                      </button>
                      <button
                        onClick={() => updateStatus(b.id, 'REJECTED')}
                        className="px-4 py-2 rounded-xl bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1"
                      >
                        <XCircle size={14} /> Decline
                      </button>
                    </>
                  )}
                  {b.status === 'CONFIRMED' && (
                    <button
                      onClick={() => {
                        setRecordBooking(b);
                        setPetHealthStatus(b.pet?.healthStatus || 'Healthy');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#F26419] text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Stethoscope size={14} /> Record Exam &amp; Complete
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Record Clinical Examination & Complete Appointment Modal */}
      <Modal
        open={Boolean(recordBooking)}
        onClose={() => setRecordBooking(null)}
        title={
          recordBooking
            ? `Clinical Examination — ${recordBooking.pet?.name}`
            : 'Clinical Record'
        }
        size="lg"
      >
        <form onSubmit={submitMedicalRecord} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
              Examination Notes &amp; Findings *
            </label>
            <textarea
              required
              rows={3}
              value={examNotes}
              onChange={(e) => setExamNotes(e.target.value)}
              placeholder="Vitals, physical findings, diagnosis..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
              Treatment Provided *
            </label>
            <textarea
              required
              rows={2}
              value={treatment}
              onChange={(e) => setTreatment(e.target.value)}
              placeholder="Treatment administered during visit..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Prescription (Optional)
              </label>
              <input
                type="text"
                value={prescription}
                onChange={(e) => setPrescription(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Updated Pet Health Status
              </label>
              <select
                value={petHealthStatus}
                onChange={(e) => setPetHealthStatus(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
              >
                <option value="Healthy">Healthy</option>
                <option value="Under Treatment">Under Treatment</option>
                <option value="Needs Attention">Needs Attention</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Care Advice
              </label>
              <input
                type="text"
                value={followUpAdvice}
                onChange={(e) => setFollowUpAdvice(e.target.value)}
                placeholder="Home care instructions..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Recommended Follow-Up Date
              </label>
              <input
                type="date"
                min={today || undefined}
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRecordBooking(null)}
              className="px-4 py-2 rounded-xl border text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#F26419] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Sparkles size={14} />{' '}
              {saving ? 'Saving...' : 'Save Notes & Complete Visit'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
