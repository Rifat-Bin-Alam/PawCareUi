'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BarChart3,
  CalendarDays,
  CreditCard,
  ShieldCheck,
  Star,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { AppShell, StatCard } from '@/components/shared';
import { apiRequest } from '@/lib/api';

interface AdminAnalyticsResponse {
  summary: {
    totalUsers: number;
    totalPetOwners: number;
    totalVeterinarians: number;
    totalServiceStaff: number;
    totalPets: number;
    totalServices: number;
    totalBookings: number;
    pendingBookings: number;
    confirmedBookings: number;
    completedBookings: number;
    cancelledBookings: number;
    pendingCancellations: number;
    pendingProviderApplications: number;
    totalRevenue: number;
    totalReviews: number;
    avgRating: number;
  };
  charts: {
    revenueTrends: { month: string; revenue: number }[];
    bookingTrends: { month: string; count: number }[];
    bookingsByDepartment: { department: string; count: number }[];
    bookingsByStatus: { status: string; count: number }[];
    popularServices: {
      serviceId: number;
      name: string;
      category: string;
      count: number;
      revenue: number;
    }[];
  };
}

const STATUS_BAR_COLORS: Record<string, string> = {
  PENDING: 'bg-amber-400',
  CONFIRMED: 'bg-blue-500',
  COMPLETED: 'bg-emerald-500',
  CANCELLED: 'bg-rose-400',
};

