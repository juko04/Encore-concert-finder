'use client';

import React, { useState, useSyncExternalStore } from 'react';
import { saveTicketPriceAction } from '@/app/concerts/price-actions';
import { formatIndexPrice } from '@/components/index/formatters';
import { formatOwnPrice, type PriceEntry } from '@/lib/prices/own-price';

/**
 * Prices saved during this visit, so every card for a show (including pages the browser reuses
 * without asking the server again) shows the latest value. Keyed by viewer, never shared.
 */
const savedThisVisit = new Map<string, number | null>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function remember(key: string, value: number | null) {
  savedThisVisit.set(key, value);
  listeners.forEach((listener) => listener());
}

export interface TicketPriceProps {
  event: {
    id: string;
    headlinerName: string;
    minPrice?: number | null;
    maxPrice?: number | null;
    currency?: string | null;
    eventKind?: string | null;
    ticketUrl?: string | null;
    priceEntry?: PriceEntry;
  };
  /** Classes for the price text. */
  className?: string;
  /** Called after a successful save or removal (e.g. to refresh the page's match score). */
  onSaved?: () => void;
}

/**
 * A show's price. When no price is listed and the viewer is signed in, they can type one in;
 * it is saved to their account and always marked as theirs. Controls sit above stretched card
 * links, so using them never opens the show.
 */
export function TicketPrice({ event, className, onSaved }: TicketPriceProps) {
  const entry = event.priceEntry;
  const key = entry ? `${entry.viewerId}:${event.id}` : '';
  const saved = useSyncExternalStore(
    subscribe,
    () =>
      savedThisVisit.has(key)
        ? (savedThisVisit.get(key) as number | null)
        : (entry?.saved ?? null),
    () => entry?.saved ?? null,
  );
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!entry) {
    return (
      <span className={className}>
        {formatIndexPrice(
          event.minPrice,
          event.maxPrice,
          event.currency,
          event.eventKind,
          event.ticketUrl,
        )}
      </span>
    );
  }

  const close = () => {
    setDraft(null);
    setError(null);
  };

  const submit = async (price: string | null) => {
    setSaving(true);
    setError(null);
    try {
      const result = await saveTicketPriceAction(event.id, price);
      if (result.ok) {
        remember(key, result.saved);
        close();
        onSaved?.();
      } else {
        setError(result.error);
      }
    } catch {
      setError('Unable to save that price right now. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const linkButton =
    'rounded-sm text-xs font-semibold text-violet-700 underline-offset-2 hover:underline disabled:opacity-50';

  if (draft !== null) {
    return (
      <form
        data-testid="ticket-price-form"
        className="relative z-10 flex w-fit max-w-full flex-wrap items-center gap-2 font-sans"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(draft);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') close();
        }}
      >
        <label className="flex items-center gap-1 text-sm font-semibold text-zinc-700">
          <span aria-hidden="true">$</span>
          <span className="sr-only">
            Ticket price in US dollars for {event.headlinerName}
          </span>
          <input
            autoFocus
            type="text"
            inputMode="decimal"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="45"
            className="w-20 rounded-md border border-zinc-300 px-2 py-1 text-sm font-medium tabular-nums text-zinc-900"
          />
        </label>
        <button type="submit" disabled={saving} className={linkButton}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        {saved !== null && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void submit(null)}
            className={linkButton}
          >
            Remove
          </button>
        )}
        <button
          type="button"
          disabled={saving}
          onClick={close}
          className="text-xs text-zinc-500 hover:underline"
        >
          Cancel
        </button>
        {error && (
          <span role="alert" className="w-full text-xs text-rose-700">
            {error}
          </span>
        )}
      </form>
    );
  }

  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <span className={className}>
        {saved !== null
          ? formatOwnPrice(saved)
          : formatIndexPrice(
              null,
              null,
              null,
              event.eventKind,
              event.ticketUrl,
            )}
      </span>
      {saved !== null && (
        <span className="font-sans text-[11px] font-medium text-zinc-500">
          your price
        </span>
      )}
      <button
        type="button"
        onClick={() => setDraft(saved === null ? '' : String(saved))}
        aria-label={`${saved === null ? 'Enter' : 'Edit your'} ticket price for ${event.headlinerName}`}
        className={`relative z-10 font-sans ${linkButton}`}
      >
        {saved === null ? 'Enter ticket price' : 'Edit'}
      </button>
    </span>
  );
}
