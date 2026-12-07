'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AppShell,
  StatusBadge,
  Modal,
  StarRating,
  EmptyState,
} from '@/components/shared';
import { apiRequest } from '@/lib/api';
import { useCurrentDateStrings } from '@/lib/date-utils';
import {
  Calendar,
  CreditCard,
  Printer,
  Star,
  XCircle,
  RotateCcw,
  Plus,
} from 'lucide-react';

interface Booking {
  id: number;
  bookingRef: string | null;
  serviceId: number;
  bookingDate: string;
  bookingTime: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  advanceAmount: number;
  notes: string | null;
  cancellationRequestStatus: string;
  cancellationReason: string | null;
  refundStatus: string;
  pet?: { id: number; name: string; species: string } | null;
  service?: { id: number; name: string; price: number; category: string } | null;
  provider?: { id: number; fullName: string } | null;
}

interface PaymentRecord {
  id: number;
  bookingId: number;
  status: string;
  amount: number;
  currency: string;
  transactionReference: string | null;
  receiptNumber: string | null;
  method: string;
  paidAt: string | null;
}

interface ReviewRecord {
  id: number;
  bookingId: number;
}

const TABS = ['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];

export default function MyBookingsPage() {
  const { today } = useCurrentDateStrings();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [activeTab, setActiveTab] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Reschedule Modal
  const [reschedBooking, setReschedBooking] = useState<Booking | null>(null);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedSlots, setReschedSlots] = useState<string[]>([]);
  const [reschedTime, setReschedTime] = useState('');
  const [reschedReason, setReschedReason] = useState('');

  // Payment Modal
  const [payBooking, setPayBooking] = useState<Booking | null>(null);
  const [payMethod, setPayMethod] = useState('Sandbox bKash');
  const [busy, setBusy] = useState(false);

  // Receipt Modal
  const [receiptData, setReceiptData] = useState<Record<string, unknown> | null>(
    null,
  );

  // Review Modal
  const [reviewBooking, setReviewBooking] = useState<Booking | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [b, p, r] = await Promise.all([
        apiRequest<Booking[]>('/bookings/my'),
        apiRequest<PaymentRecord[]>('/payments/my'),
        apiRequest<ReviewRecord[]>('/reviews/my'),
      ]);
      setBookings(Array.isArray(b) ? b : []);
      setPayments(Array.isArray(p) ? p : []);
      setReviews(Array.isArray(r) ? r : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load your bookings.',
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

  useEffect(() => {
    if (!reschedBooking || !reschedDate) return;
    apiRequest<string[]>(
      `/availability/slots?serviceId=${reschedBooking.serviceId}&date=${reschedDate}`,
    )
      .then((list) => {
        const arr = Array.isArray(list) ? list : [];
        setReschedSlots(arr);
        setReschedTime(arr[0] ?? '');
      })
      .catch(() => setReschedSlots([]));
  }, [reschedBooking, reschedDate]);

  const filtered = useMemo(() => {
    if (activeTab === 'ALL') return bookings;
    return bookings.filter((b) => b.status === activeTab);
  }, [bookings, activeTab]);

  const reviewedIds = useMemo(
    () => new Set(reviews.map((r) => r.bookingId)),
    [reviews],
  );

  async function handleCancel(b: Booking) {
    const reason = window.prompt('Optional reason for cancelling:');
    if (reason === null) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/bookings/${b.id}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: reason.trim() || undefined }),
      });
      setNotice('Booking cancelled and time slot released.');
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not cancel booking.',
      );
    }
  }

  async function submitReschedule(e: FormEvent) {
    e.preventDefault();
    if (!reschedBooking || !reschedDate || !reschedTime) return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/bookings/${reschedBooking.id}/reschedule-request`, {
        method: 'POST',
        body: JSON.stringify({
          requestedDate: reschedDate,
          requestedTime: reschedTime,
          reason: reschedReason.trim() || undefined,
        }),
      });
      setReschedBooking(null);
      setNotice('Reschedule request sent to the assigned provider.');
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to request reschedule.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSandboxPay(outcome: 'PAID' | 'FAILED') {
    if (!payBooking) return;
    setBusy(true);
    setError('');
    try {
      const payment = await apiRequest<{ id: number }>('/payments', {
        method: 'POST',
        body: JSON.stringify({
          bookingId: payBooking.id,
          currency: 'BDT',
          method: payMethod,
        }),
      });
      const verified = await apiRequest<{ status: string }>(
        `/payments/${payment.id}/verify`,
        {
          method: 'POST',
          body: JSON.stringify({ result: outcome }),
        },
      );
      setPayBooking(null);
      if (verified.status === 'PAID') {
        setNotice('Sandbox payment verified and marked PAID!');
      } else {
        setError('Simulated payment failed. Booking remains unpaid.');
      }
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment error.');
    } finally {
      setBusy(false);
    }
  }

  async function openReceipt(bookingId: number) {
    const paid = payments.find(
      (p) => p.bookingId === bookingId && p.status === 'PAID',
    );
    if (!paid) return;
    try {
      const data = await apiRequest<Record<string, unknown>>(
        `/payments/${paid.id}/receipt`,
      );
      setReceiptData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load receipt.');
    }
  }

  async function submitReview(e: FormEvent) {
    e.preventDefault();
    if (!reviewBooking) return;
    setBusy(true);
    setError('');
    try {
      await apiRequest('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          bookingId: reviewBooking.id,
          rating,
          comment: comment.trim(),
        }),
      });
      setReviewBooking(null);
      setComment('');
      setRating(5);
      setNotice('Thank you! Your review has been published.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell allowedRoles={['owner']} title="MY BOOKINGS 📅">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-[#240702]">
              Appointment History &amp; Checkout
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Track statuses, complete sandbox payments, cancel or reschedule,
              and review completed visits.
            </p>
          </div>
          <Link
            href="/bookings/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#F26419] text-white font-bold text-sm shadow-lg shadow-orange-500/20"
          >
            <Plus size={16} /> New Booking
          </Link>
        </div>

        {/* Status Tabs */}
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition ${
                activeTab === t
                  ? 'bg-[#240702] text-white'
                  : 'bg-white text-gray-700 border border-gray-200 hover:border-[#F26419]'
              }`}
            >
              {t}
            </button>
          ))}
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

        {loading ? (
          <div className="h-48 rounded-3xl bg-white animate-pulse" />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Calendar size={44} />}
            title="No Bookings Found"
            description="You have no appointments in this category yet."
            action={
              <Link
                href="/services"
                className="px-5 py-2.5 rounded-xl bg-[#F26419] text-white text-xs font-bold"
              >
                Browse Services
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((b) => {
              const amount = Number(b.totalAmount || b.service?.price || 0);
              const canCancel =
                b.status === 'PENDING' || b.status === 'CONFIRMED';
              const canPay =
                (b.status === 'PENDING' || b.status === 'CONFIRMED') &&
                b.paymentStatus !== 'PAID';
              const isPaid = b.paymentStatus === 'PAID';
              const canReview =
                b.status === 'COMPLETED' && !reviewedIds.has(b.id);

              return (
                <article
                  key={b.id}
                  className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-gray-500">
                        {b.bookingRef || `#${b.id}`}
                      </span>
                      <StatusBadge status={b.status} />
                      <StatusBadge status={b.paymentStatus} />
                    </div>
                    <h3 className="text-lg font-extrabold text-[#240702]">
                      {b.service?.name || 'Pet Care Service'}
                    </h3>
                    <p className="text-xs text-gray-600">
                      Pet: <strong>{b.pet?.name}</strong> • Specialist:{' '}
                      <strong>{b.provider?.fullName}</strong> •{' '}
                      <strong>
                        {b.bookingDate} at {b.bookingTime}
                      </strong>
                    </p>
                    {b.notes && (
                      <p className="text-xs text-gray-500 italic">
                        Notes: {b.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <span className="text-lg font-black text-[#240702] mr-2">
                      ৳{amount.toLocaleString()}
                    </span>

                    {canPay && (
                      <button
                        onClick={() => setPayBooking(b)}
                        className="px-4 py-2 rounded-xl bg-[#F26419] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#d9560f]"
                      >
                        <CreditCard size={14} /> Pay Now
                      </button>
                    )}

                    {isPaid && (
                      <button
                        onClick={() => openReceipt(b.id)}
                        className="px-3.5 py-2 rounded-xl bg-[#E6D7FF] text-[#310E68] text-xs font-bold flex items-center gap-1.5"
                      >
                        <Printer size={14} /> Receipt
                      </button>
                    )}

                    {canCancel && (
                      <>
                        <button
                          onClick={() => {
                            setReschedBooking(b);
                            const nextDay = new Date();
                            nextDay.setDate(nextDay.getDate() + 1);
                            setReschedDate(nextDay.toISOString().slice(0, 10));
                            setReschedReason('');
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[#FBFBE8] border border-gray-200 text-xs font-bold text-gray-700 flex items-center gap-1"
                        >
                          <RotateCcw size={13} /> Reschedule
                        </button>
                        <button
                          onClick={() => handleCancel(b)}
                          className="px-3.5 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-bold flex items-center gap-1 hover:bg-red-100"
                        >
                          <XCircle size={13} /> Cancel
                        </button>
                      </>
                    )}

                    {canReview && (
                      <button
                        onClick={() => {
                          setReviewBooking(b);
                          setRating(5);
                          setComment('');
                        }}
                        className="px-4 py-2 rounded-xl bg-[#C8E283] text-emerald-950 text-xs font-bold flex items-center gap-1"
                      >
                        <Star size={14} /> Write Review
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Reschedule Modal */}
      <Modal
        open={Boolean(reschedBooking)}
        onClose={() => setReschedBooking(null)}
        title="Request Schedule Change"
        size="md"
      >
        <form onSubmit={submitReschedule} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
              New Date
            </label>
            <input
              type="date"
              required
              min={today || undefined}
              value={reschedDate}
              onChange={(e) => setReschedDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
              Open Time Slots
            </label>
            {reschedSlots.length === 0 ? (
              <p className="text-xs text-gray-500">
                No open slots available on this date.
              </p>
            ) : (
              <select
                value={reschedTime}
                onChange={(e) => setReschedTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
              >
                {reschedSlots.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
              Reason (Optional)
            </label>
            <textarea
              rows={2}
              value={reschedReason}
              onChange={(e) => setReschedReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReschedBooking(null)}
              className="px-4 py-2 rounded-xl border text-xs font-bold"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={busy || !reschedTime}
              className="px-5 py-2 rounded-xl bg-[#F26419] text-white text-xs font-bold disabled:opacity-50"
            >
              Submit Request
            </button>
          </div>
        </form>
      </Modal>

      {/* Sandbox Payment Modal */}
      <Modal
        open={Boolean(payBooking)}
        onClose={() => setPayBooking(null)}
        title="Sandbox Payment Checkout"
        size="md"
      >
        {payBooking && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#FBFBE8] p-4 text-sm space-y-1">
              <p className="font-bold">{payBooking.service?.name}</p>
              <p className="text-xs text-gray-600">
                {payBooking.bookingDate} at {payBooking.bookingTime}
              </p>
              <p className="font-black text-lg text-[#F26419] pt-1">
                Total: ৳
                {Number(
                  payBooking.totalAmount || payBooking.service?.price || 0,
                ).toLocaleString()}
              </p>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Payment Method
              </label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
              >
                <option value="Sandbox bKash">Sandbox bKash</option>
                <option value="Sandbox Card">Sandbox Card</option>
                <option value="Mobile Banking">Mobile Banking</option>
              </select>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSandboxPay('PAID')}
                className="flex-1 py-3 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                Simulate Paid
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSandboxPay('FAILED')}
                className="flex-1 py-3 rounded-xl bg-red-100 text-red-700 text-xs font-bold"
              >
                Simulate Failed
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Printable Receipt Modal */}
      <Modal
        open={Boolean(receiptData)}
        onClose={() => setReceiptData(null)}
        title="Official Payment Receipt"
        size="md"
      >
        {receiptData && (
          <div className="space-y-4 print-receipt text-xs">
            <div className="rounded-2xl bg-[#FBFBE8] p-4 space-y-2">
              <p className="font-black text-base text-[#240702]">
                PawCare Hub — Sandbox Tax Receipt
              </p>
              <p>
                <strong>Receipt #:</strong>{' '}
                {String(receiptData.receiptNumber)}
              </p>
              <p>
                <strong>Transaction Ref:</strong>{' '}
                {String(receiptData.transactionReference)}
              </p>
              <p>
                <strong>Method:</strong> {String(receiptData.method)}
              </p>
              <p>
                <strong>Amount Paid:</strong> {String(receiptData.currency)}{' '}
                {Number(receiptData.amount).toLocaleString()}
              </p>
              <p>
                <strong>Status:</strong> {String(receiptData.status)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2.5 rounded-xl bg-[#240702] text-white font-bold flex items-center justify-center gap-2"
            >
              <Printer size={14} /> Print Receipt
            </button>
          </div>
        )}
      </Modal>

      {/* Review Modal */}
      <Modal
        open={Boolean(reviewBooking)}
        onClose={() => setReviewBooking(null)}
        title="Rate & Review Completed Service"
        size="md"
      >
        <form onSubmit={submitReview} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700 mb-2">
              Rating (1 to 5 Stars)
            </label>
            <StarRating rating={rating} onChange={setRating} size={26} />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
              Your Review *
            </label>
            <textarea
              required
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your feedback about the care and service..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReviewBooking(null)}
              className="px-4 py-2 rounded-xl border text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-xl bg-[#F26419] text-white text-xs font-bold"
            >
              Submit Review
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
