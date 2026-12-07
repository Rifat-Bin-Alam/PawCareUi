'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AppShell, StatCard, StatusBadge } from '@/components/shared';
import { usePawCare } from '@/context/PawCareContext';
import { apiRequest, resolveAssetUrl } from '@/lib/api';
import { useCurrentDateStrings } from '@/lib/date-utils';
import {
  PawPrint,
  Calendar,
  Wallet,
  MessageSquare,
  Clock,
  Heart,
  Sparkles,
  Plus,
  BarChart3,
} from 'lucide-react';

interface Pet {
  id: number;
  name: string;
  species: string;
  breed: string | null;
  age: number | null;
  weight: number | null;
  weightUnit: string;
  healthStatus: string;
  photoUrl: string | null;
}

interface Booking {
  id: number;
  bookingRef: string | null;
  bookingDate: string;
  bookingTime: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  pet?: { id: number; name: string; species: string } | null;
  service?: { id: number; name: string; price: number } | null;
  provider?: { id: number; fullName: string } | null;
}

interface Review {
  id: number;
  bookingId: number;
}

export default function OwnerDashboardPage() {
  const { user } = usePawCare();
  const { today } = useCurrentDateStrings();
  const [pets, setPets] = useState<Pet[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<Pet[]>('/pets').catch(() => []),
      apiRequest<Booking[]>('/bookings/my').catch(() => []),
      apiRequest<Review[]>('/reviews/my').catch(() => []),
    ])
      .then(([p, b, r]) => {
        setPets(Array.isArray(p) ? p : []);
        setBookings(Array.isArray(b) ? b : []);
        setReviews(Array.isArray(r) ? r : []);
      })
      .finally(() => setLoading(false));
  }, []);

  const upcomingBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === 'PENDING' || b.status === 'CONFIRMED',
      ),
    [bookings],
  );

  const totalSpent = useMemo(
    () =>
      bookings
        .filter((b) => b.paymentStatus === 'PAID')
        .reduce((sum, b) => sum + Number(b.totalAmount || b.service?.price || 0), 0),
    [bookings],
  );

  const reviewedIds = useMemo(
    () => new Set(reviews.map((r) => r.bookingId)),
    [reviews],
  );

  const pendingReviews = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === 'COMPLETED' && !reviewedIds.has(b.id),
      ).length,
    [bookings, reviewedIds],
  );

  const ownerActivityBars = useMemo(() => {
    const counts = {
      PENDING: bookings.filter((b) => b.status === 'PENDING').length,
      CONFIRMED: bookings.filter((b) => b.status === 'CONFIRMED').length,
      COMPLETED: bookings.filter((b) => b.status === 'COMPLETED').length,
      CANCELLED: bookings.filter((b) => b.status === 'CANCELLED').length,
    };
    const maxCount = Math.max(1, ...Object.values(counts));
    return {
      maxCount,
      items: [
        { label: 'PENDING', count: counts.PENDING, barClass: 'bg-amber-400' },
        { label: 'CONFIRMED', count: counts.CONFIRMED, barClass: 'bg-blue-500' },
        { label: 'COMPLETED', count: counts.COMPLETED, barClass: 'bg-emerald-500' },
        { label: 'CANCELLED', count: counts.CANCELLED, barClass: 'bg-rose-400' },
      ],
    };
  }, [bookings]);

  const spendingByService = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of bookings) {
      if (b.paymentStatus === 'PAID' && b.status !== 'CANCELLED') {
        const label = b.service?.name || 'Pet Care Service';
        map.set(label, (map.get(label) || 0) + Number(b.totalAmount || 0));
      }
    }
    const entries = Array.from(map.entries()).map(([name, amount]) => ({ name, amount }));
    const maxAmt = Math.max(1, ...entries.map((e) => e.amount));
    return { entries, maxAmt };
  }, [bookings]);

  return (
    <AppShell allowedRoles={['owner']}>
      <div className="space-y-6">
        {/* Welcome Gradient Bento Card */}
        <div className="bg-gradient-to-br from-[#F26419] to-[#FFBE6B] rounded-3xl p-6 lg:p-8 text-white relative overflow-hidden shadow-sm">
          <div className="absolute -right-6 -bottom-6 opacity-10 text-[120px] leading-none select-none">
            🐾
          </div>
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Sparkles size={18} />
                <span className="text-sm font-medium text-white/85">
                  Pet Owner Dashboard
                </span>
              </div>
              <h2 className="text-2xl lg:text-3xl font-black">
                {user?.name}
              </h2>
              <p className="mt-2 text-white/90 text-sm">
                You have{' '}
                <span className="font-bold">
                  {pets.length} pet{pets.length !== 1 ? 's' : ''}
                </span>{' '}
                registered and{' '}
                <span className="font-bold">
                  {upcomingBookings.length} upcoming appointment
                  {upcomingBookings.length !== 1 ? 's' : ''}
                </span>
                .
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/services"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-[#240702] text-white text-xs font-bold hover:bg-[#3a1508] transition"
              >
                <Plus size={14} /> Book a Service
              </Link>
              <Link
                href="/pets"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-white text-[#240702] text-xs font-bold hover:bg-gray-50 transition"
              >
                Manage Pets
              </Link>
            </div>
          </div>
        </div>

        {/* Summary Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="My Pets"
            value={pets.length}
            icon={<PawPrint size={22} className="text-[#310E68]" />}
            color="bg-[#FAD4E8]"
          />
          <StatCard
            label="Upcoming Appointments"
            value={upcomingBookings.length}
            icon={<Calendar size={22} className="text-[#310E68]" />}
            color="bg-[#E6D7FF]"
          />
          <StatCard
            label="Total Spent"
            value={`৳${totalSpent.toLocaleString()}`}
            icon={<Wallet size={22} className="text-[#310E68]" />}
            color="bg-[#FFBE6B]"
          />
          <StatCard
            label="Pending Reviews"
            value={pendingReviews}
            icon={<MessageSquare size={22} className="text-[#310E68]" />}
            color="bg-[#C8E283]"
          />
        </div>

        {/* Main Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Bookings (2 cols) */}
          <div className="lg:col-span-2 bg-[#FFA364]/20 rounded-3xl p-5 lg:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#240702]">
                Recent Bookings
              </h3>
              <Link
                href="/bookings"
                className="text-xs font-bold text-[#F26419] hover:underline"
              >
                View All ({bookings.length}) →
              </Link>
            </div>

            {loading ? (
              <div className="h-32 rounded-2xl bg-white/60 animate-pulse" />
            ) : bookings.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center bg-white/70 rounded-2xl">
                No bookings yet. Browse services to book your first visit!
              </p>
            ) : (
              <div className="space-y-3">
                {bookings.slice(0, 5).map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center gap-4 bg-white rounded-2xl p-4 shadow-xs"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#E6D7FF] flex items-center justify-center text-lg shrink-0">
                      🐾
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-gray-900 truncate">
                        {b.service?.name || 'Pet Service'}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {b.pet?.name} • {b.provider?.fullName} • {b.bookingDate}{' '}
                        {b.bookingTime}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <StatusBadge status={b.status} />
                      <p className="text-xs font-bold text-gray-700">
                        ৳
                        {Number(
                          b.totalAmount || b.service?.price || 0,
                        ).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pet Quick View */}
          <div className="bg-white rounded-3xl p-5 lg:p-6 shadow-xs border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#240702] flex items-center gap-2">
                <Heart size={18} className="text-[#F26419]" /> My Pets
              </h3>
              <Link
                href="/pets"
                className="text-xs font-bold text-[#F26419] hover:underline"
              >
                Manage →
              </Link>
            </div>
            {pets.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">
                No pets registered yet
              </p>
            ) : (
              <div className="space-y-3">
                {pets.map((pet) => {
                  const photoSrc = resolveAssetUrl(pet.photoUrl);
                  return (
                    <div
                      key={pet.id}
                      className="flex items-center gap-3 p-3 rounded-2xl bg-[#FBFBE8]"
                    >
                      <div className="w-12 h-12 rounded-full bg-[#FAD4E8] flex items-center justify-center text-xl overflow-hidden shrink-0">
                        {photoSrc ? (
                          <img
                            src={photoSrc}
                            alt={pet.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          '🐾'
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-gray-900 truncate">
                          {pet.name}
                        </p>
                        <p className="text-xs text-gray-500 truncate">
                          {pet.breed || pet.species}
                          {pet.weight ? ` • ${pet.weight}${pet.weightUnit}` : ''}
                        </p>
                      </div>
                      <StatusBadge status={pet.healthStatus || 'Healthy'} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Timeline */}
        {upcomingBookings.length > 0 && (
          <div className="bg-white rounded-3xl p-5 lg:p-6 shadow-xs border border-gray-100">
            <h3 className="text-lg font-bold text-[#240702] mb-5 flex items-center gap-2">
              <Clock size={18} className="text-[#F26419]" /> Upcoming
              Appointments
            </h3>
            <div className="space-y-4">
              {upcomingBookings.slice(0, 5).map((b, idx) => {
                const isToday = b.bookingDate === today;
                return (
                  <div key={b.id} className="flex gap-4 items-start">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 ${
                        isToday ? 'bg-[#F26419]' : 'bg-[#310E68]'
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <div
                      className={`flex-1 rounded-2xl p-4 ${
                        isToday
                          ? 'bg-[#FFA364]/15 border border-[#FFA364]/30'
                          : 'bg-gray-50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <StatusBadge status={b.status} />
                        <StatusBadge status={b.paymentStatus} />
                        {b.bookingRef && (
                          <span className="text-[11px] font-mono text-gray-500">
                            {b.bookingRef}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-gray-900">
                        {b.service?.name}
                      </p>
                      <p className="text-xs text-gray-600 mt-0.5">
                        {b.pet?.name} • {b.provider?.fullName} • {b.bookingDate}{' '}
                        at {b.bookingTime}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Pet Care Activity & Spending Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl p-5 lg:p-6 shadow-xs border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#240702] flex items-center gap-2">
                <BarChart3 size={18} className="text-[#F26419]" /> Booking Activity
              </h3>
              <span className="text-xs font-semibold text-gray-500">
                {bookings.length} total bookings
              </span>
            </div>
            <div className="flex h-44 items-end justify-around gap-4 rounded-2xl bg-[#FBFBE8]/70 px-4 pb-3 pt-6">
              {ownerActivityBars.items.map((item) => (
                <div key={item.label} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="text-sm font-black text-[#240702]">{item.count}</span>
                  <div className="relative h-24 w-full max-w-[48px] overflow-hidden rounded-t-xl bg-gray-200/70">
                    <div
                      className={`absolute bottom-0 left-0 right-0 rounded-t-xl ${item.barClass}`}
                      style={{
                        height: `${
                          item.count > 0
                            ? Math.max(
                                10,
                                Math.round((item.count / ownerActivityBars.maxCount) * 100),
                              )
                            : 6
                        }%`,
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-gray-600">{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 lg:p-6 shadow-xs border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#240702] flex items-center gap-2">
                <Wallet size={18} className="text-[#F26419]" /> Spending by Service
              </h3>
              <span className="text-xs font-bold text-[#0D9488]">
                ৳{totalSpent.toLocaleString()} paid
              </span>
            </div>
            {spendingByService.entries.length === 0 ? (
              <p className="text-sm text-gray-400 py-8 text-center">
                No paid bookings recorded yet.
              </p>
            ) : (
              <div className="space-y-3.5">
                {spendingByService.entries.map((entry) => (
                  <div key={entry.name}>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-gray-700 truncate pr-2">{entry.name}</span>
                      <span className="text-[#240702] shrink-0">
                        ৳{entry.amount.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-gray-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#F26419] to-[#FFBE6B]"
                        style={{
                          width: `${Math.max(
                            10,
                            Math.round((entry.amount / spendingByService.maxAmt) * 100),
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