const SERVICE_BAR_COLORS = [
  'bg-[#F26419]',
  'bg-[#0D9488]',
  'bg-[#7C3AED]',
  'bg-[#EC4899]',
  'bg-[#84CC16]',
];

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadAnalytics = useCallback(async () => {
    try {
      const res = await apiRequest<AdminAnalyticsResponse>('/dashboard/admin/analytics');
      setData(res);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to fetch admin metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAnalytics();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAnalytics]);

  const summary = data?.summary;
  const statusBars = data?.charts?.bookingsByStatus || [];
  const maxStatusCount = Math.max(1, ...statusBars.map((s) => Number(s.count || 0)));

  const revenueTrends = data?.charts?.revenueTrends || [];
  const maxMonthlyRev = Math.max(1, ...revenueTrends.map((r) => Number(r.revenue || 0)));

  const bookingTrends = data?.charts?.bookingTrends || [];
  const maxMonthlyBookings = Math.max(1, ...bookingTrends.map((b) => Number(b.count || 0)));

  const popularServices = data?.charts?.popularServices || [];
  const maxServiceSales = Math.max(1, ...popularServices.map((s) => Number(s.revenue || 0)));

  const deptBars = data?.charts?.bookingsByDepartment || [];
  const maxDeptCount = Math.max(1, ...deptBars.map((d) => Number(d.count || 0)));

  return (
    <AppShell allowedRoles={['admin']} title="Admin Overview">
      <div className="space-y-6">
        <div className="rounded-3xl bg-gradient-to-r from-[#240702] via-[#3a1508] to-[#0D9488] p-6 text-white shadow-lg">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-orange-100">
                <ShieldCheck className="h-3.5 w-3.5" /> Clinic Governance &amp; System Operations
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight">PawCare Hub Control Center</h1>
              <p className="mt-1 max-w-2xl text-sm text-white/80">
                Real-time clinic overview across pet owners, veterinarians, service staff, bookings,
                sales revenue, and refund approvals.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/admin-users"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F26419] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
              >
                <UserPlus className="h-4 w-4" /> Onboard Staff
              </Link>
              <Link
                href="/admin-analytics"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <BarChart3 className="h-4 w-4" /> Full Analytics
              </Link>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errorMsg}
          </div>
        )}

        {loading || !summary ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading live system metrics...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Total Sales Revenue"
                value={`৳${Number(summary.totalRevenue || 0).toLocaleString()}`}
                icon={<CreditCard className="h-5 w-5 text-[#310E68]" />}
                color="bg-[#C8E283]"
                trend="Verified paid settlements"
              />
              <StatCard
                label="Total Bookings"
                value={summary.totalBookings}
                icon={<CalendarDays className="h-5 w-5 text-[#310E68]" />}
                color="bg-[#E6D7FF]"
                trend={`${summary.pendingBookings} pending • ${summary.completedBookings} completed`}
              />
              <StatCard
                label="Registered Users"
                value={summary.totalUsers}
                icon={<Users className="h-5 w-5 text-[#310E68]" />}
                color="bg-[#FFBE6B]"
                trend={`${summary.totalPetOwners} owners • ${summary.totalVeterinarians} vets • ${summary.totalServiceStaff} staff`}
              />
              <StatCard
                label="Clinic Rating"
                value={summary.avgRating ? `${summary.avgRating.toFixed(1)} / 5` : 'N/A'}
                icon={<Star className="h-5 w-5 text-[#310E68]" />}
                color="bg-[#FAD4E8]"
                trend={`${summary.totalReviews} verified reviews`}
              />
            </div>

            {/* ── Visual Activity & Sales Bar Graphs Row ── */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Vertical Bar Chart: Booking Activity by Status */}
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                      <BarChart3 className="h-5 w-5 text-[#F26419]" /> Booking Activity by Status
                    </h2>
                    <p className="text-xs text-slate-500">Live distribution across clinic lifecycle</p>
                  </div>
                  <span className="rounded-full bg-[#FBFBE8] px-3 py-1 text-xs font-semibold text-slate-700">
                    {summary.totalBookings} total
                  </span>
                </div>
                <div className="flex h-48 items-end justify-around gap-4 rounded-2xl bg-[#FAF9F6] px-4 pb-3 pt-6">
                  {statusBars.map((item) => {
                    const pct = Math.max(8, Math.round((Number(item.count || 0) / maxStatusCount) * 100));
                    return (
                      <div key={item.status} className="flex flex-1 flex-col items-center gap-1.5">
                        <span className="text-sm font-extrabold text-slate-900">{item.count}</span>
                        <div className="relative h-28 w-full max-w-[54px] overflow-hidden rounded-t-xl bg-slate-200/70">
                          <div
                            className={`absolute bottom-0 left-0 right-0 rounded-t-xl transition-all duration-500 ${STATUS_BAR_COLORS[item.status] || 'bg-slate-400'}`}
                            style={{ height: `${item.count > 0 ? pct : 6}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-slate-600">
                          {item.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Vertical Bar Chart: Monthly Sales & Bookings Activity */}
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                      <TrendingUp className="h-5 w-5 text-[#0D9488]" /> Monthly Sales &amp; Activity
                    </h2>
                    <p className="text-xs text-slate-500">Paid revenue (BDT) and appointment volume</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    ৳{Number(summary.totalRevenue || 0).toLocaleString()}
                  </span>
                </div>
                {revenueTrends.length === 0 && bookingTrends.length === 0 ? (
                  <p className="py-12 text-center text-xs text-slate-500">
                    No monthly sales or activity recorded yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div className="flex h-36 items-end justify-around gap-4 rounded-2xl bg-[#FAF9F6] px-4 pb-3 pt-6">
                      {(revenueTrends.length > 0 ? revenueTrends : bookingTrends).map((row) => {
                        const month = row.month;
                        const revRow = revenueTrends.find((r) => r.month === month);
                        const bookRow = bookingTrends.find((b) => b.month === month);
                        const revPct = Math.max(
                          10,
                          Math.round((Number(revRow?.revenue || 0) / maxMonthlyRev) * 100),
                        );
                        const bookPct = Math.max(
                          10,
                          Math.round((Number(bookRow?.count || 0) / maxMonthlyBookings) * 100),
                        );
                        return (
                          <div key={month} className="flex flex-1 flex-col items-center gap-1.5">
                            <span className="text-[11px] font-bold text-slate-800">
                              ৳{Number(revRow?.revenue || 0).toLocaleString()}
                            </span>
                            <div className="flex h-20 items-end gap-1.5">
                              <div className="relative h-20 w-5 overflow-hidden rounded-t-lg bg-teal-100">
                                <div
                                  className="absolute bottom-0 left-0 right-0 rounded-t-lg bg-[#0D9488]"
                                  style={{ height: `${revRow?.revenue ? revPct : 8}%` }}
                                  title={`Sales: ৳${Number(revRow?.revenue || 0).toLocaleString()}`}
                                />
                              </div>
                              <div className="relative h-20 w-5 overflow-hidden rounded-t-lg bg-orange-100">
                                <div
                                  className="absolute bottom-0 left-0 right-0 rounded-t-lg bg-[#F26419]"
                                  style={{ height: `${bookRow?.count ? bookPct : 8}%` }}
                                  title={`Bookings: ${bookRow?.count || 0}`}
                                />
                              </div>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-600">{month}</span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-center gap-6 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[#0D9488]" /> Sales Revenue
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[#F26419]" /> Booking Count
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ── Sales by Service & Department Activity Bars ── */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">Sales by Service Package</h2>
                <p className="mt-0.5 text-xs text-slate-500">Paid revenue and booking share per service</p>
                <div className="mt-4 space-y-3.5">
                  {popularServices.length === 0 ? (
                    <p className="text-xs text-slate-500">No service sales recorded yet.</p>
                  ) : (
                    popularServices.slice(0, 5).map((svc, idx) => (
                      <div key={svc.serviceId} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800">
                            {svc.name}{' '}
                            <span className="font-normal text-slate-500">
                              ({svc.count} bookings)
                            </span>
                          </span>
                          <span className="font-bold text-slate-900">
                            ৳{Number(svc.revenue || 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${SERVICE_BAR_COLORS[idx % SERVICE_BAR_COLORS.length]}`}
                            style={{
                              width: `${
                                svc.revenue > 0
                                  ? Math.max(8, Math.round((svc.revenue / maxServiceSales) * 100))
                                  : 4
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">Department Activity Share</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Bookings across Veterinary vs Grooming &amp; Boarding
                </p>
                <div className="mt-4 space-y-4">
                  {deptBars.length === 0 ? (
                    <p className="text-xs text-slate-500">No department activity recorded yet.</p>
                  ) : (
                    deptBars.map((dept, idx) => (
                      <div key={dept.department} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800">{dept.department}</span>
                          <span className="font-bold text-[#0D9488]">{dept.count} bookings</span>
                        </div>
                        <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${idx % 2 === 0 ? 'bg-[#7C3AED]' : 'bg-[#0D9488]'}`}
                            style={{
                              width: `${
                                dept.count > 0
                                  ? Math.max(10, Math.round((dept.count / maxDeptCount) * 100))
                                  : 4
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* ── Action Queues ── */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Action Queues</h2>
                  <p className="text-xs text-slate-500">
                    Administrative tasks requiring review or governance.
                  </p>
                </div>
                <Activity className="h-5 w-5 text-[#0D9488]" />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Link
                  href="/admin-bookings"
                  className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4 transition hover:border-[#0D9488]"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Cancellations &amp; Refunds
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {summary.pendingCancellations}
                  </p>
                  <p className="mt-1 text-xs text-[#0D9488]">
                    Review cancellation &amp; refund queue →
                  </p>
                </Link>

                <Link
                  href="/admin-approvals"
                  className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4 transition hover:border-[#0D9488]"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Staff Applications
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {summary.pendingProviderApplications}
                  </p>
                  <p className="mt-1 text-xs text-[#0D9488]">
                    Review onboarding &amp; departments →
                  </p>
                </Link>

                <Link
                  href="/admin-payments"
                  className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4 transition hover:border-[#0D9488]"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Active Services &amp; Pets
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {summary.totalServices} / {summary.totalPets}
                  </p>
                  <p className="mt-1 text-xs text-[#0D9488]">
                    Inspect payment ledger &amp; receipts →
                  </p>
                </Link>

                <Link
                  href="/admin-reviews"
                  className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4 transition hover:border-[#0D9488]"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Verified Reviews
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{summary.totalReviews}</p>
                  <p className="mt-1 text-xs text-[#0D9488]">Moderate customer feedback →</p>
                </Link>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
