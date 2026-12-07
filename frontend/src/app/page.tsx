'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PublicHeader, SiteFooter, StarRating } from '@/components/shared';
import { apiRequest } from '@/lib/api';
import {
  Stethoscope,
  Scissors,
  Building2,
  ShieldCheck,
  Calendar,
  ArrowRight,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';

interface PublicService {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  durationMinutes: number;
  provider?: { fullName: string } | null;
  department?: { name: string } | null;
}

interface PublicReview {
  id: number;
  rating: number;
  comment: string;
  owner?: { fullName: string } | null;
  service?: { name: string } | null;
}

const categoryStyle: Record<
  string,
  { color: string; icon: string; label: string }
> = {
  VETERINARY: {
    color: 'bg-[#E6D7FF]',
    icon: '🩺',
    label: 'Veterinary Care',
  },
  GROOMING: {
    color: 'bg-[#FAD4E8]',
    icon: '✂️',
    label: 'Grooming & Spa',
  },
  BOARDING: {
    color: 'bg-[#C8E283]',
    icon: '🏡',
    label: 'Pet Boarding',
  },
  WELLNESS: {
    color: 'bg-[#FFBE6B]',
    icon: '💚',
    label: 'Pet Wellness',
  },
};

export default function HomePage() {
  const [services, setServices] = useState<PublicService[]>([]);
  const [reviews, setReviews] = useState<PublicReview[]>([]);

  useEffect(() => {
    apiRequest<PublicService[]>('/services/catalog')
      .then((data) => {
        if (Array.isArray(data)) setServices(data.slice(0, 4));
      })
      .catch(() => undefined);

    apiRequest<PublicReview[]>('/reviews')
      .then((data) => {
        if (Array.isArray(data)) setReviews(data.slice(0, 3));
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FBFBE8] text-[#240702]">
      <PublicHeader />

      {/* Hero Bento Section */}
      <section className="mx-auto max-w-7xl w-full grid items-center gap-10 px-6 py-16 md:grid-cols-2 md:px-10 md:py-24">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-[#E6D7FF] px-4 py-2 text-xs font-extrabold text-[#310E68] uppercase tracking-wider">
            <Sparkles size={14} /> Care that feels like family
          </span>

          <h1 className="mt-6 max-w-xl text-4xl font-black leading-tight md:text-6xl">
            Everything Your Pet Needs,{' '}
            <span className="text-[#F26419]">All in One Place.</span>
          </h1>

          <p className="mt-5 max-w-lg text-base md:text-lg leading-7 text-[#6B5148]">
            Book trusted veterinary checkups, hygienic grooming, and safe
            overnight boarding with real-time slot locking, transparent pricing,
            and centralized medical visit records.
          </p>

          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/services"
              className="inline-flex items-center gap-2 rounded-full bg-[#F26419] px-7 py-3.5 font-bold text-white shadow-lg shadow-orange-500/25 hover:bg-[#d9560f] transition"
            >
              Explore Services <ArrowRight size={18} />
            </Link>
            <Link
              href="/faq"
              className="inline-flex items-center gap-2 rounded-full border-2 border-[#240702] px-7 py-3.5 font-bold hover:bg-[#240702] hover:text-white transition"
            >
              Read FAQ
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-3 gap-4 max-w-md">
            <div className="rounded-2xl bg-white p-3.5 shadow-xs border border-gray-100">
              <p className="text-xl font-black text-[#F26419]">2 Depts</p>
              <p className="text-xs text-[#6B5148]">Vet &amp; Grooming</p>
            </div>
            <div className="rounded-2xl bg-white p-3.5 shadow-xs border border-gray-100">
              <p className="text-xl font-black text-[#310E68]">Zero</p>
              <p className="text-xs text-[#6B5148]">Double Bookings</p>
            </div>
            <div className="rounded-2xl bg-white p-3.5 shadow-xs border border-gray-100">
              <p className="text-xl font-black text-emerald-700">100%</p>
              <p className="text-xs text-[#6B5148]">Verified Records</p>
            </div>
          </div>
        </div>

        <div className="relative rounded-[2.5rem] bg-[#FFA364] p-7 md:p-10 shadow-xl">
          <div className="absolute -right-3 -top-4 rounded-2xl bg-[#C8E283] p-4 text-3xl shadow-lg">
            🐾
          </div>
          <div className="rounded-[2rem] bg-[#FBFBE8] p-7 md:p-10 text-center shadow-lg">
            <div className="text-7xl">🐶 🐱</div>
            <h2 className="mt-5 text-2xl md:text-3xl font-black">
              Happy Pets, Happy Hearts
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#6B5148]">
              Dedicated Veterinary Department and Grooming &amp; Boarding
              Department under one unified care roof.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3 text-left text-xs">
              <div className="rounded-2xl bg-[#E6D7FF] p-3.5">
                <p className="font-extrabold text-[#310E68] flex items-center gap-1.5">
                  <Stethoscope size={14} /> Veterinary Wing
                </p>
                <p className="mt-1 text-gray-700">
                  Licensed checkups &amp; clinical records
                </p>
              </div>
              <div className="rounded-2xl bg-[#FAD4E8] p-3.5">
                <p className="font-extrabold text-rose-950 flex items-center gap-1.5">
                  <Scissors size={14} /> Grooming &amp; Stay
                </p>
                <p className="mt-1 text-gray-700">
                  Spa baths, styling &amp; cozy boarding
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two Core Departments */}
      <section className="bg-white py-16 px-6 md:px-10 border-y border-gray-100">
        <div className="mx-auto max-w-7xl">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#F26419]">
              Our Departments
            </p>
            <h2 className="mt-2 text-3xl md:text-4xl font-black">
              Specialized Pet Care Departments
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <div className="rounded-3xl bg-[#E6D7FF]/50 p-7 border border-[#E6D7FF]">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#310E68] text-white flex items-center justify-center">
                  <Stethoscope size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-[#240702]">
                    Veterinary Department
                  </h3>
                  <p className="text-xs font-semibold text-[#310E68]">
                    Health Checkups, Vaccines &amp; Preventive Care
                  </p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-6 text-[#513B32]">
                Schedule checkups with our licensed veterinarian, share pre-visit
                observations, and review structured examination notes, care advice,
                and follow-up dates directly in your pet’s profile.
              </p>
              <Link
                href="/services?category=VETERINARY"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#310E68] hover:underline"
              >
                Browse Veterinary Services <ArrowRight size={15} />
              </Link>
            </div>

            <div className="rounded-3xl bg-[#FAD4E8]/55 p-7 border border-[#FAD4E8]">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#F26419] text-white flex items-center justify-center">
                  <Building2 size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-[#240702]">
                    Grooming &amp; Boarding Department
                  </h3>
                  <p className="text-xs font-semibold text-rose-900">
                    Bathing, Styling, Nail Care &amp; Supervised Boarding
                  </p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-6 text-[#513B32]">
                Book stress-free grooming sessions and comfortable overnight stays
                with trained pet care specialists. Only essential care details are
                shared while clinical records stay strictly private.
              </p>
              <Link
                href="/services?category=GROOMING"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#F26419] hover:underline"
              >
                Browse Grooming &amp; Boarding <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Live Services Preview */}
      <section className="mx-auto max-w-7xl w-full px-6 py-16 md:px-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#F26419]">
              Service Catalog &amp; Pricing
            </p>
            <h2 className="mt-2 text-3xl md:text-4xl font-black">
              Care for Every Paw
            </h2>
          </div>
          <Link
            href="/services"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#F26419] hover:underline"
          >
            View All Services &amp; Slots <ArrowRight size={16} />
          </Link>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((service) => {
            const style = categoryStyle[service.category] || {
              color: 'bg-[#FFBE6B]',
              icon: '🐾',
              label: service.category,
            };
            return (
              <article
                key={service.id}
                className={`${style.color} rounded-3xl p-6 shadow-xs flex flex-col justify-between transition hover:-translate-y-1 hover:shadow-md`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-4xl">{style.icon}</span>
                    <span className="rounded-full bg-white/75 px-3 py-1 text-xs font-bold">
                      ৳{Number(service.price).toLocaleString()}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-extrabold">{service.name}</h3>
                  <p className="mt-2 text-xs leading-5 text-[#513B32] line-clamp-3">
                    {service.description}
                  </p>
                </div>
                <div className="mt-5 pt-3 border-t border-black/10 flex items-center justify-between text-xs font-bold">
                  <span>{service.durationMinutes} mins</span>
                  <Link
                    href={`/services?category=${service.category}`}
                    className="text-[#240702] hover:underline"
                  >
                    Check Slots →
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Why PawCare Hub + Customer Reviews */}
      <section className="bg-white py-16 px-6 md:px-10 border-t border-gray-100">
        <div className="mx-auto max-w-7xl grid gap-10 lg:grid-cols-2 items-start">
          <div className="rounded-3xl bg-[#240702] text-white p-8">
            <h2 className="text-2xl font-black">Why Pet Parents Trust Us</h2>
            <ul className="mt-6 space-y-4 text-sm text-white/85">
              <li className="flex items-start gap-3">
                <CheckCircle2 className="text-[#C8E283] shrink-0 mt-0.5" size={18} />
                <span>
                  <strong>Atomic Double-Booking Protection:</strong> Real-time
                  slot verification ensures no two customers ever reserve the
                  same slot.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <ShieldCheck className="text-[#FFA364] shrink-0 mt-0.5" size={18} />
                <span>
                  <strong>Private Medical History:</strong> Examination notes,
                  advice, and follow-up schedules are visible only to you and
                  your veterinarian.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <Calendar className="text-[#E6D7FF] shrink-0 mt-0.5" size={18} />
                <span>
                  <strong>Flexible Cancellations &amp; Rescheduling:</strong>{' '}
                  Cancel eligible bookings to reopen slots or request a
                  schedule change anytime.
                </span>
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            <h2 className="text-2xl font-black">Verified Pet Parent Reviews</h2>
            {reviews.length === 0 ? (
              <div className="rounded-3xl bg-[#FBFBE8] p-6 text-sm text-gray-600">
                Customer reviews appear here after completed appointments.
              </div>
            ) : (
              reviews.map((r) => (
                <div
                  key={r.id}
                  className="rounded-3xl bg-[#FBFBE8] p-5 border border-amber-100"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm">
                        {r.owner?.fullName || 'Pet Parent'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {r.service?.name || 'Pet Care Service'}
                      </p>
                    </div>
                    <StarRating rating={r.rating} size={15} />
                  </div>
                  <p className="mt-2.5 text-sm text-[#513B32]">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <div className="mt-auto">
        <SiteFooter />
      </div>
    </div>
  );
}
