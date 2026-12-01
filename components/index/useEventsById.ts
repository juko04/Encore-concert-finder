'use client';

import { useCallback, useEffect, useState } from 'react';
import type { CanonicalEventSummary } from '@/lib/domain/catalog';
import { MAX_EVENT_IDS_PER_REQUEST, isEventId } from '@/lib/discover/event-ids';

/** Fetches the shows in `ids` that the page does not already have, once each. */
export function useEventsById(ids: string[], knownIds: ReadonlySet<string>) {
  const [fetched, setFetched] = useState<CanonicalEventSummary[]>([]);
  // Ids already answered (an id the catalog no longer has is answered with nothing).
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState(false);

  const missingKey = Array.from(new Set(ids))
    .filter((id) => isEventId(id) && !knownIds.has(id) && !answered.has(id))
    .sort()
    .join(',');

  useEffect(() => {
    if (!missingKey || failed) return;
    let cancelled = false;
    const missing = missingKey.split(',');
    void (async () => {
      try {
        const found: CanonicalEventSummary[] = [];
        for (let i = 0; i < missing.length; i += MAX_EVENT_IDS_PER_REQUEST) {
          const chunk = missing.slice(i, i + MAX_EVENT_IDS_PER_REQUEST);
          const res = await fetch(`/api/catalog/events?ids=${chunk.join(',')}`);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const body = (await res.json()) as {
            events: CanonicalEventSummary[];
          };
          found.push(...body.events);
        }
        if (cancelled) return;
        setFetched((prev) => [...prev, ...found]);
        setAnswered((prev) => new Set([...prev, ...missing]));
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [missingKey, failed]);

  const retry = useCallback(() => setFailed(false), []);

  return {
    fetched,
    isLoading: Boolean(missingKey) && !failed,
    hasFailed: Boolean(missingKey) && failed,
    retry,
  };
}
