'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AppShell, EmptyState, StarRating } from '@/components/shared';
import { apiRequest } from '@/lib/api';
import { Star, CheckCircle2 } from 'lucide-react';

interface Booking {
  id: number;
  bookingRef: string | null;
  bookingDate: string;
  status: string;
  service?: { id: number; name: string } | null;
  provider?: { id: number; fullName: string } | null;
  pet?: { name: string } | null;
}

interface ReviewItem {
  id: number;
  bookingId: number;
  rating: number;
  comment: string;
  createdAt: string;
  service?: { name: string } | null;
  provider?: { fullName: string } | null;
}

export default function OwnerReviewsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [b, r] = await Promise.all([
        apiRequest<Booking[]>('/bookings/my'),
        apiRequest<ReviewItem[]>('/reviews/my'),
      ]);
      setBookings(Array.isArray(b) ? b : []);
      setReviews(Array.isArray(r) ? r : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reviews.');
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

  const reviewedBookingIds = useMemo(
    () => new Set(reviews.map((r) => r.bookingId)),
    [reviews],
  );

  const eligibleBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === 'COMPLETED' && !reviewedBookingIds.has(b.id),
      ),
    [bookings, reviewedBookingIds],
  );

  const activeBookingId =
    selectedBookingId || (eligibleBookings[0] ? String(eligibleBookings[0].id) : '');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeBookingId) return;
    setError('');
    setNotice('');
    try {
      await apiRequest('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          bookingId: Number(activeBookingId),
          rating,
          comment: comment.trim(),
        }),
      });
      setComment('');
      setRating(5);
      setSelectedBookingId('');
      setNotice('Your review has been submitted!');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review.');
    }
  }

  return (
    <AppShell allowedRoles={['owner']} title="RATINGS & REVIEWS ⭐">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black text-[#240702]">
            My Service Ratings &amp; Reviews
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Share feedback on completed appointments (1–5 stars, one review per
            completed booking).
          </p>
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 font-semibold flex items-center gap-2">
            <CheckCircle2 size={16} /> {notice}
          </div>
        )}

        {eligibleBookings.length > 0 && (
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs space-y-4"
          >
            <h2 className="text-lg font-extrabold text-[#240702]">
              Leave a Review for a Completed Visit
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                  Completed Booking
                </label>
                <select
                  value={activeBookingId}
                  onChange={(e) => setSelectedBookingId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
                >
                  {eligibleBookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.service?.name} ({b.pet?.name}) — {b.bookingDate}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-2">
                  Rating
                </label>
                <StarRating rating={rating} onChange={setRating} size={26} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Review Comment
              </label>
              <textarea
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How was the service and pet handling?"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-[#F26419] text-white text-xs font-bold hover:bg-[#d9560f]"
            >
              Submit Review
            </button>
          </form>
        )}

        <div className="space-y-3">
          <h2 className="text-lg font-bold">Submitted Reviews</h2>
          {loading ? (
            <div className="h-32 rounded-3xl bg-white animate-pulse" />
          ) : reviews.length === 0 ? (
            <EmptyState
              icon={<Star size={44} />}
              title="No Reviews Yet"
              description="After a booking is completed, you can rate and review the service here."
            />
          ) : (
            reviews.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-[#240702]">
                      {r.service?.name || `Booking #${r.bookingId}`}
                    </p>
                    <p className="text-xs text-gray-500">
                      Provider: {r.provider?.fullName} •{' '}
                      {new Date(r.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <StarRating rating={r.rating} size={16} />
                </div>
                <p className="text-sm text-gray-700">{r.comment}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
