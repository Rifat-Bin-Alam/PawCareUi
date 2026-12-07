'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  User,
  Wallet,
} from 'lucide-react';
import { AppShell, EmptyState, StatCard, StatusBadge } from '@/components/shared';
import { usePawCare } from '@/context/PawCareContext';
import { apiRequest } from '@/lib/api';

interface ProviderServiceItem {
  id: number;
  name: string;
  category: string;
  price: number;
  advanceAmount: number;
  durationMinutes: number;
  isActive: boolean;
}

interface ProviderBookingItem {
  id: number;
  bookingRef: string;
  status: string;
  bookingDate: string;
  bookingTime: string;
  totalAmount: number;
  advanceAmount: number;
  paymentStatus: string;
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

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-amber-400',
  CONFIRMED: 'bg-blue-500',
  COMPLETED: 'bg-emerald-500',
  CANCELLED: 'bg-rose-400',
};

export default function ProviderDashboardPage() {
  const { user } = usePawCare();
  const [services, setServices] = useState<ProviderServiceItem[]>([]);
  const [bookings, setBookings] = useState<ProviderBookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [svcData, bookingData] = await Promise.all([
        apiRequest<ProviderServiceItem[]>('/services/provider/mine'),
        apiRequest<ProviderBookingItem[]>('/bookings/provider'),
      ]);
      setServices(Array.isArray(svcData) ? svcData : []);
      setBookings(Array.isArray(bookingData) ? bookingData : []);
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Unable to load service staff workspace.',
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
    bookingId: number,
    status: 'CONFIRMED' | 'CANCELLED' | 'COMPLETED',
  ) => {
    setUpdatingId(bookingId);
    setFeedback(null);
    try {
      await apiRequest(`/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedback({ type: 'success', text: `Booking #${bookingId} marked as ${status}.` });
      await loadData();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not update booking status.',
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const pendingCount = bookings.filter((b) => b.status === 'PENDING').length;
  const confirmedCount = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const completedCount = bookings.filter((b) => b.status === 'COMPLETED').length;
  const cancelledCount = bookings.filter((b) => b.status === 'CANCELLED').length;

  const totalSales = useMemo(
    () =>
      bookings
        .filter((b) => b.paymentStatus === 'PAID' && b.status !== 'CANCELLED')
        .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0),
    [bookings],
  );

  const servicePerformance = useMemo(() => {
    const map = new Map<number, { id: number; name: string; category: string; count: number; revenue: number }>();
    for (const s of services) {
      map.set(s.id, { id: s.id, name: s.name, category: s.category, count: 0, revenue: 0 });
    }
    for (const b of bookings) {
      const sid = b.service?.id;
      if (!sid) continue;
      const existing = map.get(sid) || {
        id: sid,
        name: b.service?.name || 'Service',
        category: b.service?.category || 'CARE',
        count: 0,
        revenue: 0,
      };
      existing.count += 1;
      if (b.paymentStatus === 'PAID' && b.status !== 'CANCELLED') {
        existing.revenue += Number(b.totalAmount || 0);
      }
      map.set(sid, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue || b.count - a.count);
  }, [bookings, services]);

  const maxServiceSales = Math.max(1, ...servicePerformance.map((s) => s.revenue));
  const statusActivity = [
    { label: 'PENDING', count: pendingCount },
    { label: 'CONFIRMED', count: confirmedCount },
    { label: 'COMPLETED', count: completedCount },
    { label: 'CANCELLED', count: cancelledCount },
  ];
  const maxStatusCount = Math.max(1, ...statusActivity.map((s) => s.count));

  const upcomingBookings = bookings
    .filter((b) => b.status === 'PENDING' || b.status === 'CONFIRMED')
    .slice(0, 6);

  return (
    <AppShell allowedRoles={['provider']} title="Service Staff Dashboard">
      <div className="space-y-6">
        <div className="rounded-3xl bg-gradient-to-r from-[#240702] via-[#134E4A] to-[#0D9488] p-6 text-white shadow-lg">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-teal-100">
                <Sparkles className="h-3.5 w-3.5" /> Grooming, Boarding &amp; Wellness Operations
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight">
                Welcome back, {user?.name || 'Service Specialist'}
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-teal-100">
                Manage non-clinical pet care bookings, track service sales performance, and update
                your care packages.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/provider-bookings"
                className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-orange-50"
              >
                All Bookings
              </Link>
              <Link
                href="/provider-services"
                className="rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Manage Services
              </Link>
            </div>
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Active Services"
            value={services.filter((s) => s.isActive).length}
            icon={<Briefcase className="h-5 w-5 text-[#310E68]" />}
            color="bg-[#FAD4E8]"
            trend={`${services.length} total packages`}
          />
          <StatCard
            label="Pending Confirmation"
            value={pendingCount}
            icon={<Clock className="h-5 w-5 text-[#310E68]" />}
            color="bg-[#FFBE6B]"
            trend="Awaiting staff approval"
          />
          <StatCard
            label="Confirmed Schedule"
            value={confirmedCount}
            icon={<CalendarDays className="h-5 w-5 text-[#310E68]" />}
            color="bg-[#E6D7FF]"
            trend={`${completedCount} completed sessions`}
          />
          <StatCard
            label="Paid Service Sales"
            value={`৳${totalSales.toLocaleString()}`}
            icon={<Wallet className="h-5 w-5 text-[#310E68]" />}
            color="bg-[#C8E283]"
            trend="Verified booking settlements"
          />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Upcoming Service Queue</h2>
                <p className="text-xs text-slate-500">
                  Essential pet &amp; owner contact info only — clinical records remain restricted.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void loadData();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Loading service schedule...
              </div>
            ) : upcomingBookings.length === 0 ? (
              <EmptyState
                icon={<CalendarDays className="h-8 w-8 text-slate-400" />}
                title="No upcoming service bookings"
                description="New grooming, boarding, or wellness bookings assigned to you will appear here."
              />
            ) : (
              <div className="space-y-3">
                {upcomingBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-100 bg-[#FAF9F6] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-500">
                          {booking.bookingRef || `#${booking.id}`}
                        </span>
                        <StatusBadge status={booking.status} />
                        <StatusBadge status={booking.paymentStatus} />
                      </div>
                      <p className="text-sm font-bold text-slate-900">
                        {booking.service?.name || 'Pet Care Service'} —{' '}
                        <span className="text-[#0D9488]">
                          {booking.pet?.name || 'Pet'} ({booking.pet?.species || 'Companion'})
                        </span>
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3.5 w-3.5 text-slate-400" />
                          {booking.owner?.fullName || 'Pet Owner'}
                          {booking.owner?.phone ? ` • ${booking.owner.phone}` : ''}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {booking.bookingDate} • {booking.bookingTime}
                        </span>
                      </div>
                      {booking.notes && (
                        <p className="text-xs text-slate-500">Care Note: {booking.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {booking.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            disabled={updatingId === booking.id}
                            onClick={() => void handleStatusChange(booking.id, 'CONFIRMED')}
                            className="rounded-xl bg-[#0D9488] px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === booking.id}
                            onClick={() => void handleStatusChange(booking.id, 'CANCELLED')}
                            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {booking.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          disabled={updatingId === booking.id}
                          onClick={() => void handleStatusChange(booking.id, 'COMPLETED')}
                          className="rounded-xl bg-[#F26419] px-3 py-2 text-xs font-semibold text-white transition hover:bg-orange-600 disabled:opacity-50"
                        >
                          Mark Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">Your Service Packages</h2>
              <p className="mt-1 text-xs text-slate-500">
                Packages visible to pet owners on the public catalog.
              </p>
              <div className="mt-4 space-y-2.5">
                {services.slice(0, 5).map((svc) => (
                  <div
                    key={svc.id}
                    className="flex items-center justify-between rounded-2xl border border-slate-100 bg-[#FAF9F6] px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{svc.name}</p>
                      <p className="text-xs text-slate-500">
                        {svc.category} • {svc.durationMinutes} min
                      </p>
                    </div>
                    <span className="text-sm font-bold text-[#0D9488]">
                      ৳{Number(svc.price).toLocaleString()}
                    </span>
                  </div>
                ))}
                {services.length === 0 && (
                  <p className="text-xs text-slate-500">No service packages created yet.</p>
                )}
              </div>
              <Link
                href="/provider-services"
                className="mt-4 block w-full rounded-xl border border-slate-200 py-2.5 text-center text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Open Service Catalog Editor
              </Link>
            </div>

            <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-5">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <h3 className="text-sm font-bold text-amber-950">Privacy Boundary Active</h3>
                  <p className="mt-1 text-xs leading-relaxed text-amber-900">
                    Service Staff accounts access only booking logistics, pet breed/species, and
                    owner contact info. Veterinary clinical notes and diagnoses are hidden by RBAC.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Service Sales & Booking Activity Bar Graphs ── */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
              <BarChart3 className="h-5 w-5 text-[#F26419]" /> Service Sales Performance
            </h2>
            {servicePerformance.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No service packages to chart yet.
              </p>
            ) : (
              <div className="space-y-4">
                {servicePerformance.map((sp) => (
                  <div key={sp.id}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">{sp.name}</p>
                        <p className="text-slate-500">
                          {sp.category} • {sp.count} booking{sp.count !== 1 ? 's' : ''}
                        </p>
                      </div>
                      <span className="font-bold text-slate-900">
                        ৳{sp.revenue.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#F26419] to-[#FFBE6B] transition-all duration-500"
                        style={{
                          width: `${
                            sp.revenue > 0
                              ? Math.max(8, Math.round((sp.revenue / maxServiceSales) * 100))
                              : 4
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
              <CheckCircle2 className="h-5 w-5 text-[#0D9488]" /> Booking Activity by Status
            </h2>
            <div className="flex h-44 items-end justify-around gap-4 rounded-2xl bg-[#FAF9F6] px-4 pb-3 pt-6">
              {statusActivity.map((item) => (
                <div key={item.label} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="text-sm font-extrabold text-slate-900">{item.count}</span>
                  <div className="relative h-24 w-full max-w-[48px] overflow-hidden rounded-t-xl bg-slate-200/70">
                    <div
                      className={`absolute bottom-0 left-0 right-0 rounded-t-xl ${STATUS_COLORS[item.label] || 'bg-slate-400'}`}
                      style={{
                        height: `${
                          item.count > 0
                            ? Math.max(10, Math.round((item.count / maxStatusCount) * 100))
                            : 6
                        }%`,
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-600">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
