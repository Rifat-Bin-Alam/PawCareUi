'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquareQuote, RefreshCw } from 'lucide-react';
import { AppShell, EmptyState, StarRating } from '@/components/shared';
import { apiRequest } from '@/lib/api';

interface AdminReviewRow {
  id: number;
  rating: number;
  comment: string;
  createdAt: string;
  author?: { fullName?: string; email?: string };
  booking?: {
    bookingRef?: string;
    service?: { name?: string };
    provider?: { fullName?: string };
  };
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadReviews = useCallback(async () => {
    try {
      const list = await apiRequest<AdminReviewRow[]>('/reviews/admin/all');
      setReviews(Array.isArray(list) ? list : []);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to fetch reviews.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadReviews();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadReviews]);

  return (
    <AppShell allowedRoles={['admin']} title="Customer Reviews">
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Verified Customer Reviews</h1>
            <p className="mt-1 text-sm text-slate-500">
              Monitor service quality ratings submitted after completed bookings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadReviews();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errorMsg}
          </div>
        )}

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading reviews...</div>
          ) : reviews.length === 0 ? (
            <EmptyState
              icon={<MessageSquareQuote className="h-8 w-8 text-slate-400" />}
              title="No customer reviews yet"
              description="Verified reviews submitted by pet owners after completed sessions will appear here."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-slate-100 bg-[#FAF9F6] p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">
                        {rev.author?.fullName || 'Pet Owner'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {rev.booking?.service?.name || 'Service'} • Staff:{' '}
                        {rev.booking?.provider?.fullName || 'Clinic'}
                      </p>
                    </div>
                    <StarRating rating={rev.rating} size={16} />
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-700">{rev.comment}</p>
                  <p className="mt-3 text-xs text-slate-400">
                    {rev.booking?.bookingRef ? `${rev.booking.bookingRef} • ` : ''}
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
