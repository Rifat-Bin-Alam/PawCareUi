'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PublicHeader, SiteFooter } from '@/components/shared';
import { apiRequest } from '@/lib/api';
import { HelpCircle } from 'lucide-react';

interface FaqItem {
  id: string;
  topic: string;
  question: string;
  answer: string;
}

export default function FAQPage() {
  const [topics, setTopics] = useState<string[]>([]);
  const [items, setItems] = useState<FaqItem[]>([]);
  const [activeTopic, setActiveTopic] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ topics: string[]; items: FaqItem[] }>('/faq')
      .then((res) => {
        setTopics(res.topics || []);
        setItems(res.items || []);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const visibleItems =
    activeTopic === 'ALL'
      ? items
      : items.filter((item) => item.topic === activeTopic);

  return (
    <div className="min-h-screen flex flex-col bg-[#FBFBE8] text-[#240702]">
      <PublicHeader />

      <main className="mx-auto max-w-4xl w-full flex-1 px-6 py-14">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6D7FF] px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-[#310E68]">
            <HelpCircle size={14} /> Help Center
          </span>
          <h1 className="mt-4 text-3xl md:text-5xl font-black">
            Frequently Asked Questions
          </h1>
          <p className="mt-3 text-sm md:text-base text-[#6B5148]">
            Guidance on bookings, sandbox payments, cancellations, grooming,
            boarding, and veterinary visit preparation.
          </p>
        </div>

        {/* Topic Filter Pills */}
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => setActiveTopic('ALL')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition ${
              activeTopic === 'ALL'
                ? 'bg-[#F26419] text-white'
                : 'bg-white border border-gray-200 text-gray-700 hover:border-[#F26419]'
            }`}
          >
            All Topics
          </button>
          {topics.map((topic) => (
            <button
              key={topic}
              onClick={() => setActiveTopic(topic)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition ${
                activeTopic === topic
                  ? 'bg-[#F26419] text-white'
                  : 'bg-white border border-gray-200 text-gray-700 hover:border-[#F26419]'
              }`}
            >
              {topic}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="mt-10 space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 rounded-2xl bg-white animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="mt-10 space-y-4">
            {visibleItems.map((faq) => (
              <details
                key={faq.id}
                className="group rounded-3xl bg-white p-6 shadow-xs border border-gray-100"
              >
                <summary className="cursor-pointer list-none">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#F26419]">
                        {faq.topic}
                      </span>
                      <h2 className="text-base md:text-lg font-bold text-[#240702] mt-0.5">
                        {faq.question}
                      </h2>
                    </div>
                    <span className="text-2xl font-bold text-[#F26419] transition-transform group-open:rotate-45">
                      +
                    </span>
                  </div>
                </summary>
                <p className="mt-4 text-sm leading-6 text-[#6B5148] border-t border-gray-100 pt-3">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        )}

        <div className="mt-12 rounded-3xl bg-[#240702] text-white p-8 text-center">
          <h3 className="text-xl font-bold">Ready to book care for your pet?</h3>
          <p className="text-sm text-white/75 mt-1">
            Browse active services or sign in to manage your pet profiles.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/services"
              className="rounded-full bg-[#F26419] px-6 py-2.5 text-sm font-bold text-white"
            >
              Explore Services
            </Link>
            <Link
              href="/login"
              className="rounded-full border border-white/30 px-6 py-2.5 text-sm font-semibold"
            >
              Login
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
