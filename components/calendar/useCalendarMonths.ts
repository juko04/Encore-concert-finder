'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CanonicalEventSummary } from '@/lib/domain/catalog';

export type MonthStatus = 'ready' | 'loading' | 'error';

/**
 * Shows for the months the viewer has opened. `initialMonth` came with the page; every other
 * month is fetched once from /api/catalog/calendar. With `initialMonth` undefined the caller
 * supplied the full event list itself and nothing is fetched.
 */
export function useCalendarMonths(
  month: string,
  initialMonth: string | null | undefined,
) {
  const enabled = initialMonth !== undefined;
  const [months, setMonths] = useState<Record<string, CanonicalEventSummary[]>>(
    {},
  );
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const requested = useRef(new Set<string>());

  const isLoaded = !enabled || month === initialMonth || month in months;
  const hasFailed = Boolean(failed[month]);

  useEffect(() => {
    if (isLoaded || hasFailed || requested.current.has(month)) return;
    requested.current.add(month);
    // Not aborted on month change: the result is cached for when the viewer comes back.
    void (async () => {
      try {
        const res = await fetch(`/api/catalog/calendar?month=${month}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = (await res.json()) as { events: CanonicalEventSummary[] };
        setMonths((prev) => ({ ...prev, [month]: body.events }));
      } catch {
        requested.current.delete(month);
        setFailed((prev) => ({ ...prev, [month]: true }));
      }
    })();
  }, [month, isLoaded, hasFailed]);

  const retry = useCallback(() => {
    setFailed((prev) => ({ ...prev, [month]: false }));
  }, [month]);

  const status: MonthStatus = isLoaded
    ? 'ready'
    : hasFailed
      ? 'error'
      : 'loading';
  return { months, status, retry };
}
