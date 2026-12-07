'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { PublicHeader, SiteFooter, Modal } from '@/components/shared';
import { apiRequest } from '@/lib/api';
import { useCurrentDateStrings } from '@/lib/date-utils';
import { usePawCare } from '@/context/PawCareContext';
import {
  Search,
  Clock,
  Calendar,
  Stethoscope,
  Scissors,
  Building2,
  Heart,
  ArrowRight,
} from 'lucide-react';

interface CatalogService {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  advanceAmount: number;
  durationMinutes: number;
  isActive: boolean;
  providerId: number;
  provider?: { id: number; fullName: string; specialty?: string | null } | null;
  department?: { id: number; name: string; slug: string } | null;
}

const categoryBadge: Record<string, { label: string; badge: string }> = {
  VETERINARY: {
    label: 'Veterinary Care',
    badge: 'bg-[#E6D7FF] text-[#310E68]',
  },
  GROOMING: {
    label: 'Grooming',
    badge: 'bg-[#FAD4E8] text-rose-900',
  },
  BOARDING: {
    label: 'Boarding',
    badge: 'bg-[#C8E283] text-emerald-950',
  },
  WELLNESS: {
    label: 'Wellness',
    badge: 'bg-[#FFBE6B] text-amber-950',
  },
};

export default function ServicesPage() {
  const { user } = usePawCare();
  const { today, tomorrow } = useCurrentDateStrings();
  const [services, setServices] = useState<CatalogService[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Availability Preview Modal
  const [inspectService, setInspectService] = useState<CatalogService | null>(
    null,
  );
  const [checkDate, setCheckDate] = useState('');
  const [slots, setSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cat = params.get('category');

    (async () => {
      try {
        const data = await apiRequest<CatalogService[]>('/services/catalog');
        if (cat && categoryBadge[cat]) {
          setSelectedCategory(cat);
        }
        setServices(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to load services.',
        );
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const effectiveCheckDate = checkDate || tomorrow;

  useEffect(() => {
    if (!inspectService || !effectiveCheckDate) return;
    let active = true;
    (async () => {
      setSlotsLoading(true);
      try {
        const res = await apiRequest<string[]>(
          `/availability/slots?serviceId=${inspectService.id}&date=${effectiveCheckDate}`,
        );
        if (active) setSlots(Array.isArray(res) ? res : []);
      } catch {
        if (active) setSlots([]);
      } finally {
        if (active) setSlotsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [inspectService, effectiveCheckDate]);

  const filtered = useMemo(() => {
    return services.filter((s) => {
      if (selectedCategory !== 'ALL' && s.category !== selectedCategory) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          (s.provider?.fullName.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [services, selectedCategory, search]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FBFBE8] text-[#240702]">
      <PublicHeader />

      <main className="mx-auto max-w-7xl w-full flex-1 px-6 py-12 md:px-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#F26419]">
              Service Catalog &amp; Live Availability
            </p>
            <h1 className="mt-2 text-3xl md:text-4xl font-black">
              Browse Veterinary, Grooming &amp; Boarding Services
            </h1>
            <p className="mt-2 text-sm text-[#6B5148] max-w-2xl">
              Explore transparent service pricing, department providers, and
              open future appointment slots before booking.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search services or providers..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-gray-200 bg-white text-sm outline-none focus:border-[#F26419]"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-8 flex flex-wrap gap-2.5">
          {[
            { key: 'ALL', label: 'All Services', icon: null },
            {
              key: 'VETERINARY',
              label: 'Veterinary',
              icon: <Stethoscope size={15} />,
            },
            {
              key: 'GROOMING',
              label: 'Grooming',
              icon: <Scissors size={15} />,
            },
            {
              key: 'BOARDING',
              label: 'Boarding',
              icon: <Building2 size={15} />,
            },
            { key: 'WELLNESS', label: 'Wellness', icon: <Heart size={15} /> },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setSelectedCategory(tab.key)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition ${
                selectedCategory === tab.key
                  ? 'bg-[#F26419] text-white shadow-md shadow-orange-500/20'
                  : 'bg-white text-gray-700 border border-gray-200 hover:border-[#F26419]'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-6 rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-64 rounded-3xl bg-white/80 animate-pulse border border-gray-100"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-10 rounded-3xl bg-white p-12 text-center border border-gray-100">
            <p className="text-lg font-bold">No matching services found</p>
            <p className="text-sm text-gray-500 mt-1">
              Try selecting another category or clearing your search query.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((s) => {
              const badge = categoryBadge[s.category] || {
                label: s.category,
                badge: 'bg-gray-100 text-gray-700',
              };
              const bookHref = user
                ? `/bookings/new?serviceId=${s.id}`
                : `/login?redirect=${encodeURIComponent(`/bookings/new?serviceId=${s.id}`)}`;

              return (
                <article
                  key={s.id}
                  className="bg-white rounded-3xl p-6 shadow-xs border border-gray-100 flex flex-col justify-between hover:shadow-md transition"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${badge.badge}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-xl font-black text-[#240702]">
                        ৳{Number(s.price).toLocaleString()}
                      </span>
                    </div>

                    <h2 className="mt-4 text-xl font-extrabold text-[#240702]">
                      {s.name}
                    </h2>

                    <p className="mt-2 text-sm text-[#6B5148] leading-6">
                      {s.description}
                    </p>

                    <div className="mt-4 space-y-1.5 text-xs text-gray-600 bg-[#FBFBE8] rounded-2xl p-3.5">
                      <p>
                        <strong>Department:</strong>{' '}
                        {s.department?.name ||
                          (s.category === 'VETERINARY' ||
                          s.category === 'WELLNESS'
                            ? 'Veterinary Department'
                            : 'Grooming & Boarding Department')}
                      </p>
                      <p>
                        <strong>Specialist:</strong>{' '}
                        {s.provider?.fullName || 'PawCare Team'}
                      </p>
                      <p className="flex items-center gap-1">
                        <Clock size={12} className="text-[#F26419]" />
                        <span>
                          <strong>Duration:</strong> {s.durationMinutes} mins
                        </span>
                        {s.advanceAmount > 0 && (
                          <span className="ml-2 text-[#310E68] font-semibold">
                            • Advance: ৳{Number(s.advanceAmount).toLocaleString()}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setInspectService(s);
                        setCheckDate(tomorrow);
                      }}
                      className="flex-1 py-2.5 px-3 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 flex items-center justify-center gap-1.5"
                    >
                      <Calendar size={14} /> Check Slots
                    </button>

                    {(!user || user.role === 'owner') && (
                      <Link
                        href={bookHref}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-[#F26419] text-white text-xs font-bold hover:bg-[#d9560f] flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        Book Now <ArrowRight size={14} />
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Live Availability Inspection Modal */}
      <Modal
        open={Boolean(inspectService)}
        onClose={() => setInspectService(null)}
        title={
          inspectService
            ? `Available Slots — ${inspectService.name}`
            : 'Availability'
        }
        size="md"
      >
        {inspectService && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#FBFBE8] p-4 text-xs space-y-1">
              <p className="font-bold text-sm text-[#240702]">
                {inspectService.name}
              </p>
              <p className="text-gray-600">
                Provider: {inspectService.provider?.fullName || 'Staff'} •
                Price: ৳{Number(inspectService.price).toLocaleString()} •{' '}
                {inspectService.durationMinutes} mins
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1.5">
                Select Date
              </label>
              <input
                type="date"
                min={today || undefined}
                value={effectiveCheckDate}
                onChange={(e) => setCheckDate(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#F26419]"
              />
            </div>

            <div>
              <p className="text-xs font-bold text-gray-700 uppercase mb-2">
                Open Future Slots ({slots.length})
              </p>
              {slotsLoading ? (
                <p className="text-sm text-gray-500 py-4 text-center">
                  Checking real-time availability...
                </p>
              ) : slots.length === 0 ? (
                <p className="text-sm text-gray-500 py-4 text-center bg-gray-50 rounded-2xl">
                  No open slots available on this date. Try another date.
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto">
                  {slots.map((time) => (
                    <Link
                      key={time}
                      href={
                        user
                          ? `/bookings/new?serviceId=${inspectService.id}&date=${effectiveCheckDate}&time=${time}`
                          : `/login?redirect=${encodeURIComponent(
                              `/bookings/new?serviceId=${inspectService.id}&date=${effectiveCheckDate}&time=${time}`,
                            )}`
                      }
                      className="py-2 px-2 rounded-xl bg-[#E6D7FF]/50 hover:bg-[#F26419] hover:text-white text-center text-xs font-bold text-[#310E68] transition"
                    >
                      {time}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <SiteFooter />
    </div>
  );
}
