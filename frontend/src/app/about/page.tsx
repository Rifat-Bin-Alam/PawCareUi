'use client';

import Link from 'next/link';
import { PublicHeader, SiteFooter } from '@/components/shared';

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FBFBE8] text-[#240702]">
      <PublicHeader />

      <main className="flex-1">
        <section className="px-6 py-16 text-center max-w-4xl mx-auto">
          <p className="text-xs font-extrabold uppercase tracking-widest text-[#F26419]">
            About PawCare Hub
          </p>
          <h1 className="mt-3 text-4xl font-black md:text-5xl">
            Bringing Pet Owners and Care Professionals Together.
          </h1>
          <p className="mt-5 text-base md:text-lg leading-8 text-[#6B5148]">
            PawCare Hub is an integrated pet services booking and management
            platform connecting pet parents with licensed veterinarians and
            trained grooming &amp; boarding specialists through one reliable
            system.
          </p>
        </section>

        <section className="mx-auto grid max-w-5xl gap-6 px-6 pb-16 md:grid-cols-2">
          <article className="rounded-3xl bg-[#E6D7FF] p-8">
            <div className="text-5xl">🎯</div>
            <h2 className="mt-4 text-2xl font-black">Our Mission</h2>
            <p className="mt-3 text-sm leading-7 text-[#513B32]">
              To simplify veterinary checkups, grooming, and boarding bookings
              with atomic double-booking prevention, transparent pricing, and
              accessible medical visit records.
            </p>
          </article>

          <article className="rounded-3xl bg-[#C8E283] p-8">
            <div className="text-5xl">💚</div>
            <h2 className="mt-4 text-2xl font-black">Our Vision</h2>
            <p className="mt-3 text-sm leading-7 text-[#513B32]">
              To keep every pet healthy, comfortable, and well-cared-for while
              protecting customer privacy and clinical record confidentiality.
            </p>
          </article>
        </section>

        <section className="bg-[#310E68] px-6 py-14 text-center text-white">
          <h2 className="text-3xl font-black">
            One Platform. Complete Pet Care.
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/80">
            Manage pet profiles, reserve open time slots, complete sandbox
            checkouts with printable receipts, and review completed visits.
          </p>
          <Link
            href="/services"
            className="mt-7 inline-block rounded-full bg-[#F26419] px-7 py-3 text-sm font-bold text-white shadow-lg"
          >
            Explore Services →
          </Link>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
