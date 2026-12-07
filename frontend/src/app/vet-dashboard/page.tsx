'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AppShell, StatCard, StatusBadge } from '@/components/shared';
import { apiRequest } from '@/lib/api';
import { useCurrentDateStrings } from '@/lib/date-utils';
import {
  Calendar,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Clock,
  ClipboardList,
  Stethoscope,
  BarChart3,
} from 'lucide-react';

interface VetBooking {
  id: number;
  bookingRef: string | null;
  bookingDate: string;
  bookingTime: string;
  status: string;
  totalAmount: number;
  notes: string | null;
  symptomSummary: string | null;
  pet?: { id: number; name: string; species: string; breed: string | null } | null;
  owner?: { id: number; fullName: string; phone: string } | null;
  service?: { id: number; name: string } | null;
}

export default function VetDashboardPage() {
  const { today } = useCurrentDateStrings();
  const [bookings, setBookings] = useState<VetBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  const loadBookings = useCallback(async () => {
    try {
      const data = await apiRequest<VetBooking[]>('/bookings/provider');
      setBookings(Array.isArray(data) ? data : []);
    } catch {
      setBookings([]);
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

  const todayBookings = useMemo(
    () => (today ? bookings.filter((b) => b.bookingDate === today) : []),
    [bookings, today],
  );
  const pending = useMemo(
    () => bookings.filter((b) => b.status === 'PENDING'),
    [bookings],
  );
  const completed = useMemo(
    () => bookings.filter((b) => b.status === 'COMPLETED'),
    [bookings],
  );
  const confirmed = useMemo(
    () => bookings.filter((b) => b.status === 'CONFIRMED'),
    [bookings],
  );
  const cancelled = useMemo(
    () => bookings.filter((b) => b.status === 'CANCELLED' || b.status === 'REJECTED'),
    [bookings],
  );

  const vetStatusBars = [
    { label: 'PENDING', count: pending.length, barClass: 'bg-amber-400' },
    { label: 'CONFIRMED', count: confirmed.length, barClass: 'bg-blue-500' },
    { label: 'COMPLETED', count: completed.length, barClass: 'bg-emerald-500' },
    { label: 'CANCELLED', count: cancelled.length, barClass: 'bg-rose-400' },
  ];
  const maxVetStatusCount = Math.max(1, ...vetStatusBars.map((s) => s.count));

  async function updateStatus(id: number, status: 'CONFIRMED' | 'REJECTED') {
    await apiRequest(`/bookings/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setNotice(
      status === 'CONFIRMED'
        ? 'Appointment accepted and confirmed.'
        : 'Appointment declined and time slot released.',
    );
    await loadBookings();
  }

  return (
    <AppShell allowedRoles={['vet']} title="VETERINARIAN DASHBOARD 🩺">
      <div className="space-y-6">
        {notice && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 font-semibold">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Today's Checkups"
            value={todayBookings.length}
            icon={<Calendar size={22} className="text-[#310E68]" />}
            color="bg-[#E6D7FF]"
          />
          <StatCard
            label="Pending Requests"
            value={pending.length}
            icon={<AlertCircle size={22} className="text-[#310E68]" />}
            color="bg-[#FFBE6B]"
          />
          <StatCard
            label="Confirmed Queue"
            value={confirmed.length}
            icon={<Stethoscope size={22} className="text-[#310E68]" />}
            color="bg-[#FAD4E8]"
          />
          <StatCard
            label="Completed Visits"
            value={completed.length}
            icon={<CheckCircle2 size={22} className="text-[#310E68]" />}
            color="bg-[#C8E283]"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Incoming Appointment Requests */}
          <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-gray-100 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold flex items-center gap-2">
                <ClipboardList size={18} className="text-[#F26419]" /> Incoming
                Appointment Requests
              </h2>
              <Link
                href="/vet-appointments"
                className="text-xs font-bold text-[#F26419] hover:underline"
              >
                All Appointments →
              </Link>
            </div>

            {loading ? (
              <div className="h-32 animate-pulse bg-gray-50 rounded-2xl" />
            ) : pending.length === 0 ? (
              <p className="text-sm text-gray-400 py-10 text-center">
                No pending requests — all caught up!
              </p>
            ) : (
              <div className="space-y-3">
                {pending.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl bg-[#FFBE6B]/15 border border-[#FFBE6B]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#240702]">
                        {b.service?.name} — {b.pet?.name} ({b.pet?.species})
                      </p>
                      <p className="text-xs text-gray-600">
                        Owner: {b.owner?.fullName} • {b.bookingDate} at{' '}
                        {b.bookingTime}
                      </p>
                      {(b.symptomSummary || b.notes) && (
                        <p className="text-xs text-gray-700 mt-1 italic">
                          &ldquo;{b.symptomSummary || b.notes}&rdquo;
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => updateStatus(b.id, 'CONFIRMED')}
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 hover:bg-emerald-700"
                      >
                        <CheckCircle2 size={14} /> Accept
                      </button>
                      <button
                        onClick={() => updateStatus(b.id, 'REJECTED')}
                        className="px-4 py-2 rounded-xl bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1 hover:bg-red-200"
                      >
                        <XCircle size={14} /> Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Actions & Today's Schedule */}
          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs space-y-4">
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <Clock size={18} className="text-[#F26419]" /> Quick Clinical
              Actions
            </h2>
            <div className="space-y-2.5 text-xs font-bold">
              <Link
                href="/patient-records"
                className="block p-3.5 rounded-2xl bg-[#E6D7FF] text-[#310E68] hover:opacity-90"
              >
                📋 Patient Records &amp; Exam Notes →
              </Link>
              <Link
                href="/vet-appointments"
                className="block p-3.5 rounded-2xl bg-[#FBFBE8] border border-amber-100 text-[#240702]"
              >
                📅 Manage Checkup Queue →
              </Link>
              <Link
                href="/vet-availability"
                className="block p-3.5 rounded-2xl bg-[#C8E283]/60 text-emerald-950"
              >
                🕒 Configure Consultation Slots →
              </Link>
            </div>

            <div className="pt-2 border-t">
              <p className="text-xs font-bold uppercase text-gray-500 mb-2">
                Upcoming Confirmed ({confirmed.length})
              </p>
              {confirmed.slice(0, 4).map((b) => (
                <div
                  key={b.id}
                  className="py-2 border-b last:border-0 text-xs flex justify-between items-center"
                >
                  <div>
                    <p className="font-bold">{b.pet?.name}</p>
                    <p className="text-gray-500">
                      {b.bookingDate} {b.bookingTime}
                    </p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Clinical Activity Bar Chart */}
        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-extrabold flex items-center gap-2 text-[#240702]">
              <BarChart3 size={18} className="text-[#F26419]" /> Consultation Activity Breakdown
            </h2>
            <span className="text-xs font-semibold text-gray-500">
              {bookings.length} total assigned visits
            </span>
          </div>
          <div className="flex h-44 items-end justify-around gap-4 rounded-2xl bg-[#FBFBE8]/70 px-4 pb-3 pt-6">
            {vetStatusBars.map((item) => (
              <div key={item.label} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-sm font-black text-[#240702]">{item.count}</span>
                <div className="relative h-24 w-full max-w-[52px] overflow-hidden rounded-t-xl bg-gray-200/70">
                  <div
                    className={`absolute bottom-0 left-0 right-0 rounded-t-xl ${item.barClass}`}
                    style={{
                      height: `${
                        item.count > 0
                          ? Math.max(10, Math.round((item.count / maxVetStatusCount) * 100))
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
      </div>
    </AppShell>
  );
}
