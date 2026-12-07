'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { AppShell, EmptyState, StatusBadge } from '@/components/shared';
import { apiRequest } from '@/lib/api';

interface ProviderBooking {
  id: number;
  bookingRef: string;
  status: string;
  paymentStatus: string;
  bookingDate: string;
  bookingTime: string;
  totalAmount: number;
  advanceAmount: number;
  notes?: string | null;
  pet?: {
    id: number;
    name: string;
    species: string;
    breed: string;
  };
  owner?: {
    id: number;
    fullName: string;
    phone?: string;
    email?: string;
  };
  service?: {
    id: number;
    name: string;
    category: string;
  };
}

interface RescheduleItem {
  id: number;
  bookingId: number;
  requestedDate: string;
  requestedTime: string;
  reason?: string | null;
  status: string;
  booking?: {
    bookingRef?: string;
    pet?: { name?: string };
    service?: { name?: string };
  };
}

export default function ProviderBookingsPage() {
  const [bookings, setBookings] = useState<ProviderBooking[]>([]);
  const [reschedules, setReschedules] = useState<RescheduleItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadBookings = useCallback(async () => {
    try {
      const [list, reqs] = await Promise.all([
        apiRequest<ProviderBooking[]>('/bookings/provider'),
        apiRequest<RescheduleItem[]>('/bookings/reschedule-requests').catch(() => []),
      ]);
      setBookings(Array.isArray(list) ? list : []);
      setReschedules(Array.isArray(reqs) ? reqs.filter((r) => r.status === 'PENDING') : []);
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Unable to fetch bookings.',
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

  const handleUpdateStatus = async (
    id: number,
    status: 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED',
  ) => {
    setBusyId(id);
    setFeedback(null);
    try {
      await apiRequest(`/bookings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedback({ type: 'success', text: `Booking #${id} changed to ${status}.` });
      await loadBookings();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not update booking.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewReschedule = async (reqId: number, decision: 'APPROVE' | 'REJECT') => {
    setFeedback(null);
    try {
      await apiRequest(`/bookings/reschedule-requests/${reqId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      });
      setFeedback({
        type: 'success',
        text: `Reschedule request #${reqId} ${decision === 'APPROVE' ? 'approved' : 'rejected'}.`,
      });
      await loadBookings();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not process reschedule request.',
      });
    }
  };

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (dateFilter && b.bookingDate !== dateFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${b.bookingRef} ${b.pet?.name || ''} ${b.owner?.fullName || ''} ${b.service?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, dateFilter, search, statusFilter]);

  return (
    <AppShell allowedRoles={['provider']} title="Service Bookings">
      <div className="space-y-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Service Bookings &amp; Schedule</h1>
              <p className="mt-1 text-sm text-slate-500">
                Filter assigned grooming and boarding sessions by status or date and confirm
                completion.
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
              <RefreshCw className="h-4 w-4" /> Sync Schedule
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by ref, pet, owner, or service..."
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
            />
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

        {reschedules.length > 0 && (
          <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-5">
            <h2 className="text-sm font-bold text-amber-950">
              Pending Reschedule Requests ({reschedules.length})
            </h2>
            <div className="mt-3 space-y-2.5">
              {reschedules.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm sm:flex-row sm:items-center"
                >
                  <div className="text-xs text-slate-700">
                    <p className="font-semibold text-slate-900">
                      Booking {req.booking?.bookingRef || `#${req.bookingId}`} —{' '}
                      {req.booking?.service?.name || 'Service'} ({req.booking?.pet?.name || 'Pet'})
                    </p>
                    <p className="mt-0.5">
                      Requested new time: {req.requestedDate} at {req.requestedTime}
                      {req.reason ? ` • Reason: ${req.reason}` : ''}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleReviewReschedule(req.id, 'APPROVE')}
                      className="rounded-xl bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReviewReschedule(req.id, 'REJECT')}
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading bookings...</div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="h-8 w-8 text-slate-400" />}
              title="No matching service bookings"
              description="Adjust your filters or check back when new customer bookings arrive."
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((booking) => (
                <div
                  key={booking.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-100 bg-[#FAF9F6] p-4 lg:flex-row lg:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {booking.bookingRef || `#${booking.id}`}
                      </span>
                      <StatusBadge status={booking.status} />
                      <StatusBadge status={booking.paymentStatus} />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      {booking.service?.name || 'Service Session'} —{' '}
                      <span className="text-[#0D9488]">
                        {booking.pet?.name || 'Pet'} ({booking.pet?.species} • {booking.pet?.breed})
                      </span>
                    </h3>
                    <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                      <span>
                        Customer: <strong>{booking.owner?.fullName || 'Owner'}</strong>
                        {booking.owner?.phone ? ` (${booking.owner.phone})` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {booking.bookingDate} • {booking.bookingTime}
                      </span>
                      <span>
                        Fee: <strong>৳{Number(booking.totalAmount || 0).toLocaleString()}</strong>
                      </span>
                    </div>
                    {booking.notes && (
                      <p className="text-xs text-slate-500">Customer Note: {booking.notes}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {booking.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === booking.id}
                          onClick={() => void handleUpdateStatus(booking.id, 'CONFIRMED')}
                          className="rounded-xl bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          disabled={busyId === booking.id}
                          onClick={() => void handleUpdateStatus(booking.id, 'REJECTED')}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {booking.status === 'CONFIRMED' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === booking.id}
                          onClick={() => void handleUpdateStatus(booking.id, 'COMPLETED')}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#F97316] px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-600 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Complete Service
                        </button>
                        <button
                          type="button"
                          disabled={busyId === booking.id}
                          onClick={() => void handleUpdateStatus(booking.id, 'CANCELLED')}
                          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {booking.status === 'COMPLETED' && (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                        <ShieldCheck className="h-3.5 w-3.5" /> Service Delivered
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
