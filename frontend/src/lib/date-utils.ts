'use client';

import { useEffect, useState } from 'react';

export interface CurrentDateStrings {
  today: string;
  tomorrow: string;
  greeting: string;
}

/**
 * Computes client-local date/greeting values inside useEffect so Next.js 16
 * cacheComponents prerendering never evaluates `new Date()` during render.
 */
export function useCurrentDateStrings(): CurrentDateStrings {
  const [dates, setDates] = useState<CurrentDateStrings>({
    today: '',
    tomorrow: '',
    greeting: 'WELCOME BACK',
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      const now = new Date();
      const tmr = new Date(now);
      tmr.setDate(tmr.getDate() + 1);
      const h = now.getHours();
      const greeting =
        h < 12 ? 'GOOD MORNING' : h < 17 ? 'GOOD AFTERNOON' : 'GOOD EVENING';
      setDates({
        today: now.toISOString().slice(0, 10),
        tomorrow: tmr.toISOString().slice(0, 10),
        greeting,
      });
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  return dates;
}
