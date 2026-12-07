'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, RefreshCw, Search } from 'lucide-react';
import { AppShell, EmptyState, Modal, StatusBadge } from '@/components/shared';
import { apiRequest } from '@/lib/api';

interface AdminBookingRow {
  id: number;
  bookingRef: string;
  status: string;
  paymentStatus: string;
  bookingDate: string;
  bookingTime: string;
  totalAmount: number;
  advanceAmount: number;
  cancellationStatus?: string | null;
  refundStatus?: string | null;
  cancellationReason?: string | null;
  pet?: { name?: string; species?: string };
  owner?: { fullName?: string; email?: string };
  service?: { name?: string; category?: string };
  provider?: { fullName?: string; role?: string };
}

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<AdminBookingRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refundModal, setRefundModal] = useState<AdminBookingRow | null>(null);
  const [txRef, setTxRef] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadBookings = useCallback(async () => {
    try {
      const list = await apiRequest<AdminBookingRow[]>('/bookings/admin/all');
      setBookings(Array.isArray(list) ? list : []);
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Unable to fetch all bookings.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadBookings();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadBookings]);

  const handleCancellationReview = async (id: number, decision: 'APPROVE' | 'REJECT') => {
    setFeedback(null);
    try {
      await apiRequest(`/bookings/${id}/cancellation-review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      });
      setFeedback({ type: 'success', text: `Booking #${id} cancellation ${decision}.` });
      await loadBookings();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not review cancellation.',
      });
    }
  };

  const handleRefundReview = async (id: number, decision: 'APPROVE' | 'REJECT') => {
    setFeedback(null);
    try {
      await apiRequest(`/bookings/${id}/refund-review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      });
      setFeedback({ type: 'success', text: `Booking #${id} refund ${decision}.` });
      await loadBookings();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not review refund.',
      });
    }
  };

  const handleProcessRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundModal) return;
    setFeedback(null);
    try {
      await apiRequest(`/bookings/${refundModal.id}/refund-process`, {
        method: 'PATCH',
        body: JSON.stringify({ transactionReference: txRef.trim() }),
      });
      setFeedback({ type: 'success', text: `Refund processed for ${refundModal.bookingRef}.` });
      setRefundModal(null);
      setTxRef('');
      await loadBookings();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not process refund.',
      });
    }
  };

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter === 'CANCELLATION_PENDING') {
        if (b.cancellationStatus !== 'REQUESTED') return false;
      } else if (statusFilter === 'REFUND_PENDING') {
        if (b.refundStatus !== 'REQUESTED' && b.refundStatus !== 'APPROVED') return false;
      } else if (statusFilter !== 'ALL' && b.status !== statusFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${b.bookingRef} ${b.owner?.fullName || ''} ${b.pet?.name || ''} ${b.service?.name || ''} ${b.provider?.fullName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, search, statusFilter]);

  return (
    <AppShell allowedRoles={['admin']} title="All Bookings & Refunds">
      <div className="space-y-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Global Bookings, Cancellations &amp; Refunds
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Inspect every appointment across departments and authorize cancellations or refunds.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadBookings();
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by booking ref, owner, pet, service, or staff..."
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
            >
              <option value="ALL">All Bookings</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="CANCELLATION_PENDING">Cancellation Requests</option>
              <option value="REFUND_PENDING">Refund Queue</option>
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

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading booking ledger...</div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="h-8 w-8 text-slate-400" />}
              title="No bookings match this filter"
              description="Try switching filters or clearing the search box."
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-100 bg-[#FAF9F6] p-4 lg:flex-row lg:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {b.bookingRef || `#${b.id}`}
                      </span>
                      <StatusBadge status={b.status} />
                      <StatusBadge status={b.paymentStatus} />
                      {b.cancellationStatus && b.cancellationStatus !== 'NONE' && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          Cancel: {b.cancellationStatus}
                        </span>
                      )}
                      {b.refundStatus && b.refundStatus !== 'NONE' && (
                        <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                          Refund: {b.refundStatus}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-slate-900">
                      {b.service?.name || 'Service'} — {b.pet?.name || 'Pet'}
                    </p>
                    <p className="text-xs text-slate-600">
                      Owner: {b.owner?.fullName || 'N/A'} • Assigned:{' '}
                      {b.provider?.fullName || 'Clinic'} • {b.bookingDate} at {b.bookingTime} • ৳
                      {Number(b.totalAmount || 0).toLocaleString()}
                    </p>
                    {b.cancellationReason && (
                      <p className="text-xs text-rose-700">Reason: {b.cancellationReason}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {b.cancellationStatus === 'REQUESTED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleCancellationReview(b.id, 'APPROVE')}
                          className="rounded-xl bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                        >
                          Approve Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCancellationReview(b.id, 'REJECT')}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                        >
                          Reject Cancel
                        </button>
                      </>
                    )}
                    {b.refundStatus === 'REQUESTED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleRefundReview(b.id, 'APPROVE')}
                          className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
                          Approve Refund
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRefundReview(b.id, 'REJECT')}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                        >
                          Deny Refund
                        </button>
                      </>
                    )}
                    {b.refundStatus === 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => {
                          setRefundModal(b);
                          setTxRef(`REF-${b.id}-${Date.now().toString().slice(-6)}`);
                        }}
                        className="rounded-xl bg-[#F97316] px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-600"
                      >
                        Process Refund
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(refundModal)}
        onClose={() => setRefundModal(null)}
        title="Process Refund Settlement"
      >
        <form onSubmit={handleProcessRefund} className="space-y-4">
          <p className="text-sm text-slate-600">
            Enter the bank or gateway refund reference number for{' '}
            <strong>{refundModal?.bookingRef}</strong>.
          </p>
          <input
            type="text"
            required
            value={txRef}
            onChange={(e) => setTxRef(e.target.value)}
            placeholder="Refund transaction reference"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRefundModal(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white"
            >
              Confirm Disbursement
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
