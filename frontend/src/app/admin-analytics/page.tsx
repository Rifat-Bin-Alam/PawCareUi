'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, RefreshCw, TrendingUp } from 'lucide-react';
import { AppShell, StatCard } from '@/components/shared';
import { apiRequest } from '@/lib/api';

interface AnalyticsPayload {
  summary: {
    totalUsers: number;
    totalPets: number;
    totalServices: number;
    totalBookings: number;
    totalRevenue: number;
    avgRating: number;
    confirmedBookings: number;
    completedBookings: number;
    cancelledBookings: number;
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

export default function AdminAnalyticsPage() {
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadAnalytics = useCallback(async () => {
    try {
      const res = await apiRequest<AnalyticsPayload>('/dashboard/admin/analytics');
      setAnalytics(res);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to load analytics.');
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

  const maxRev = Math.max(
    1,
    ...(analytics?.charts.revenueTrends || []).map((r) => Number(r.revenue || 0)),
  );
  const maxBook = Math.max(
    1,
    ...(analytics?.charts.bookingTrends || []).map((b) => Number(b.count || 0)),
  );
  const maxDept = Math.max(
    1,
    ...(analytics?.charts.bookingsByDepartment || []).map((d) => Number(d.count || 0)),
  );

  return (
    <AppShell allowedRoles={['admin']} title="Admin Analytics">
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Clinic Analytics &amp; Reports</h1>
            <p className="mt-1 text-sm text-slate-500">
              Live SQLite metrics for revenue growth, department demand, and booking outcomes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadAnalytics();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" /> Refresh Data
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errorMsg}
          </div>
        )}

        {loading || !analytics ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Crunching live clinic numbers...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Verified Revenue"
                value={`৳${Number(analytics.summary.totalRevenue || 0).toLocaleString()}`}
                icon={<TrendingUp className="h-5 w-5" />}
                color="teal"
              />
              <StatCard
                label="Completed Sessions"
                value={analytics.summary.completedBookings}
                icon={<BarChart3 className="h-5 w-5" />}
                color="green"
              />
              <StatCard
                label="Registered Pets"
                value={analytics.summary.totalPets}
                icon={<BarChart3 className="h-5 w-5" />}
                color="blue"
              />
              <StatCard
                label="Cancelled Bookings"
                value={analytics.summary.cancelledBookings}
                icon={<BarChart3 className="h-5 w-5" />}
                color="amber"
              />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">Monthly Revenue Trend (BDT)</h2>
                <div className="mt-4 space-y-3">
                  {analytics.charts.revenueTrends.length === 0 ? (
                    <p className="text-xs text-slate-500">No paid revenue history yet.</p>
                  ) : (
                    analytics.charts.revenueTrends.map((row) => (
                      <div key={row.month} className="space-y-1">
                        <div className="flex justify-between text-xs font-medium text-slate-700">
                          <span>{row.month}</span>
                          <span>৳{Number(row.revenue).toLocaleString()}</span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[#0D9488]"
                            style={{ width: `${Math.max(6, (row.revenue / maxRev) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">Monthly Booking Volume</h2>
                <div className="mt-4 space-y-3">
                  {analytics.charts.bookingTrends.length === 0 ? (
                    <p className="text-xs text-slate-500">No booking history yet.</p>
                  ) : (
                    analytics.charts.bookingTrends.map((row) => (
                      <div key={row.month} className="space-y-1">
                        <div className="flex justify-between text-xs font-medium text-slate-700">
                          <span>{row.month}</span>
                          <span>{row.count} bookings</span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[#F97316]"
                            style={{ width: `${Math.max(6, (row.count / maxBook) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">Bookings by Department</h2>
                <div className="mt-4 space-y-3">
                  {analytics.charts.bookingsByDepartment.length === 0 ? (
                    <p className="text-xs text-slate-500">No department assignments recorded.</p>
                  ) : (
                    analytics.charts.bookingsByDepartment.map((row) => (
                      <div key={row.department} className="space-y-1">
                        <div className="flex justify-between text-xs font-medium text-slate-700">
                          <span>{row.department}</span>
                          <span>{row.count}</span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-indigo-500"
                            style={{ width: `${Math.max(8, (row.count / maxDept) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">Bookings by Status</h2>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {analytics.charts.bookingsByStatus.map((row) => (
                    <div
                      key={row.status}
                      className="rounded-2xl border border-slate-100 bg-[#FAF9F6] p-3.5"
                    >
                      <p className="text-xs font-semibold text-slate-500">{row.status}</p>
                      <p className="mt-1 text-xl font-bold text-slate-900">{row.count}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
